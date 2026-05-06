from sqlalchemy import Column, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class Child(Base, IdMixin, TimestampMixin):
    __tablename__ = "children"

    family_id = Column(UUID(as_uuid=True), ForeignKey("families.id"), nullable=False)
    name = Column(String(100), nullable=False)
    grade = Column(String(50))
    avatar_url = Column(Text)
    openclaw_agent_id = Column(Text)
    hermes_profile_id = Column(Text)
    tutor_personality = Column(JSONB)

    family = relationship("Family", back_populates="children")
    learning_space = relationship("LearningSpace", back_populates="child", uselist=False)
    error_records = relationship("ErrorRecord", back_populates="child")
    practice_sessions = relationship("PracticeSession", back_populates="child")
    chat_sessions = relationship("ChatSession", back_populates="child")
    knowledge_mastery = relationship("ChildKnowledgeMastery", back_populates="child")
