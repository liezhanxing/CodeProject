"""Background spaced repetition reminder checker."""

import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import select

from src.core.database import async_session
from src.models.child import Child
from src.services.spaced_repetition import SpacedRepetitionService

logger = logging.getLogger("spaced_repetition_scheduler")


async def start_spaced_repetition_checker():
    """Check for due reviews every 30 minutes and log reminders."""
    while True:
        try:
            await asyncio.sleep(1800)  # 30 minutes

            async with async_session() as db:
                result = await db.execute(select(Child))
                children = result.scalars().all()

                for child in children:
                    try:
                        sr = SpacedRepetitionService(db)
                        due = await sr.get_due_reviews(child.id, datetime.now(timezone.utc))
                        if due:
                            logger.info(
                                f"提醒: {child.name} 有 {len(due)} 道错题待复习"
                            )
                    except Exception:
                        logger.exception(f"Error checking reviews for child {child.id}")

        except asyncio.CancelledError:
            raise
        except Exception:
            logger.exception("Spaced repetition scheduler error")
