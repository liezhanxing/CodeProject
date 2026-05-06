from sqlalchemy import Column, ForeignKey, String, Text, UUID
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class KnowledgePoint(Base, IdMixin, TimestampMixin):
    __tablename__ = "knowledge_points"

    subject_id = Column(UUID(as_uuid=True), ForeignKey("subjects.id"), nullable=False)
    parent_id = Column(UUID(as_uuid=True), ForeignKey("knowledge_points.id"), nullable=True)
    name = Column(String(200), nullable=False)
    description = Column(Text)
    grade_level = Column(String(50))
    embedding_id = Column(UUID(as_uuid=True), nullable=True)

    subject = relationship("Subject", back_populates="knowledge_points")
    parent = relationship("KnowledgePoint", remote_side=lambda: __class__.id, backref="children")
