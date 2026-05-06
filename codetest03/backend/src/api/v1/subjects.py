from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db_session
from src.models.knowledge_point import KnowledgePoint
from src.models.subject import Subject
from src.schemas.subject import SubjectCreate, SubjectResponse
from src.services.knowledge_service import KnowledgeService

router = APIRouter(prefix="/subjects", tags=["学科"])


class KnowledgePointCreate(BaseModel):
    name: str
    parent_id: UUID | None = None
    description: str | None = None
    grade_level: str | None = None


class KnowledgePointResponse(BaseModel):
    id: UUID
    name: str
    description: str | None = None
    grade_level: str | None = None
    parent_id: UUID | None = None

    model_config = {"from_attributes": True}


@router.post("/", response_model=SubjectResponse, status_code=status.HTTP_201_CREATED)
async def create_subject(
    data: SubjectCreate,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    subject = Subject(**data.model_dump())
    db.add(subject)
    await db.flush()
    return subject


@router.get("/", response_model=list[SubjectResponse])
async def list_subjects(
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(select(Subject))
    return result.scalars().all()


@router.get("/{subject_id}", response_model=SubjectResponse)
async def get_subject(
    subject_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(select(Subject).where(Subject.id == subject_id))
    subject = result.scalar_one_or_none()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found")
    return subject


@router.get("/{subject_id}/knowledge-tree")
async def get_knowledge_tree(
    subject_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = KnowledgeService(db)
    tree = await service.get_knowledge_tree(subject_id)
    return tree


@router.post("/{subject_id}/knowledge-points", response_model=KnowledgePointResponse, status_code=status.HTTP_201_CREATED)
async def create_knowledge_point(
    subject_id: UUID,
    data: KnowledgePointCreate,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = KnowledgeService(db)
    point = await service.create_knowledge_point(
        subject_id=subject_id,
        name=data.name,
        parent_id=data.parent_id,
        description=data.description,
        grade_level=data.grade_level,
    )
    return KnowledgePointResponse(
        id=point.id,
        name=point.name,
        description=point.description,
        grade_level=point.grade_level,
        parent_id=point.parent_id,
    )


@router.get("/knowledge-points/{point_id}", response_model=KnowledgePointResponse)
async def get_knowledge_point(
    point_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    service = KnowledgeService(db)
    point = await service.get_point_detail(point_id)
    if not point:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Knowledge point not found")
    return KnowledgePointResponse(
        id=point.id,
        name=point.name,
        description=point.description,
        grade_level=point.grade_level,
        parent_id=point.parent_id,
    )
