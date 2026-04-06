"""add extended customization fields

Revision ID: 0003
Revises: 0002
Create Date: 2026-03-12 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003"
down_revision: Union[str, None] = "0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("widget_configs", sa.Column("secondary_color", sa.String(7), server_default="#f0f4f8", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("marker_color", sa.String(7), nullable=True), schema="widgets")
    op.add_column("widget_configs", sa.Column("font_family", sa.String(30), server_default="system", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("map_height", sa.Integer, server_default="400", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("map_type", sa.String(15), server_default="vector", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("cluster_grid_size", sa.Integer, server_default="64", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("layout", sa.String(20), server_default="vertical", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("card_border_radius", sa.Integer, server_default="8", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("card_shadow", sa.String(10), server_default="soft", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("show_price", sa.Boolean, server_default="true", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("show_date", sa.Boolean, server_default="true", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("show_image", sa.Boolean, server_default="false", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("date_format", sa.String(10), server_default="short", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("event_link_target", sa.String(10), server_default="_blank", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("events_per_page", sa.Integer, server_default="20", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("default_sort", sa.String(20), server_default="date_asc", nullable=False), schema="widgets")
    op.add_column("widget_configs", sa.Column("search_placeholder", sa.String(100), nullable=True), schema="widgets")
    op.add_column("widget_configs", sa.Column("show_more_url", sa.String(255), nullable=True), schema="widgets")


def downgrade() -> None:
    for col in [
        "secondary_color", "marker_color", "font_family", "map_height", "map_type",
        "cluster_grid_size", "layout", "card_border_radius", "card_shadow",
        "show_price", "show_date", "show_image", "date_format", "event_link_target",
        "events_per_page", "default_sort", "search_placeholder", "show_more_url",
    ]:
        op.drop_column("widget_configs", col, schema="widgets")
