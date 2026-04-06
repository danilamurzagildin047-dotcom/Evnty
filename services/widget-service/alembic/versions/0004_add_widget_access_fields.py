"""add widget access fields

Revision ID: 0004
Revises: 0003
Create Date: 2026-03-12 01:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0004"
down_revision: Union[str, None] = "0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "widget_configs",
        sa.Column("allowed_domains", postgresql.ARRAY(sa.String(length=255)), server_default=sa.text("'{}'"), nullable=False),
        schema="widgets",
    )
    op.add_column(
        "widget_configs",
        sa.Column("embed_api_key", sa.String(length=255), nullable=True),
        schema="widgets",
    )
    op.add_column(
        "widget_configs",
        sa.Column("embed_api_key_id", postgresql.UUID(as_uuid=True), nullable=True),
        schema="widgets",
    )


def downgrade() -> None:
    op.drop_column("widget_configs", "embed_api_key_id", schema="widgets")
    op.drop_column("widget_configs", "embed_api_key", schema="widgets")
    op.drop_column("widget_configs", "allowed_domains", schema="widgets")
