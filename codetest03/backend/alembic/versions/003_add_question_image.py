"""add image_path to questions table."""

import sqlalchemy as sa
from alembic import op

revision = "003_add_question_image"
down_revision = "002_add_photo_upload"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("questions", sa.Column("image_path", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("questions", "image_path")
