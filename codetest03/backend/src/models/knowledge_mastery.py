from sqlalchemy import Column, DateTime, ForeignKey, Numeric, String, UUID
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from src.models.base import Base, IdMixin, TimestampMixin


class ChildKnowledgeMastery(Base, IdMixin, TimestampMixin):
    __tablename__ = "child_knowledge_mastery"

    child_id = Column(UUID(as_uuid=True), ForeignKey("children.id"), nullable=False)
    knowledge_point_id = Column(UUID(as_uuid=True), ForeignKey("knowledge_points.id"), nullable=False)
    mastery_score = Column(Numeric(3, 2), default=0)
    p_known = Column(Numeric(3, 2), default=0)
    p_slip = Column(Numeric(3, 2), default=0.1)
    p_guess = Column(Numeric(3, 2), default=0.1)
    last_updated = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    child = relationship("Child", back_populates="knowledge_mastery")
    knowledge_point = relationship("KnowledgePoint")
