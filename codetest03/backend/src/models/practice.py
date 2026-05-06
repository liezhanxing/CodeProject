from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UUID, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class PracticeSession(Base, IdMixin, TimestampMixin):
    __tablename__ = "practice_sessions"

    child_id = Column(UUID(as_uuid=True), ForeignKey("children.id"), nullable=False)
    subject_id = Column(UUID(as_uuid=True), ForeignKey("subjects.id"), nullable=False)
    session_type = Column(String(50))
    start_time = Column(DateTime(timezone=True), server_default=func.now())
    end_time = Column(DateTime(timezone=True), nullable=True)
    questions = Column(JSONB)
    score = Column(String(10), nullable=True)
    time_spent_seconds = Column(Integer, nullable=True)

    child = relationship("Child", back_populates="practice_sessions")
    subject = relationship("Subject")
    answers = relationship("PracticeAnswer", back_populates="session")


class PracticeAnswer(Base, IdMixin, TimestampMixin):
    __tablename__ = "practice_answers"

    session_id = Column(UUID(as_uuid=True), ForeignKey("practice_sessions.id"), nullable=False)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id"), nullable=False)
    child_answer = Column(Text)
    is_correct = Column(Boolean, nullable=True)
    time_spent_seconds = Column(Integer, nullable=True)
    hint_used = Column(Boolean, default=False)
    attempt_number = Column(Integer, default=1)

    session = relationship("PracticeSession", back_populates="answers")
    question = relationship("Question")
