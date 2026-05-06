from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, Text, UUID
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class ErrorRecord(Base, IdMixin, TimestampMixin):
    __tablename__ = "error_records"

    child_id = Column(UUID(as_uuid=True), ForeignKey("children.id"), nullable=False)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id"), nullable=True)
    child_answer = Column(Text)
    correct_answer = Column(Text)
    error_type = Column(String(50))
    error_context = Column(JSONB)
    explanation = Column(Text)
    image_path = Column(String(500), nullable=True)
    mastery_status = Column(String(20), default="unmastered")
    review_count = Column(Integer, default=0)
    last_reviewed_at = Column(String(50), nullable=True)

    child = relationship("Child", back_populates="error_records")
    question = relationship("Question", back_populates="error_records")
