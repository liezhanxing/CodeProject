from uuid import UUID

from pydantic import BaseModel


class SubjectCreate(BaseModel):
    name: str
    icon: str | None = None
    grade_range: str | None = None
    description: str | None = None


class SubjectResponse(BaseModel):
    id: UUID
    name: str
    icon: str | None = None
    grade_range: str | None = None
    description: str | None = None

    model_config = {"from_attributes": True}
