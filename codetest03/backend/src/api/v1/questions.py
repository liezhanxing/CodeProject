from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db_session
from src.models.question import Question
from src.schemas.question import QuestionCreate, QuestionResponse
from src.services.ai.question_generator import QuestionGenerator

router = APIRouter(prefix="/questions", tags=["题库"])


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
    generator = QuestionGenerator()
    questions = await generator.generate(
        subject=data.subject,
        grade_level=data.grade_level,
        knowledge_points=data.knowledge_points,
        difficulty=data.difficulty,
        question_type=data.question_type,
        count=data.count,
    )
    return {"generated": len(questions), "questions": questions}
