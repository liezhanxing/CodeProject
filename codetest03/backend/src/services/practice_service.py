from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.error_record import ErrorRecord
from src.models.practice import PracticeAnswer, PracticeSession
from src.models.question import Question
from src.services.bkt_service import BKTService


class PracticeService:
    """Handles practice session lifecycle: start, answer, end."""

    def __init__(self, db: AsyncSession):
        self.db = db
        self.bkt = BKTService(db)

    async def start_session(
        self,
        child_id: UUID,
        subject_id: UUID,
        session_type: str = "adaptive_practice",
        question_ids: list[UUID] | None = None,
    ) -> PracticeSession:
        if question_ids is None:
            question_ids = await self._select_questions(subject_id, count=10)

        session = PracticeSession(
            child_id=child_id,
            subject_id=subject_id,
            session_type=session_type,
            questions=[str(qid) for qid in question_ids],
        )
        self.db.add(session)
        await self.db.flush()
        return session

    async def submit_answer(
        self,
        session_id: UUID,
        question_id: UUID,
        child_answer: str,
        time_spent: int | None = None,
        hint_used: bool = False,
    ) -> PracticeAnswer:
        result = await self.db.execute(select(Question).where(Question.id == question_id))
        question = result.scalar_one_or_none()

        is_correct = self._check_answer(child_answer, question.answer if question else None)

        answer = PracticeAnswer(
            session_id=session_id,
            question_id=question_id,
            child_answer=child_answer,
            is_correct=is_correct,
            time_spent_seconds=time_spent,
            hint_used=hint_used,
        )
        self.db.add(answer)
        await self.db.flush()

        if not is_correct and question:
            error = ErrorRecord(
                child_id=(await self._get_session_child_id(session_id)),
                question_id=question_id,
                child_answer=child_answer,
                correct_answer=question.answer,
                error_context={"session_id": str(session_id), "hint_used": hint_used},
            )
            self.db.add(error)
            await self.db.flush()

        # Update BKT mastery for each knowledge point
        child_id = await self._get_session_child_id(session_id)
        if question and question.knowledge_points:
            for kp_id in question.knowledge_points:
                await self.bkt.update_after_answer(child_id, kp_id, is_correct)

        return answer

    async def end_session(self, session_id: UUID) -> dict:
        result = await self.db.execute(
            select(PracticeAnswer).where(PracticeAnswer.session_id == session_id)
        )
        answers = result.scalars().all()

        total = len(answers)
        correct = sum(1 for a in answers if a.is_correct)
        score = round((correct / total * 100), 1) if total > 0 else 0

        result = await self.db.execute(select(PracticeSession).where(PracticeSession.id == session_id))
        session = result.scalar_one()
        session.end_time = datetime.now(timezone.utc)
        session.score = str(score)
        session.time_spent_seconds = sum(
            a.time_spent_seconds or 0 for a in answers
        )
        await self.db.flush()

        return {
            "session_id": str(session_id),
            "total": total,
            "correct": correct,
            "score": score,
            "time_spent": session.time_spent_seconds,
        }

    async def get_session(self, session_id: UUID) -> PracticeSession | None:
        result = await self.db.execute(
            select(PracticeSession).where(PracticeSession.id == session_id)
        )
        return result.scalar_one_or_none()

    async def get_session_answers(self, session_id: UUID) -> list[PracticeAnswer]:
        result = await self.db.execute(
            select(PracticeAnswer)
            .where(PracticeAnswer.session_id == session_id)
            .order_by(PracticeAnswer.created_at)
        )
        return list(result.scalars().all())

    async def _select_questions(self, subject_id: UUID, count: int = 10) -> list[UUID]:
        result = await self.db.execute(
            select(Question.id)
            .where(Question.subject_id == subject_id)
            .order_by(func.random())
            .limit(count)
        )
        return [row[0] for row in result.all()]

    async def _get_session_child_id(self, session_id: UUID) -> UUID:
        result = await self.db.execute(
            select(PracticeSession.child_id).where(PracticeSession.id == session_id)
        )
        return result.scalar_one()

    @staticmethod
    def _check_answer(child: str | None, correct: str | None) -> bool:
        if child is None or correct is None:
            return False
        return child.strip().lower() == correct.strip().lower()
