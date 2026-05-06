from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db_session
from src.models.error_record import ErrorRecord
from src.models.practice import PracticeSession
from src.services.bkt_service import BKTService

router = APIRouter(prefix="/progress", tags=["学情跟踪"])


@router.get("/{child_id}")
async def get_progress(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    sessions_result = await db.execute(
        select(PracticeSession)
        .where(PracticeSession.child_id == child_id)
        .order_by(PracticeSession.start_time.desc())
    )
    sessions = sessions_result.scalars().all()

    errors_result = await db.execute(
        select(ErrorRecord).where(
            ErrorRecord.child_id == child_id,
            ErrorRecord.mastery_status != "mastered",
        )
    )
    unmastered_errors = errors_result.scalars().all()

    bkt = BKTService(db)
    mastery_map = await bkt.get_mastery_map(child_id)
    recommendations = await bkt.get_recommendations(child_id)

    avg_score = 0
    scored_sessions = [s for s in sessions if s.score]
    if scored_sessions:
        avg_score = round(sum(float(s.score) for s in scored_sessions) / len(scored_sessions), 1)

    return {
        "total_sessions": len(sessions),
        "total_practice_questions": sum(
            len(s.questions or []) for s in sessions
        ),
        "avg_score": avg_score,
        "unmastered_errors": len(unmastered_errors),
        "mastery_map": mastery_map,
        "recommendations": recommendations[:5],
        "recent_sessions": [
            {
                "id": str(s.id),
                "subject_id": str(s.subject_id),
                "session_type": s.session_type,
                "score": s.score,
                "start_time": str(s.start_time),
            }
            for s in sessions[:5]
        ],
    }


@router.get("/{child_id}/knowledge-map")
async def get_knowledge_map(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    bkt = BKTService(db)
    return await bkt.get_mastery_map(child_id)


@router.get("/{child_id}/recommendations")
async def get_recommendations(
    child_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    bkt = BKTService(db)
    return await bkt.get_recommendations(child_id)
