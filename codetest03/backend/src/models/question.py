from sqlalchemy import ARRAY, CheckConstraint, Column, ForeignKey, Integer, String, Text, UUID
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class Question(Base, IdMixin, TimestampMixin):
    __tablename__ = "questions"

    subject_id = Column(UUID(as_uuid=True), ForeignKey("subjects.id"), nullable=False)
    grade_level = Column(String(50))
    content = Column(Text, nullable=False)
    answer = Column(Text)
    explanation = Column(Text)
    difficulty = Column(Integer, default=1)
    knowledge_points = Column(ARRAY(UUID(as_uuid=True)), default=list)
    question_type = Column(String(50))
    source = Column(String(100), default="manual")
    created_by = Column(UUID(as_uuid=True), nullable=True)
    image_path = Column(String(500), nullable=True)

    __table_args__ = (
        CheckConstraint("difficulty >= 1 AND difficulty <= 5", name="check_difficulty_range"),
    )

    subject = relationship("Subject", back_populates="questions")
    error_records = relationship("ErrorRecord", back_populates="question")
