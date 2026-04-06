"""drop price_min and price_max from events

Revision ID: 0002
Revises: 0001
Create Date: 2026-03-21

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002"
down_revision: Union[str, None] = "0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.drop_column("events", "price_min", schema="events")
    op.drop_column("events", "price_max", schema="events")


def downgrade() -> None:
    op.add_column("events", sa.Column("price_min", sa.Float(), nullable=True), schema="events")
    op.add_column("events", sa.Column("price_max", sa.Float(), nullable=True), schema="events")
