"""create page tables

Revision ID: 0001
Revises:
Create Date: 2026-03-10

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS pages")

    op.create_table(
        "visitka_pages",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("tenant_id", sa.Uuid(), nullable=False),
        sa.Column("meta_title", sa.String(60), nullable=True),
        sa.Column("meta_description", sa.String(160), nullable=True),
        sa.Column("theme", sa.String(20), nullable=False, server_default="default"),
        sa.Column("primary_color", sa.String(7), nullable=False, server_default="#3498db"),
        sa.Column("font_family", sa.String(100), nullable=False, server_default="Inter"),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("custom_css", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_visitka_pages")),
        sa.UniqueConstraint("tenant_id", name=op.f("uq_visitka_pages_tenant_id")),
        schema="pages",
    )
    op.create_index(
        op.f("ix_visitka_pages_tenant_id"),
        "visitka_pages",
        ["tenant_id"],
        schema="pages",
    )

    op.create_table(
        "sections",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("page_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("order", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("data", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.ForeignKeyConstraint(
            ["page_id"],
            ["pages.visitka_pages.id"],
            name=op.f("fk_sections_page_id_visitka_pages"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sections")),
        schema="pages",
    )
    op.create_index(
        op.f("ix_sections_page_id"),
        "sections",
        ["page_id"],
        schema="pages",
    )


def downgrade() -> None:
    op.drop_table("sections", schema="pages")
    op.drop_table("visitka_pages", schema="pages")
    op.execute("DROP SCHEMA IF EXISTS pages CASCADE")
