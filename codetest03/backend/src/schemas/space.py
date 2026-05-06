from uuid import UUID

from pydantic import BaseModel

from src.schemas.child import ChildCreate, ChildResponse


class SpaceCreate(BaseModel):
    child: ChildCreate
    space_name: str


class SpaceUpdate(BaseModel):
    name: str | None = None
    theme: dict | None = None
    settings: dict | None = None
    active: bool | None = None


class SpaceResponse(BaseModel):
    id: UUID
    name: str
    active: bool
    child: ChildResponse | None = None

    model_config = {"from_attributes": True}
