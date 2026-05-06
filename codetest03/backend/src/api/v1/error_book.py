from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from src.api.dependencies import get_current_user, get_db_session
from src.config import settings
from src.models.error_record import ErrorRecord
from src.models.question import Question
from src.schemas.error_book import ErrorRecordCreate, ErrorRecordResponse
from src.services.ai.baidu_ocr import BaiduOCRService
from src.services.ai.error_analyzer import ErrorAnalyzer
from src.services.ai.question_generator import QuestionGenerator
from src.services.spaced_repetition import SpacedRepetitionService
from src.utils import save_uploaded_image

router = APIRouter(prefix="/error-book", tags=["错题本"])


@router.post("/", response_model=ErrorRecordResponse, status_code=status.HTTP_201_CREATED)
async def add_error(
    data: ErrorRecordCreate,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    record = ErrorRecord(**data.model_dump())
    db.add(record)
    await db.flush()
    return record


@router.post("/upload", response_model=ErrorRecordResponse, status_code=status.HTTP_201_CREATED)
async def upload_error_photo(
    child_id: UUID = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    """Upload a photo of a wrong problem, run Baidu OCR, and create an error record."""
    # Validate file
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="请上传图片文件")

    max_size = settings.max_upload_size_mb * 1024 * 1024
    contents = await file.read()
    if len(contents) > max_size:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"图片过大，最大 {settings.max_upload_size_mb}MB")

    # Save image
    try:
        image_path = save_uploaded_image(contents, child_id, settings.upload_dir, file.content_type)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    # Run Baidu OCR
    ocr_text = ""
    try:
        ocr_service = BaiduOCRService()
        ocr_text = await ocr_service.recognize(contents)
    except Exception:
        # OCR failed, still save the record with the image
        pass

    # Create error record
    record = ErrorRecord(
        child_id=child_id,
        question_id=None,
        child_answer=None,
        correct_answer=None,
        image_path=image_path,
        error_context={
            "source": "photo_upload",
            "ocr_confidence": 1.0 if ocr_text else 0,
            "original_image_text": ocr_text,
        },
    )
    db.add(record)
    await db.flush()

    return record


@router.get("/{record_id}/image")
async def get_error_image(
    record_id: UUID,
    db: AsyncSession = Depends(get_db_session),
):
    """Return the uploaded image for an error record."""
    from fastapi.responses import FileResponse

    result = await db.execute(select(ErrorRecord).where(ErrorRecord.id == record_id))
    record = result.scalar_one_or_none()
    if not record or not record.image_path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="图片不存在")

    file_path = Path(record.image_path)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="图片文件不存在")

    return FileResponse(str(file_path))


@router.get("/{child_id}", response_model=list[ErrorRecordResponse])
async def list_errors(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(ErrorRecord)
        .options(joinedload(ErrorRecord.question))
        .where(ErrorRecord.child_id == child_id)
        .order_by(ErrorRecord.created_at.desc())
    )
    records = result.scalars().unique().all()

    # Serialize with question data
    response_data = []
    for record in records:
        question_data = None
        if record.question:
            question_data = {
                "id": str(record.question.id),
                "content": record.question.content,
                "answer": record.question.answer,
                "explanation": record.question.explanation,
                "difficulty": record.question.difficulty,
            }
        record_dict = {
            "id": str(record.id),
            "child_id": str(record.child_id),
            "question_id": str(record.question_id) if record.question_id else None,
            "child_answer": record.child_answer,
            "correct_answer": record.correct_answer,
            "error_type": record.error_type,
            "mastery_status": record.mastery_status,
            "review_count": record.review_count,
            "image_path": record.image_path,
            "error_context": record.error_context,
            "question": question_data,
            "explanation": record.explanation,
        }
        response_data.append(record_dict)

    return response_data


