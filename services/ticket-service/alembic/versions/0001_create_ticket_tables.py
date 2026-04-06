"""create ticket tables

Revision ID: 0001
Revises:
Create Date: 2025-01-01 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSON, ENUM

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS tickets")

    op.execute("""
        DO $$ BEGIN
            CREATE TYPE tickets.orderstatus AS ENUM ('pending', 'paid', 'cancelled', 'refunded');
        EXCEPTION
            WHEN duplicate_object THEN null;
        END $$;
    """)

    order_status = ENUM(
        "pending", "paid", "cancelled", "refunded",
        name="orderstatus",
        schema="tickets",
        create_type=False,
    )

    op.create_table(
        "ticket_categories",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("event_id", UUID(as_uuid=True), nullable=False, index=True),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("price", sa.Numeric(10, 2), nullable=False),
        sa.Column("max_quantity", sa.Integer, nullable=False),
        sa.Column("sold_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("is_active", sa.Boolean, nullable=False, server_default="true"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        schema="tickets",
    )

    op.create_table(
        "orders",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("event_id", UUID(as_uuid=True), nullable=False, index=True),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False, index=True),
        sa.Column("customer_email", sa.String(255), nullable=False),
        sa.Column("customer_name", sa.String(255), nullable=False),
        sa.Column("customer_phone", sa.String(20), nullable=True),
        sa.Column("total_amount", sa.Numeric(10, 2), nullable=False),
        sa.Column(
            "status",
            order_status,
            nullable=False,
            server_default="pending",
        ),
        sa.Column("payment_id", sa.String(255), nullable=True),
        sa.Column("items_data", JSON, nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        schema="tickets",
    )

    op.create_table(
        "tickets",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("order_id", UUID(as_uuid=True), nullable=False, index=True),
        sa.Column(
            "ticket_category_id", UUID(as_uuid=True), nullable=False, index=True
        ),
        sa.Column("qr_code_url", sa.Text, nullable=True),
        sa.Column("qr_data", sa.String(100), nullable=False, unique=True),
        sa.Column("is_used", sa.Boolean, nullable=False, server_default="false"),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        schema="tickets",
    )


def downgrade() -> None:
    op.drop_table("tickets", schema="tickets")
    op.drop_table("orders", schema="tickets")
    op.drop_table("ticket_categories", schema="tickets")
    sa.Enum(
        name="orderstatus", schema="tickets"
    ).drop(op.get_bind(), checkfirst=True)
