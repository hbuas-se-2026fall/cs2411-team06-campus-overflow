"""course materials + chunks (KB import pipeline)

Revision ID: kb01_course_materials
Revises: course01_status
"""
import sqlalchemy as sa
from alembic import op

revision = "kb01_course_materials"
down_revision = "course01_status"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "course_materials" not in tables:
        op.create_table(
            "course_materials",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column("course_id", sa.Integer(), sa.ForeignKey("courses.id"), nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("filename", sa.String(length=255), nullable=False),
            sa.Column("mime", sa.String(length=120), nullable=False, server_default=""),
            sa.Column("suffix", sa.String(length=16), nullable=False, server_default=""),
            sa.Column("size_bytes", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("checksum", sa.String(length=64), nullable=False),
            sa.Column("char_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("chunk_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("tag_id", sa.Integer(), nullable=True),
            sa.Column("catalog_prefix", sa.String(length=64), nullable=False, server_default=""),
            sa.Column(
                "status", sa.String(length=20), nullable=False, server_default="ready"
            ),
            sa.Column("error_message", sa.String(length=300), nullable=True),
            sa.Column("uploaded_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
            sa.Column(
                "created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()
            ),
            sa.Column(
                "updated_at", sa.DateTime(), nullable=False,
                server_default=sa.func.now(), server_onupdate=sa.func.now(),
            ),
            sa.UniqueConstraint("course_id", "checksum", name="uq_course_material_checksum"),
        )
        op.create_index("ix_course_materials_course_id", "course_materials", ["course_id"])
        op.create_index("ix_course_materials_checksum", "course_materials", ["checksum"])
        op.create_index("ix_course_materials_uploaded_by", "course_materials", ["uploaded_by"])
        op.create_index(
            "ix_course_materials_course_created", "course_materials", ["course_id", "created_at"]
        )

    if "course_chunks" not in tables:
        op.create_table(
            "course_chunks",
            sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column(
                "material_id", sa.Integer(),
                sa.ForeignKey("course_materials.id", ondelete="CASCADE"), nullable=False,
            ),
            sa.Column("course_id", sa.Integer(), nullable=False),
            sa.Column("seq", sa.Integer(), nullable=False),
            sa.Column("heading_path", sa.String(length=500), nullable=False, server_default=""),
            sa.Column("content", sa.Text(), nullable=False),
            sa.Column("char_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("bookmark", sa.String(length=64), nullable=False),
            sa.Column(
                "created_at", sa.DateTime(), nullable=False, server_default=sa.func.now()
            ),
            sa.UniqueConstraint("material_id", "seq", name="uq_course_chunk_seq"),
        )
        op.create_index("ix_course_chunks_material_id", "course_chunks", ["material_id"])
        op.create_index("ix_course_chunks_course_id", "course_chunks", ["course_id"])
        op.create_index(
            "ix_course_chunks_course_material", "course_chunks", ["course_id", "material_id"]
        )


def downgrade() -> None:
    bind = op.get_bind()
    tables = set(sa.inspect(bind).get_table_names())
    if "course_chunks" in tables:
        op.drop_table("course_chunks")
    if "course_materials" in tables:
        op.drop_table("course_materials")
