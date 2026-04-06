"""add venue_name to events

Revision ID: 0003
Revises: 0002
Create Date: 2026-01-01

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("events", sa.Column("venue_name", sa.String(200), nullable=True), schema="events")


def downgrade() -> None:
    op.drop_column("events", "venue_name", schema="events")
