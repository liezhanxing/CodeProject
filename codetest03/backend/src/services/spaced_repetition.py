"""Spaced repetition scheduling for error review.

Uses a modified Ebbinghaus forgetting curve:
  Round 0 (new error)     → review after 1 day
  Round 1 (reviewed once) → review after 3 days
  Round 2 (reviewed twice)→ review after 7 days
  Round 3 (reviewed 3x)   → review after 14 days
  Round 4 (reviewed 4x)   → review after 30 days → mastered

If wrong at any round, reset to round 0 with a new similar question.
"""

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.error_record import ErrorRecord

# Days until next review, indexed by review_count
REVIEW_INTERVALS = [1, 3, 7, 14, 30]


class SpacedRepetitionService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_due_reviews(self, child_id: UUID, now: datetime | None = None) -> list[ErrorRecord]:
        """Get all error records due for review for a given child."""
        now = now or datetime.now(timezone.utc)

        result = await self.db.execute(
            select(ErrorRecord).where(
                ErrorRecord.child_id == child_id,
                ErrorRecord.mastery_status != "mastered",
            )
        )
        errors = list(result.scalars().all())

        due = []
        for error in errors:
            next_review = self._next_review_date(error)
            if next_review <= now:
                due.append(error)

        return due

    async def get_review_summary(self, child_id: UUID) -> dict:
        """Get a summary of review status for a child's errors."""
        result = await self.db.execute(
            select(ErrorRecord).where(ErrorRecord.child_id == child_id)
        )
        errors = list(result.scalars().all())

        now = datetime.now(timezone.utc)
        due_today = 0
        due_this_week = 0
        mastered = 0

        for error in errors:
            if error.mastery_status == "mastered":
                mastered += 1
                continue

            next_review = self._next_review_date(error)
            if next_review <= now:
                due_today += 1

            if next_review <= now + timedelta(days=7):
                due_this_week += 1

        return {
            "total_errors": len(errors),
            "due_today": due_today,
            "due_this_week": due_this_week,
            "mastered": mastered,
            "unmastered": len(errors) - mastered,
        }

    async def mark_reviewed(self, record_id: UUID, is_correct: bool) -> ErrorRecord:
        """Mark an error as reviewed and update mastery status."""
        result = await self.db.execute(
            select(ErrorRecord).where(ErrorRecord.id == record_id)
        )
        error = result.scalar_one_or_none()
        if not error:
            raise ValueError(f"Error record {record_id} not found")

        error.review_count += 1
        error.last_reviewed_at = datetime.now(timezone.utc).isoformat()

        if is_correct:
            review_round = error.review_count
            if review_round >= len(REVIEW_INTERVALS):
                error.mastery_status = "mastered"
            else:
                error.mastery_status = "reviewing"
        else:
            # Reset progress on wrong review
            error.review_count = 0
            error.mastery_status = "unmastered"

        await self.db.flush()
        return error

    def _next_review_date(self, error: ErrorRecord) -> datetime:
        """Calculate the next review date based on review count."""
        if error.mastery_status == "mastered":
            return datetime.max.replace(tzinfo=timezone.utc)

        if error.last_reviewed_at:
            try:
                last_reviewed = datetime.fromisoformat(error.last_reviewed_at)
            except (ValueError, TypeError):
                last_reviewed = error.created_at or datetime.now(timezone.utc)
        else:
            last_reviewed = error.created_at or datetime.now(timezone.utc)

        # Make timezone-aware if naive
        if last_reviewed.tzinfo is None:
            last_reviewed = last_reviewed.replace(tzinfo=timezone.utc)

        review_index = min(error.review_count, len(REVIEW_INTERVALS) - 1)
        days = REVIEW_INTERVALS[review_index]

        return last_reviewed + timedelta(days=days)
