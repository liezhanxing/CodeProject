"""Knowledge point management: tree building, CRUD, subject association."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.knowledge_point import KnowledgePoint
from src.models.subject import Subject


class KnowledgeService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_knowledge_tree(self, subject_id: UUID) -> list[dict]:
        """Build a hierarchical knowledge tree for a subject."""
        result = await self.db.execute(
            select(KnowledgePoint).where(KnowledgePoint.subject_id == subject_id)
        )
        points = list(result.scalars().all())

        return self._build_tree(points)

    async def create_knowledge_point(
        self,
        subject_id: UUID,
        name: str,
        parent_id: UUID | None = None,
        description: str | None = None,
        grade_level: str | None = None,
    ) -> KnowledgePoint:
        point = KnowledgePoint(
            subject_id=subject_id,
            parent_id=parent_id,
            name=name,
            description=description,
            grade_level=grade_level,
        )
        self.db.add(point)
        await self.db.flush()
        return point

    async def get_point_detail(self, point_id: UUID) -> KnowledgePoint | None:
        result = await self.db.execute(
            select(KnowledgePoint).where(KnowledgePoint.id == point_id)
        )
        return result.scalar_one_or_none()

    async def get_children(self, parent_id: UUID) -> list[KnowledgePoint]:
        result = await self.db.execute(
            select(KnowledgePoint).where(KnowledgePoint.parent_id == parent_id)
        )
        return list(result.scalars().all())

    async def get_all_for_subject(self, subject_id: UUID) -> list[KnowledgePoint]:
        result = await self.db.execute(
            select(KnowledgePoint).where(KnowledgePoint.subject_id == subject_id)
        )
        return list(result.scalars().all())

    def _build_tree(self, points: list[KnowledgePoint]) -> list[dict]:
        """Convert flat list of knowledge points into a tree structure."""
        point_map: dict[str, dict] = {}
        roots: list[dict] = []

        for p in points:
            pid = str(p.id)
            point_map[pid] = {
                "id": pid,
                "name": p.name,
                "description": p.description,
                "grade_level": p.grade_level,
                "children": [],
            }

        for p in points:
            pid = str(p.id)
            node = point_map[pid]
            if p.parent_id is None:
                roots.append(node)
            else:
                parent_id_str = str(p.parent_id)
                if parent_id_str in point_map:
                    point_map[parent_id_str]["children"].append(node)

        return roots
