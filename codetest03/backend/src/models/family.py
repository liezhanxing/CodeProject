import uuid

from sqlalchemy import Column, DateTime, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from src.models.base import Base, IdMixin, TimestampMixin


class Family(Base, IdMixin, TimestampMixin):
    __tablename__ = "families"

    name = Column(String(100), nullable=False)

    children = relationship("Child", back_populates="family")
