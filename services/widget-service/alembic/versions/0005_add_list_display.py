"""add list_display field

Revision ID: 0005
Revises: 0004
Create Date: 2026-03-19 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005"
down_revision: Union[str, None] = "0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "widget_configs",
        sa.Column("list_display", sa.String(length=10), server_default="scroll", nullable=False),
        schema="widgets",
    )


def downgrade() -> None:
    op.drop_column("widget_configs", "list_display", schema="widgets")
