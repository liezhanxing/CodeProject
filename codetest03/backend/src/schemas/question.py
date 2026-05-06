from uuid import UUID

from pydantic import BaseModel


class QuestionCreate(BaseModel):
    subject_id: UUID
    grade_level: str | None = None
    content: str
    answer: str | None = None
    explanation: str | None = None
    difficulty: int = 1
    knowledge_points: list[UUID] | None = None
    question_type: str | None = None
    source: str = "manual"


class QuestionResponse(BaseModel):
    id: UUID
    subject_id: UUID
    grade_level: str | None = None
    content: str
    answer: str | None = None
    explanation: str | None = None
    difficulty: int
    knowledge_points: list[UUID] | None = None
    question_type: str | None = None
    source: str
    image_path: str | None = None

    model_config = {"from_attributes": True}
