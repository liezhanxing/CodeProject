from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db_session
from src.models.question import Question
from src.services.ai.question_generator import QuestionGenerator
from src.services.practice_service import PracticeService

router = APIRouter(prefix="/practice", tags=["练习"])


class GenerateAndStartRequest(BaseModel):
    child_id: UUID
    subject_id: UUID
    subject_name: str = "数学"
    grade_level: str = "小学"
    difficulty: int = 1
    count: int = 5


class StartPracticeRequest(BaseModel):
    child_id: UUID
    subject_id: UUID
    session_type: str = "adaptive_practice"
    question_ids: list[UUID] | None = None


class SubmitAnswerRequest(BaseModel):
    question_id: UUID
    child_answer: str
    time_spent: int | None = None
    hint_used: bool = False


@router.post("/generate-and-start")
async def generate_and_start(
    data: GenerateAndStartRequest,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    generator = QuestionGenerator()
    generated = await generator.generate(
        subject=data.subject_name,
        grade_level=data.grade_level,
        difficulty=data.difficulty,
        count=data.count,
    )

    # Save generated questions to DB
    saved_ids = []
    for q_data in generated:
        question = Question(
            subject_id=data.subject_id,
            grade_level=data.grade_level,
            content=q_data["content"],
            answer=q_data.get("answer"),
            explanation=q_data.get("explanation"),
            difficulty=q_data.get("difficulty", data.difficulty),
            question_type=q_data.get("question_type"),
            source=q_data.get("source", "llm_generated"),
        )
        db.add(question)
        await db.flush()
        saved_ids.append(question.id)

    if not saved_ids:
        raise HTTPException(status_code=400, detail="未能生成题目，请重试")

    service = PracticeService(db)
    session = await service.start_session(
        child_id=data.child_id,
        subject_id=data.subject_id,
        question_ids=saved_ids,
    )

    questions_result = await db.execute(select(Question).where(Question.id.in_(saved_ids)))
    questions = questions_result.scalars().all()

    return {
        "session_id": str(session.id),
        "questions": [
            {
                "id": str(q.id),
                "content": q.content,
                "answer": q.answer,
                "explanation": q.explanation,
                "difficulty": q.difficulty,
                "question_type": q.question_type,
            }
            for q in questions
        ],
    }


@router.post("/start")
async def start_practice(
    data: StartPracticeRequest,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = PracticeService(db)
    session = await service.start_session(
        child_id=data.child_id,
        subject_id=data.subject_id,
        session_type=data.session_type,
        question_ids=data.question_ids,
    )

    if data.question_ids:
        questions_result = await db.execute(
            select(Question).where(Question.id.in_(data.question_ids))
        )
        questions = questions_result.scalars().all()
    else:
        questions = []

    return {
        "session_id": str(session.id),
        "questions": [
            {
                "id": str(q.id),
                "content": q.content,
                "difficulty": q.difficulty,
                "question_type": q.question_type,
            }
            for q in questions
        ],
    }


@router.post("/{session_id}/answer")
async def submit_answer(
    session_id: UUID,
    data: SubmitAnswerRequest,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = PracticeService(db)
    answer = await service.submit_answer(
        session_id=session_id,
        question_id=data.question_id,
        child_answer=data.child_answer,
        time_spent=data.time_spent,
        hint_used=data.hint_used,
    )

    question_result = await db.execute(select(Question).where(Question.id == data.question_id))
    question = question_result.scalar_one_or_none()

    return {
        "is_correct": answer.is_correct,
        "correct_answer": question.answer if question else None,
        "explanation": question.explanation if question else None,
    }


@router.post("/{session_id}/end")
async def end_practice(
    session_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = PracticeService(db)
    result = await service.end_session(session_id)
    return result


@router.get("/{session_id}")
async def get_session(
    session_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = PracticeService(db)
    session = await service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    answers = await service.get_session_answers(session_id)

    return {
        "session_id": str(session.id),
        "subject_id": str(session.subject_id),
        "session_type": session.session_type,
        "score": session.score,
        "start_time": str(session.start_time),
        "end_time": str(session.end_time),
        "answers": [
            {
                "question_id": str(a.question_id),
                "child_answer": a.child_answer,
                "is_correct": a.is_correct,
                "hint_used": a.hint_used,
            }
            for a in answers
        ],
    }
