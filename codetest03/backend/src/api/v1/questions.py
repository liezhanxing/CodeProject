from uuid import UUID
import csv
import io
import re
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db_session
from src.config import settings
from src.models.question import Question
from src.schemas.question import QuestionCreate, QuestionResponse
from src.services.ai.baidu_ocr import BaiduOCRService
from src.services.ai.question_generator import QuestionGenerator
from src.utils import save_uploaded_image

router = APIRouter(prefix="/questions", tags=["题库"])


@router.get("/{question_id}/image")
async def get_question_image(
    question_id: UUID,
    db: AsyncSession = Depends(get_db_session),
):
    """Return the image for a question."""
    from fastapi.responses import FileResponse
    result = await db.execute(select(Question).where(Question.id == question_id))
    q = result.scalar_one_or_none()
    if not q or not q.image_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="图片不存在")
    file_path = Path(q.image_path)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="图片文件不存在")
    return FileResponse(str(file_path))


class GenerateRequest(BaseModel):
    subject: str
    grade_level: str
    knowledge_points: list[str] | None = None
    difficulty: int = 1
    question_type: str | None = None
    count: int = 5


@router.post("/", response_model=QuestionResponse, status_code=status.HTTP_201_CREATED)
async def create_question(
    data: QuestionCreate,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    question = Question(**data.model_dump())
    db.add(question)
    await db.flush()
    return question


@router.get("/", response_model=list[QuestionResponse])
async def list_questions(
    subject_id: UUID | None = None,
    grade_level: str | None = None,
    difficulty: int | None = None,
    knowledge_point: UUID | None = None,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    q = select(Question)
    if subject_id:
        q = q.where(Question.subject_id == subject_id)
    if grade_level:
        q = q.where(Question.grade_level == grade_level)
    if difficulty:
        q = q.where(Question.difficulty == difficulty)
    if knowledge_point:
        q = q.where(Question.knowledge_points.contains([knowledge_point]))
    result = await db.execute(q)
    return result.scalars().all()


@router.get("/{question_id}", response_model=QuestionResponse)
async def get_question(
    question_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(select(Question).where(Question.id == question_id))
    question = result.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    return question


@router.post("/generate")
async def generate_questions(
    data: GenerateRequest,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    # Look up subject by name
    result = await db.execute(select(Question.subject_id).where(Question.subject_id is not None).limit(1))
    # Resolve subject name to subject_id via Subject model
    from src.models.subject import Subject
    subject_result = await db.execute(
        select(Subject.id).where(Subject.name == data.subject)
    )
    subject_id = subject_result.scalar_one_or_none()
    if not subject_id:
        raise HTTPException(status_code=400, detail=f"学科 '{data.subject}' 不存在")

    generator = QuestionGenerator()
    questions = await generator.generate(
        subject=data.subject,
        grade_level=data.grade_level,
        knowledge_points=data.knowledge_points,
        difficulty=data.difficulty,
        question_type=data.question_type,
        count=data.count,
    )

    # Save generated questions to DB
    saved_questions = []
    for q_data in questions:
        q = Question(
            subject_id=subject_id,
            grade_level=data.grade_level,
            content=q_data.get("content", ""),
            answer=q_data.get("answer"),
            explanation=q_data.get("explanation"),
            difficulty=data.difficulty,
            question_type=data.question_type or q_data.get("question_type", "综合"),
            source="llm_generated",
        )
        db.add(q)
        await db.flush()
        saved_questions.append(q)

    return {"generated": len(saved_questions), "questions": saved_questions}


@router.delete("/{question_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_question(
    question_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(select(Question).where(Question.id == question_id))
    question = result.scalar_one_or_none()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found")
    await db.delete(question)
    await db.flush()


# ── Import endpoints ──

async def _resolve_subject(db: AsyncSession, subject_id: UUID | None, subject_name: str | None) -> UUID:
    """Resolve subject by ID or name."""
    from src.models.subject import Subject
    if subject_id:
        return subject_id
    if subject_name:
        result = await db.execute(select(Subject.id).where(Subject.name == subject_name))
        sid = result.scalar_one_or_none()
        if sid:
            return sid
    raise HTTPException(status_code=400, detail="请指定学科（subject_id 或 subject_name）")


@router.post("/import/image", status_code=status.HTTP_201_CREATED)
async def import_question_from_image(
    file: UploadFile = File(...),
    subject_id: UUID | None = Form(None),
    subject_name: str | None = Form(None),
    grade_level: str | None = Form(None),
    difficulty: int = Form(1),
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    """Upload a question image, run Baidu OCR, and create a question record."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="请上传图片文件")

    contents = await file.read()
    sid = await _resolve_subject(db, subject_id, subject_name)

    # Save image
    try:
        image_path = save_uploaded_image(contents, sid, settings.upload_dir, file.content_type)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    # Run Baidu OCR
    ocr_text = ""
    try:
        ocr_service = BaiduOCRService()
        ocr_text = await ocr_service.recognize(contents)
    except Exception:
        pass

    q = Question(
        subject_id=sid,
        grade_level=grade_level,
        content=ocr_text or "（OCR识别失败，请手动补充题目内容）",
        image_path=image_path,
        difficulty=difficulty,
        source="image_ocr",
    )
    db.add(q)
    await db.flush()
    return q


@router.post("/import/csv")
async def import_questions_from_csv(
    file: UploadFile = File(...),
    subject_id: UUID | None = Form(None),
    subject_name: str | None = Form(None),
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    """Upload a CSV/Excel file and bulk-import questions."""
    sid = await _resolve_subject(db, subject_id, subject_name)

    contents = await file.read()
    filename = file.filename or ""

    rows = []
    if filename.endswith((".xlsx", ".xls")):
        try:
            import openpyxl
        except ImportError:
            raise HTTPException(status_code=500, detail="openpyxl 未安装，请联系管理员")
        wb = openpyxl.load_workbook(filename=io.BytesIO(contents), read_only=True)
        ws = wb.active
        rows = [[cell.value for cell in row] for row in ws.iter_rows(values_only=True)]
        if rows:
            rows = [r for r in rows if any(v is not None for v in r)]  # skip empty
    else:
        text = contents.decode("utf-8-sig")
        reader = csv.reader(io.StringIO(text))
        header = next(reader, None)
        rows = [row for row in reader if row]

    if not rows:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="文件为空或格式不正确")

    # Detect if first row is header
    first_row = rows[0]
    header_map = {}
    if any(h in ("content", "题目", "题目内容") for h in [str(x).lower() for x in first_row]):
        header = [str(x).lower().strip() for x in first_row]
        header_map = {
            "content": header.index("content") if "content" in header else
                       header.index("题目") if "题目" in header else
                       header.index("题目内容") if "题目内容" in header else 0,
            "answer": header.index("answer") if "answer" in header else
                      header.index("答案") if "答案" in header else -1,
            "explanation": header.index("explanation") if "explanation" in header else
                           header.index("解析") if "解析" in header else -1,
            "difficulty": header.index("difficulty") if "difficulty" in header else
                          header.index("难度") if "难度" in header else -1,
            "question_type": header.index("question_type") if "question_type" in header else
                             header.index("题型") if "题型" in header else -1,
            "grade_level": header.index("grade_level") if "grade_level" in header else
                           header.index("年级") if "年级" in header else -1,
        }
        rows = rows[1:]  # skip header

    created = 0
    skipped = 0
    for row in rows:
        if not row or not str(row[header_map.get("content", 0) or 0]).strip():
            skipped += 1
            continue

        content_idx = header_map.get("content", 0) or 0
        content = str(row[content_idx]).strip() if content_idx < len(row) else ""
        if not content:
            skipped += 1
            continue

        answer_idx = header_map.get("answer", -1)
        answer = str(row[answer_idx]).strip() if answer_idx >= 0 and answer_idx < len(row) else None
        expl_idx = header_map.get("explanation", -1)
        explanation = str(row[expl_idx]).strip() if expl_idx >= 0 and expl_idx < len(row) else None
        diff_idx = header_map.get("difficulty", -1)
        try:
            difficulty = int(row[diff_idx]) if diff_idx >= 0 and diff_idx < len(row) else 1
        except (ValueError, TypeError):
            difficulty = 1
        type_idx = header_map.get("question_type", -1)
        question_type = str(row[type_idx]).strip() if type_idx >= 0 and type_idx < len(row) else None
        grade_idx = header_map.get("grade_level", -1)
        grade_level = str(row[grade_idx]).strip() if grade_idx >= 0 and grade_idx < len(row) else None

        q = Question(
            subject_id=sid,
            grade_level=grade_level,
            content=content,
            answer=answer,
            explanation=explanation,
            difficulty=difficulty,
            question_type=question_type,
            source="csv_import",
        )
        db.add(q)
        created += 1

    await db.flush()
    return {"created": created, "skipped": skipped}


@router.post("/import/document")
async def import_questions_from_document(
    file: UploadFile = File(...),
    subject_id: UUID | None = Form(None),
    subject_name: str | None = Form(None),
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    """Upload a Word/PDF document, extract text, parse questions, and bulk-import."""
    sid = await _resolve_subject(db, subject_id, subject_name)

    contents = await file.read()
    filename = file.filename or ""
    text = ""

    if filename.endswith((".docx",)):
        try:
            from docx import Document
        except ImportError:
            raise HTTPException(status_code=500, detail="python-docx 未安装，请联系管理员")
        doc = Document(io.BytesIO(contents))
        text = "\n".join(p.text for p in doc.paragraphs)
    elif filename.endswith((".pdf",)):
        try:
            from pypdf import PdfReader
        except ImportError:
            raise HTTPException(status_code=500, detail="pypdf 未安装，请联系管理员")
        reader = PdfReader(io.BytesIO(contents))
        text = "\n".join(page.extract_text() or "" for page in reader.pages)
    else:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="仅支持 .docx 和 .pdf 文件")

    if not text.strip():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="文档内容为空")

    # Parse questions by question number pattern: "1." "2." "3." etc.
    # Split by lines starting with number followed by dot
    sections = re.split(r"\n(?=\d+[\.\、\s])", text)
    sections = [s.strip() for s in sections if s.strip()]

    created = 0
    for section in sections:
        # Remove leading number
        content = re.sub(r"^\d+[\.\、\s]*", "", section).strip()
        if not content:
            continue

        q = Question(
            subject_id=sid,
            content=content,
            source="document_import",
        )
        db.add(q)
        created += 1

    await db.flush()
    return {"created": created, "total_sections": len(sections)}
