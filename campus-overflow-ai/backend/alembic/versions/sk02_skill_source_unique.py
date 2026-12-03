"""Skill 提案来源运行唯一：并发重试时由数据库保证至多一条草稿。"""

from alembic import op
import sqlalchemy as sa

revision = "sk02_skill_source_unique"
down_revision = "sk01_workflow_skills"
branch_labels = None
depends_on = None


def upgrade():
    indexes = {
        index["name"]
        for index in sa.inspect(op.get_bind()).get_indexes(
            "workflow_skill_versions"
        )
    }
    if "uq_workflow_skill_versions_source_run_id" not in indexes:
        if "ix_workflow_skill_versions_source_run_id" in indexes:
            op.drop_index(
                "ix_workflow_skill_versions_source_run_id",
                table_name="workflow_skill_versions",
            )
        op.create_index(
            "uq_workflow_skill_versions_source_run_id",
            "workflow_skill_versions",
            ["source_run_id"],
            unique=True,
        )


def downgrade():
    indexes = {
        index["name"]
        for index in sa.inspect(op.get_bind()).get_indexes(
            "workflow_skill_versions"
        )
    }
    if "uq_workflow_skill_versions_source_run_id" in indexes:
        op.drop_index(
            "uq_workflow_skill_versions_source_run_id",
            table_name="workflow_skill_versions",
        )
    if "ix_workflow_skill_versions_source_run_id" not in indexes:
        op.create_index(
            "ix_workflow_skill_versions_source_run_id",
            "workflow_skill_versions",
            ["source_run_id"],
            unique=False,
        )
