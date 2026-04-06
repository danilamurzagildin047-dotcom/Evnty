"""add slug to visitka_pages

Revision ID: 0002
Revises: 0001
Create Date: 2026-03-14

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "visitka_pages",
        sa.Column("slug", sa.String(63), nullable=True),
        schema="pages",
    )
    op.create_unique_constraint(
        op.f("uq_visitka_pages_slug"),
        "visitka_pages",
        ["slug"],
        schema="pages",
    )
    op.create_index(
        op.f("ix_visitka_pages_slug"),
        "visitka_pages",
        ["slug"],
        schema="pages",
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_visitka_pages_slug"), table_name="visitka_pages", schema="pages")
    op.drop_constraint(op.f("uq_visitka_pages_slug"), "visitka_pages", schema="pages")
    op.drop_column("visitka_pages", "slug", schema="pages")
