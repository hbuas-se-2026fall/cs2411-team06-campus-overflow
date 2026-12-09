"""Reconcile security tables for databases already stamped at course01_status.

PR 17 inserted sec01/sec02 below qa01_course_official_tags in the revision
graph. Fresh databases run them normally, but databases that had already
reached course01_status on the old graph never see those revisions. This
idempotent tail revision closes that upgrade gap.
"""

from alembic import op
import sqlalchemy as sa

revision = "sec03_reconcile_legacy_course_head"
down_revision = "course01_status"
branch_labels = None
depends_on = None


def _has_column(table: str, column: str) -> bool:
    inspector = sa.inspect(op.get_bind())
    return inspector.has_table(table) and any(
        item["name"] == column for item in inspector.get_columns(table)
    )


def upgrade():
    if not _has_column("users", "token_version"):
        op.add_column(
            "users",
            sa.Column("token_version", sa.Integer(), nullable=False, server_default="0"),
        )

    if sa.inspect(op.get_bind()).has_table("login_throttles"):
        return
    op.create_table(
        "login_throttles",
        sa.Column("key_hash", sa.String(64), primary_key=True),
        sa.Column("scope", sa.String(16), nullable=False),
        sa.Column("failures", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("window_started_at", sa.DateTime(), nullable=False),
        sa.Column("locked_until", sa.DateTime(), nullable=True),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.now()),
    )
    op.create_index(
        "ix_login_throttles_locked_until", "login_throttles", ["locked_until"],
    )


def downgrade():
    # Structures remain owned by sec01/sec02 on fresh databases. A no-op keeps
    # downgrade safe for both the normal chain and legacy-stamped databases.
    pass
