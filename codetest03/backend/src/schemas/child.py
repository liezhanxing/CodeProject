from uuid import UUID

from pydantic import BaseModel


class ChildCreate(BaseModel):
    name: str
    grade: str | None = None
    avatar_url: str | None = None


class ChildResponse(BaseModel):
    id: UUID
    name: str
    grade: str | None = None
    avatar_url: str | None = None

    model_config = {"from_attributes": True}
