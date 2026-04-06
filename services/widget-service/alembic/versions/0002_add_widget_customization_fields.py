"""add widget customization fields

Revision ID: 0002
Revises: 0001
Create Date: 2026-03-10 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "widget_configs",
        sa.Column("show_map", sa.Boolean, server_default="true", nullable=False),
        schema="widgets",
    )
    op.add_column(
        "widget_configs",
        sa.Column("theme", sa.String(10), server_default="light", nullable=False),
        schema="widgets",
    )
    op.add_column(
        "widget_configs",
        sa.Column("border_radius", sa.Integer, server_default="8", nullable=False),
        schema="widgets",
    )
    op.add_column(
        "widget_configs",
        sa.Column("event_card_style", sa.String(10), server_default="compact", nullable=False),
        schema="widgets",
    )
    op.add_column(
        "widget_configs",
        sa.Column("header_text", sa.String(100), nullable=True),
        schema="widgets",
    )


def downgrade() -> None:
    op.drop_column("widget_configs", "header_text", schema="widgets")
    op.drop_column("widget_configs", "event_card_style", schema="widgets")
    op.drop_column("widget_configs", "border_radius", schema="widgets")
    op.drop_column("widget_configs", "theme", schema="widgets")
    op.drop_column("widget_configs", "show_map", schema="widgets")
