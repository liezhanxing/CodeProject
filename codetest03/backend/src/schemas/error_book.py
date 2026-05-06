from typing import Any
from uuid import UUID

from pydantic import BaseModel


class ErrorRecordCreate(BaseModel):
    child_id: UUID
    question_id: UUID | None = None
    child_answer: str | None = None
    correct_answer: str | None = None
    error_type: str | None = None
    image_path: str | None = None


class ErrorRecordResponse(BaseModel):
    id: UUID
    child_id: UUID
    question_id: UUID | None = None
    child_answer: str | None = None
    correct_answer: str | None = None
    error_type: str | None = None
    mastery_status: str
    review_count: int
    image_path: str | None = None
    error_context: dict[str, Any] | None = None
    question: dict[str, Any] | None = None
    explanation: str | None = None

    model_config = {"from_attributes": True}
