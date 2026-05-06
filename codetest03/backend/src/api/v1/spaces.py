from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import joinedload
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import get_current_user, get_db_session
from src.models.family import Family
from src.models.learning_space import LearningSpace
from src.schemas.space import SpaceCreate, SpaceResponse, SpaceUpdate
from src.schemas.token import TokenResponse
from src.core.security import create_access_token, hash_password

router = APIRouter(prefix="/spaces", tags=["学习空间"])


@router.post("/", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def create_space(
    data: SpaceCreate,
    db: AsyncSession = Depends(get_db_session),
):
    family = Family(name=data.child.name)
    db.add(family)
    await db.flush()

    from src.models.child import Child

    child = Child(
        family_id=family.id,
        name=data.child.name,
        grade=data.child.grade,
        avatar_url=data.child.avatar_url,
    )
    db.add(child)
    await db.flush()

    space = LearningSpace(child_id=child.id, name=data.space_name)
    db.add(space)
    await db.flush()

    token = create_access_token({"family_id": str(family.id), "child_id": str(child.id)})

    return TokenResponse(access_token=token, family_id=family.id, child_id=child.id)


@router.get("/", response_model=list[SpaceResponse])
async def list_spaces(
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(LearningSpace)
        .options(joinedload(LearningSpace.child))
        .where(LearningSpace.active.is_(True))
    )
    spaces = result.unique().scalars().all()
    return spaces


@router.get("/{space_id}", response_model=SpaceResponse)
async def get_space(
    space_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(LearningSpace)
        .options(joinedload(LearningSpace.child))
        .where(LearningSpace.id == space_id)
    )
    space = result.unique().scalar_one_or_none()
    if not space:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")
    return space


@router.put("/{space_id}", response_model=SpaceResponse)
async def update_space(
    space_id: UUID,
    data: SpaceUpdate,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(LearningSpace)
        .options(joinedload(LearningSpace.child))
        .where(LearningSpace.id == space_id)
    )
    space = result.unique().scalar_one_or_none()
    if not space:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")

    update_data = data.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(space, key, value)

    await db.flush()
    return space


@router.delete("/{space_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_space(
    space_id: UUID,
    db: AsyncSession = Depends(get_db_session),
    user: dict = Depends(get_current_user),
):
    result = await db.execute(
        select(LearningSpace)
        .where(LearningSpace.id == space_id)
    )
    space = result.scalar_one_or_none()
    if not space:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Space not found")

    await db.delete(space)
    await db.flush()
