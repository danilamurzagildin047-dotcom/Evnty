"""add yookassa fields to users

Revision ID: 0002
Revises: 0001
Create Date: 2026-04-05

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
        "users",
        sa.Column("yookassa_shop_id", sa.String(100), nullable=True),
        schema="auth",
    )
    op.add_column(
        "users",
        sa.Column("yookassa_secret_key", sa.String(255), nullable=True),
        schema="auth",
    )


def downgrade() -> None:
    op.drop_column("users", "yookassa_secret_key", schema="auth")
    op.drop_column("users", "yookassa_shop_id", schema="auth")
