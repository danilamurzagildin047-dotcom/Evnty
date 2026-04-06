"""Мульти-сайт: name, event_ids, убираем unique с tenant_id

Revision ID: 0003
Revises: 0002
Create Date: 2026-04-03

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY, UUID

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Добавляем name
    op.add_column(
        "visitka_pages",
        sa.Column("name", sa.String(100), nullable=False, server_default="Мой сайт"),
        schema="pages",
    )
    # Добавляем event_ids
    op.add_column(
        "visitka_pages",
        sa.Column("event_ids", ARRAY(UUID(as_uuid=True)), nullable=True),
        schema="pages",
    )
    # Убираем unique constraint с tenant_id (позволяем несколько сайтов на тенанта)
    op.drop_constraint(
        op.f("uq_visitka_pages_tenant_id"),
        "visitka_pages",
        schema="pages",
    )


def downgrade() -> None:
    op.create_unique_constraint(
        op.f("uq_visitka_pages_tenant_id"),
        "visitka_pages",
        ["tenant_id"],
        schema="pages",
    )
    op.drop_column("visitka_pages", "event_ids", schema="pages")
    op.drop_column("visitka_pages", "name", schema="pages")
