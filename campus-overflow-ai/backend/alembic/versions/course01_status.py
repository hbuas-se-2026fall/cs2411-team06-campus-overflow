"""course lifecycle status

Revision ID: course01_status
Revises: qa01_course_official_tags
"""
from alembic import op
import sqlalchemy as sa


revision = "course01_status"
down_revision = "qa01_course_official_tags"
branch_labels = None
depends_on = None


def upgrade() -> None:
    columns = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("courses")}
    if "status" in columns:
        return
    with op.batch_alter_table("courses") as batch:
        batch.add_column(sa.Column(
            "status",
            sa.String(length=20),
            nullable=False,
            server_default="active",
        ))


def downgrade() -> None:
    columns = {column["name"] for column in sa.inspect(op.get_bind()).get_columns("courses")}
    if "status" not in columns:
        return
    with op.batch_alter_table("courses") as batch:
        batch.drop_column("status")
