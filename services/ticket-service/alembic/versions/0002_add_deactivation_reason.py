"""add deactivation_reason to tickets

Revision ID: 0002
Revises: 0001
Create Date: 2026-04-05 00:00:00.000000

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
        "tickets",
        sa.Column("deactivation_reason", sa.String(20), nullable=True),
        schema="tickets",
    )


def downgrade() -> None:
    op.drop_column("tickets", "deactivation_reason", schema="tickets")