@router.put("/{record_id}/mastery", response_model=ErrorRecordResponse)
async def update_mastery(
    record_id: UUID,
    mastery_status: str,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(select(ErrorRecord).where(ErrorRecord.id == record_id))
    record = result.scalar_one_or_none()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Error record not found")

    record.mastery_status = mastery_status
    record.review_count += 1
    record.last_reviewed_at = datetime.now(timezone.utc).isoformat()

    await db.flush()
    return record


@router.get("/{child_id}/analysis")
async def analyze_errors(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(ErrorRecord).where(
            ErrorRecord.child_id == child_id,
            ErrorRecord.mastery_status != "mastered",
        )
    )
    errors = result.scalars().all()

    error_types = {}
    for e in errors:
        t = e.error_type or "unknown"
        error_types[t] = error_types.get(t, 0) + 1

    return {
        "total_errors": len(errors),
        "by_type": error_types,
        "by_mastery": {
            "unmastered": sum(1 for e in errors if e.mastery_status == "unmastered"),
            "reviewing": sum(1 for e in errors if e.mastery_status == "reviewing"),
        },
    }


@router.post("/{child_id}/generate-review")
async def generate_review_questions(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(ErrorRecord, Question)
        .join(Question, ErrorRecord.question_id == Question.id)
        .where(
            ErrorRecord.child_id == child_id,
            ErrorRecord.mastery_status != "mastered",
            ErrorRecord.question_id.isnot(None),
        )
        .limit(5)
    )
    rows = result.all()

    if not rows:
        return {"generated": 0, "questions": []}

    generator = QuestionGenerator()
    questions = []
    for error, question in rows:
        similar = await generator.generate(
            subject=str(question.subject_id),
            grade_level=question.grade_level or "小学",
            difficulty=max(1, question.difficulty - 1),
            count=1,
        )
        questions.extend(similar)

    return {"generated": len(questions), "questions": questions}


@router.post("/{record_id}/analyze")
async def analyze_error(
    record_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    analyzer = ErrorAnalyzer(db)
    result = await analyzer.analyze_error(record_id)
    return result


@router.post("/{record_id}/explain")
async def get_explanation(
    record_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    analyzer = ErrorAnalyzer(db)
    explanation = await analyzer.generate_explanation(record_id)
    return {"explanation": explanation}


@router.post("/{record_id}/similar")
async def generate_similar(
    record_id: UUID,
    count: int = 3,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    analyzer = ErrorAnalyzer(db)
    result = await analyzer.analyze_error(record_id)
    similar = result.get("similar_questions", [])
    return {"generated": len(similar), "questions": similar}


@router.get("/{child_id}/due-reviews")
async def get_due_reviews(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = SpacedRepetitionService(db)
    due = await service.get_due_reviews(child_id)

    # Only load questions for records that have question_id
    question_ids = [e.question_id for e in due if e.question_id is not None]
    questions = {}
    if question_ids:
        questions_result = await db.execute(
            select(Question).where(Question.id.in_(question_ids))
        )
        questions = {str(q.id): q for q in questions_result.scalars().all()}

    return [
        {
            "record_id": str(e.id),
            "question_id": str(e.question_id) if e.question_id else None,
            "question": {
                "id": str(questions[str(e.question_id)].id),
                "content": questions[str(e.question_id)].content,
                "answer": questions[str(e.question_id)].answer,
                "explanation": questions[str(e.question_id)].explanation,
                "difficulty": questions[str(e.question_id)].difficulty,
            } if str(e.question_id) in questions else None,
            "question_text": e.error_context.get("original_image_text") if e.error_context else None,
            "child_answer": e.child_answer,
            "correct_answer": e.correct_answer,
            "error_type": e.error_type,
            "explanation": e.explanation,
            "review_count": e.review_count,
            "mastery_status": e.mastery_status,
            "image_path": e.image_path,
        }
        for e in due
    ]


@router.get("/{child_id}/review-summary")
async def review_summary(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = SpacedRepetitionService(db)
    return await service.get_review_summary(child_id)


@router.post("/review/{record_id}")
async def submit_review(
    record_id: UUID,
    is_correct: bool,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = SpacedRepetitionService(db)
    error = await service.mark_reviewed(record_id, is_correct)
    return {
        "record_id": str(record_id),
        "mastery_status": error.mastery_status,
        "review_count": error.review_count,
    }
