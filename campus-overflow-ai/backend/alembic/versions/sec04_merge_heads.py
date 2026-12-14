"""Merge the AI answer head and the security reconciliation head.

ai01_ai_answer continues from kb01_course_materials, while sec03_legacy_head
is the idempotent tail for legacy course01 databases. Both must join into a
single head so ``alembic upgrade head`` works for fresh and legacy databases.

Revision ID: sec04_merge_heads
Revises: ai01_ai_answer, sec03_legacy_head
"""

revision = "sec04_merge_heads"
down_revision = ("ai01_ai_answer", "sec03_legacy_head")
branch_labels = None
depends_on = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
