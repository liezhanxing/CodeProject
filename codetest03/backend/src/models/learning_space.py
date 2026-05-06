from sqlalchemy import Boolean, Column, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class LearningSpace(Base, IdMixin, TimestampMixin):
    __tablename__ = "learning_spaces"

    child_id = Column(UUID(as_uuid=True), ForeignKey("children.id"), unique=True, nullable=False)
    name = Column(String(200), nullable=False)
    theme = Column(JSONB)
    settings = Column(JSONB)
    active = Column(Boolean, default=True)

    child = relationship("Child", back_populates="learning_space")
