"""Bayesian Knowledge Tracing (BKT) implementation.

BKT models student knowledge as a hidden Markov model with 4 parameters:
- p_known: prior probability the student knows the concept
- p_transition: probability of learning the concept after practice
- p_slip: probability of wrong answer despite knowing the concept
- p_guess: probability of correct answer without knowing

After each answer, we update p(known | observation) using Bayes' rule.
"""

from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.knowledge_mastery import ChildKnowledgeMastery
from src.models.knowledge_point import KnowledgePoint
from src.models.practice import PracticeAnswer, PracticeSession

# Default BKT parameters
DEFAULT_P_KNOWN = Decimal("0.1")  # Initial probability of knowing
DEFAULT_P_TRANSITION = Decimal("0.1")  # Probability of learning from one practice
DEFAULT_P_SLIP = Decimal("0.1")  # Probability of slipping (wrong despite knowing)
DEFAULT_P_GUESS = Decimal("0.1")  # Probability of guessing (right without knowing)
MASTERY_THRESHOLD = Decimal("0.95")  # Consider mastered when p_known >= 0.95


class BKTService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def update_after_answer(
        self,
        child_id: UUID,
        knowledge_point_id: UUID,
        is_correct: bool,
    ) -> ChildKnowledgeMastery:
        """Update BKT mastery after a practice answer."""
        mastery = await self._get_or_create_mastery(child_id, knowledge_point_id)

        p_known = mastery.p_known or DEFAULT_P_KNOWN
        p_slip = mastery.p_slip or DEFAULT_P_SLIP
        p_guess = mastery.p_guess or DEFAULT_P_GUESS
        p_trans = DEFAULT_P_TRANSITION

        # Step 1: P(correct | known) and P(correct | not known)
        if is_correct:
            p_obs_given_known = Decimal("1") - p_slip
            p_obs_given_not_known = p_guess
        else:
            p_obs_given_known = p_slip
            p_obs_given_not_known = Decimal("1") - p_guess

        # Step 2: P(observation) = P(obs|known)*P(known) + P(obs|not_known)*P(not_known)
        p_obs = p_obs_given_known * p_known + p_obs_given_not_known * (Decimal("1") - p_known)

        # Step 3: P(known | observation) = P(obs|known) * P(known) / P(obs)
        if p_obs > 0:
            p_known_posterior = (p_obs_given_known * p_known) / p_obs
        else:
            p_known_posterior = p_known

        # Step 4: Account for learning transition
        p_known_new = p_known_posterior + (Decimal("1") - p_known_posterior) * p_trans

        # Clamp to [0, 1]
        p_known_new = max(Decimal("0"), min(Decimal("1"), p_known_new))

        mastery.p_known = p_known_new
        mastery.mastery_score = p_known_new

        await self.db.flush()
        return mastery

    async def get_mastery_map(self, child_id: UUID) -> list[dict]:
        """Get mastery levels for all knowledge points of a child."""
        result = await self.db.execute(
            select(ChildKnowledgeMastery, KnowledgePoint)
            .join(KnowledgePoint, ChildKnowledgeMastery.knowledge_point_id == KnowledgePoint.id)
            .where(ChildKnowledgeMastery.child_id == child_id)
        )
        rows = result.all()

        return [
            {
                "knowledge_point_id": str(m.knowledge_point_id),
                "knowledge_point_name": kp.name,
                "mastery_score": float(m.mastery_score or 0),
                "p_known": float(m.p_known or 0),
                "p_slip": float(m.p_slip or DEFAULT_P_SLIP),
                "p_guess": float(m.p_guess or DEFAULT_P_GUESS),
            }
            for m, kp in rows
        ]

    async def get_recommendations(self, child_id: UUID) -> list[dict]:
        """Recommend knowledge points to practice based on BKT scores."""
        result = await self.db.execute(
            select(ChildKnowledgeMastery, KnowledgePoint)
            .join(KnowledgePoint, ChildKnowledgeMastery.knowledge_point_id == KnowledgePoint.id)
            .where(ChildKnowledgeMastery.child_id == child_id)
        )
        rows = result.all()

        recommendations = []
        for m, kp in rows:
            score = m.mastery_score or Decimal("0")
            if score < MASTERY_THRESHOLD:
                priority = "high" if score < Decimal("0.5") else "medium" if score < Decimal("0.8") else "low"
                recommendations.append({
                    "knowledge_point_id": str(m.knowledge_point_id),
                    "knowledge_point_name": kp.name,
                    "mastery_score": float(score),
                    "priority": priority,
                })

        # Sort by mastery_score ascending (weakest first)
        recommendations.sort(key=lambda x: x["mastery_score"])
        return recommendations

    async def _get_or_create_mastery(
        self, child_id: UUID, knowledge_point_id: UUID
    ) -> ChildKnowledgeMastery:
        result = await self.db.execute(
            select(ChildKnowledgeMastery).where(
                ChildKnowledgeMastery.child_id == child_id,
                ChildKnowledgeMastery.knowledge_point_id == knowledge_point_id,
            )
        )
        mastery = result.scalar_one_or_none()

        if mastery is None:
            mastery = ChildKnowledgeMastery(
                child_id=child_id,
                knowledge_point_id=knowledge_point_id,
                p_known=DEFAULT_P_KNOWN,
                mastery_score=DEFAULT_P_KNOWN,
            )
            self.db.add(mastery)
            await self.db.flush()

        return mastery
