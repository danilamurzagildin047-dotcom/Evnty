"""drop is_published from events

Revision ID: 0004
Revises: 0003
Create Date: 2026-06-01

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_column("events", "is_published", schema="events")


def downgrade() -> None:
    op.add_column(
        "events",
        sa.Column("is_published", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        schema="events",
    )
