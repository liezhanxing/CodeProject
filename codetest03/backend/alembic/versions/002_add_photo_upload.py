"""Add photo upload support to error records.

Revision ID: 002_add_photo_upload
Create Date: 2026-05-04

"""

from alembic import op
import sqlalchemy as sa

revision = "002_add_photo_upload"
down_revision = "001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("error_records", "question_id", nullable=True)
    op.add_column("error_records", sa.Column("image_path", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("error_records", "image_path")
    op.alter_column("error_records", "question_id", nullable=False)
