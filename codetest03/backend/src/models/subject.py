from sqlalchemy import Column, ForeignKey, String, Text
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class Subject(Base, IdMixin, TimestampMixin):
    __tablename__ = "subjects"

    name = Column(String(100), nullable=False, unique=True)
    icon = Column(String(50))
    grade_range = Column(String(50))
    description = Column(Text)

    knowledge_points = relationship("KnowledgePoint", back_populates="subject")
    questions = relationship("Question", back_populates="subject")
