from sqlalchemy import Column, DateTime, ForeignKey, String, Text, UUID
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from src.models.base import Base, IdMixin, TimestampMixin


class ChatSession(Base, IdMixin, TimestampMixin):
    __tablename__ = "chat_sessions"

    child_id = Column(UUID(as_uuid=True), ForeignKey("children.id"), nullable=False)
    agent_type = Column(String(20))
    subject_id = Column(UUID(as_uuid=True), ForeignKey("subjects.id"), nullable=True)
    title = Column(String(300))
    started_at = Column(DateTime(timezone=True), server_default=func.now())
    ended_at = Column(DateTime(timezone=True), nullable=True)

    child = relationship("Child", back_populates="chat_sessions")
    subject = relationship("Subject")
    messages = relationship("ChatMessage", back_populates="session", order_by="ChatMessage.created_at")


class ChatMessage(Base, IdMixin, TimestampMixin):
    __tablename__ = "chat_messages"

    session_id = Column(UUID(as_uuid=True), ForeignKey("chat_sessions.id"), nullable=False)
    role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    extra_data = Column("metadata", JSONB)

    session = relationship("ChatSession", back_populates="messages")
