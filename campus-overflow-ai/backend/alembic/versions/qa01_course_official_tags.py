"""course official tags

Revision ID: qa01_course_official_tags
Revises: t26_admin_perf_indexes
"""
from alembic import op
import sqlalchemy as sa


revision = "qa01_course_official_tags"
down_revision = "t26_admin_perf_indexes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    if sa.inspect(op.get_bind()).has_table("course_official_tags"):
        return
    op.create_table(
        "course_official_tags",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("course_id", sa.Integer(), nullable=False),
        sa.Column("tag_id", sa.Integer(), nullable=False),
        sa.Column("created_by", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False,
        ),
        sa.ForeignKeyConstraint(["course_id"], ["courses.id"]),
        sa.ForeignKeyConstraint(["tag_id"], ["tags.id"]),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("course_id", "tag_id", name="uq_course_official_tag"),
    )
    op.create_index(
        "ix_course_official_tags_course_id",
        "course_official_tags",
        ["course_id"],
    )
    op.create_index(
        "ix_course_official_tags_tag_id",
        "course_official_tags",
        ["tag_id"],
    )


def downgrade() -> None:
    if not sa.inspect(op.get_bind()).has_table("course_official_tags"):
        return
    op.drop_index(
        "ix_course_official_tags_tag_id", table_name="course_official_tags",
    )
    op.drop_index(
        "ix_course_official_tags_course_id", table_name="course_official_tags",
    )
    op.drop_table("course_official_tags")
