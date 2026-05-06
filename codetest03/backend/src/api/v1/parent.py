"""Parent dashboard: family-level overview and data export."""

import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db
from src.models.chat import ChatSession
from src.models.child import Child
from src.models.error_record import ErrorRecord
from src.models.family import Family
from src.models.knowledge_mastery import ChildKnowledgeMastery
from src.models.knowledge_point import KnowledgePoint
from src.models.learning_space import LearningSpace
from src.models.practice import PracticeSession
from src.services.spaced_repetition import SpacedRepetitionService

router = APIRouter(prefix="/parent", tags=["家长看板"])


@router.get("/dashboard")
async def get_parent_dashboard(
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    family_id = user.get("family_id")
    if not family_id:
        raise HTTPException(status_code=400, detail="family_id not found in token")

    family_result = await db.execute(
        select(Family).where(Family.id == UUID(family_id))
    )
    family = family_result.scalar_one_or_none()
    if not family:
        raise HTTPException(status_code=404, detail="Family not found")

    children_result = await db.execute(
        select(Child, LearningSpace.space_id)
        .outerjoin(LearningSpace, Child.id == LearningSpace.child_id)
        .where(Child.family_id == UUID(family_id))
    )
    rows = children_result.all()

    children_data = []
    total_errors = 0
    total_sessions = 0
    all_scores = []

    for child, space_id in rows:
        # Error stats
        sr = SpacedRepetitionService(db)
        summary = await sr.get_review_summary(child.id)

        # Practice stats
        sess_result = await db.execute(
            select(PracticeSession).where(PracticeSession.child_id == child.id)
        )
        sessions = sess_result.scalars().all()
        session_count = len(sessions)
        scores = [int(s.score.split("/")[0]) for s in sessions if s.score and "/" in s.score]
        avg_score = round(sum(scores) / len(scores), 1) if scores else 0

        # Weak points (lowest 3 mastery scores)
        mastery_result = await db.execute(
            select(ChildKnowledgeMastery, KnowledgePoint.name)
            .join(KnowledgePoint, ChildKnowledgeMastery.knowledge_point_id == KnowledgePoint.id)
            .where(ChildKnowledgeMastery.child_id == child.id)
            .order_by(ChildKnowledgeMastery.mastery_score.asc())
            .limit(3)
        )
        weak_points = [
            {"knowledge_point": name, "mastery_score": round(m.mastery_score, 3)}
            for m, name in mastery_result.all()
            if m.mastery_score < 0.8
        ]

        children_data.append({
            "id": str(child.id),
            "name": child.name,
            "grade": child.grade,
            "space_id": str(space_id) if space_id else None,
            "total_errors": summary["total_errors"],
            "due_today": summary["due_today"],
            "mastered": summary["mastered"],
            "unmastered": summary["unmastered"],
            "practice_sessions": session_count,
            "avg_score": avg_score,
            "weak_points": weak_points,
        })

        total_errors += summary["total_errors"]
        total_sessions += session_count
        all_scores.extend(scores)

    return {
        "family_name": family.name,
        "children": children_data,
        "total_errors": total_errors,
        "total_sessions": total_sessions,
        "avg_score_overall": round(sum(all_scores) / len(all_scores), 1) if all_scores else 0,
    }


@router.get("/export/{child_id}")
async def export_child_data(
    child_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    family_id = user.get("family_id")
    if not family_id:
        raise HTTPException(status_code=400, detail="family_id not found in token")

    # Verify ownership
    child_result = await db.execute(
        select(Child).where(Child.id == child_id, Child.family_id == UUID(family_id))
    )
    child = child_result.scalar_one_or_none()
    if not child:
        raise HTTPException(status_code=403, detail="Child not found in your family")

    # Collect all data
    export_data = {
        "child": {
            "id": str(child.id),
            "name": child.name,
            "grade": child.grade,
            "tutor_personality": child.tutor_personality,
            "openclaw_agent_id": child.openclaw_agent_id,
            "hermes_profile_id": child.hermes_profile_id,
        },
        "error_records": [],
        "practice_sessions": [],
        "knowledge_mastery": [],
        "chat_sessions": [],
    }

    # Error records with questions
    err_result = await db.execute(
        select(ErrorRecord).where(ErrorRecord.child_id == child_id)
    )
    for err in err_result.scalars().all():
        export_data["error_records"].append({
            "id": str(err.id),
            "question_id": str(err.question_id),
            "user_answer": err.user_answer,
            "correct_answer": err.correct_answer,
            "error_type": err.error_type,
            "mastery_status": err.mastery_status,
            "review_count": err.review_count,
            "explanation": err.explanation,
            "created_at": str(err.created_at),
        })

    # Practice sessions
    sess_result = await db.execute(
        select(PracticeSession).where(PracticeSession.child_id == child_id)
    )
    for sess in sess_result.scalars().all():
        export_data["practice_sessions"].append({
            "id": str(sess.id),
            "subject_id": str(sess.subject_id),
            "score": sess.score,
            "start_time": str(sess.start_time),
            "end_time": str(sess.end_time),
        })

    # Knowledge mastery
    mastery_result = await db.execute(
        select(ChildKnowledgeMastery).where(ChildKnowledgeMastery.child_id == child_id)
    )
    for m in mastery_result.scalars().all():
        export_data["knowledge_mastery"].append({
            "knowledge_point_id": str(m.knowledge_point_id),
            "mastery_score": m.mastery_score,
            "p_known": m.p_known,
            "p_slip": m.p_slip,
            "p_guess": m.p_guess,
        })

    # Chat sessions (metadata only)
    chat_result = await db.execute(
        select(ChatSession).where(ChatSession.child_id == child_id)
    )
    for cs in chat_result.scalars().all():
        export_data["chat_sessions"].append({
            "id": str(cs.id),
            "agent_type": cs.agent_type,
            "created_at": str(cs.created_at),
        })

    return export_data
