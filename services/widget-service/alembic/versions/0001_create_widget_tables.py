"""create widget tables

Revision ID: 0001
Revises:
Create Date: 2025-01-01 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, ARRAY

# revision identifiers, used by Alembic.
revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS widgets")

    op.create_table(
        "widget_configs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), unique=True, nullable=False, index=True),
        sa.Column("primary_color", sa.String(7), server_default="#3498db"),
        sa.Column("marker_icon", sa.String(50), nullable=True),
        sa.Column("map_center_lat", sa.Float, server_default="55.7558"),
        sa.Column("map_center_lon", sa.Float, server_default="37.6173"),
        sa.Column("map_zoom", sa.Integer, server_default="10"),
        sa.Column("enabled_filters", ARRAY(sa.String(20)), nullable=True),
        sa.Column("show_list", sa.Boolean, server_default="true"),
        sa.Column("show_search", sa.Boolean, server_default="true"),
        sa.Column("max_events", sa.Integer, server_default="100"),
        sa.Column("custom_css", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime, nullable=True),
        schema="widgets",
    )


def downgrade() -> None:
    op.drop_table("widget_configs", schema="widgets")
    op.execute("DROP SCHEMA IF EXISTS widgets CASCADE")
