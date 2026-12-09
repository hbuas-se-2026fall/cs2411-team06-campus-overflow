"""course official tags

Revision ID: qa01_course_official_tags
Revises: sec02_login_throttle

串行合并说明（2026-12-09）：
本迁移与 sec01_token_version 原本都以 t26_admin_perf_indexes 为父节点，
形成两条分支，导致 Alembic 出现多个 head，`upgrade head` 直接报错
（tests/test_patrol_workflow_migration.py、tests/test_wf04_case_default_migration.py 失败）。
现改为接在 sec02_login_throttle 之后，把两条链串成单 head：
    t26 -> sec01 -> sec02 -> qa01 -> course01
串行后操作不同表（sec01/sec02 建 token_version / login_throttles，本迁移建 course_official_tags），
互不冲突；本迁移仍保留建表前的存在性判断，已执行过的库不受影响。
"""
from alembic import op
import sqlalchemy as sa


revision = "qa01_course_official_tags"
down_revision = "sec02_login_throttle"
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
    # MySQL 外键会拒绝先删索引；删除表时会一并清理其索引和外键。
    op.drop_table("course_official_tags")
