"""multi widget support: name, event_ids, drop unique tenant_id

Revision ID: 0006
Revises: 0005
Create Date: 2026-03-20 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, ARRAY

revision: str = "0006"
down_revision: Union[str, None] = "0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Drop unique constraint on tenant_id to allow multiple widgets per tenant.
    # Name may vary depending on how it was created — use IF EXISTS via raw SQL.
    op.execute("""
        DO $$
        BEGIN
            -- drop unique constraint (created by SQLAlchemy create_table unique=True)
            IF EXISTS (
                SELECT 1 FROM pg_constraint
                WHERE conname = 'widget_configs_tenant_id_key'
                  AND conrelid = 'widgets.widget_configs'::regclass
            ) THEN
                ALTER TABLE widgets.widget_configs DROP CONSTRAINT widget_configs_tenant_id_key;
            END IF;

            -- drop index if exists (created when index=True was set separately)
            -- check both possible names (with and without schema prefix)
            IF EXISTS (
                SELECT 1 FROM pg_indexes
                WHERE schemaname = 'widgets'
                  AND tablename  = 'widget_configs'
                  AND indexname  = 'ix_widget_configs_tenant_id'
            ) THEN
                DROP INDEX widgets.ix_widget_configs_tenant_id;
            END IF;

            IF EXISTS (
                SELECT 1 FROM pg_indexes
                WHERE schemaname = 'widgets'
                  AND tablename  = 'widget_configs'
                  AND indexname  = 'ix_widgets_widget_configs_tenant_id'
            ) THEN
                DROP INDEX widgets.ix_widgets_widget_configs_tenant_id;
            END IF;
        END
        $$;
    """)

    # Recreate as a plain (non-unique) index so queries by tenant_id stay fast
    op.create_index(
        "ix_widget_configs_tenant_id",
        "widget_configs",
        ["tenant_id"],
        unique=False,
        schema="widgets",
    )

    # Add name column
    op.add_column(
        "widget_configs",
        sa.Column("name", sa.String(100), server_default="Мой виджет", nullable=False),
        schema="widgets",
    )

    # Add event_ids column (array of UUIDs)
    op.add_column(
        "widget_configs",
        sa.Column("event_ids", ARRAY(UUID(as_uuid=True)), nullable=True),
        schema="widgets",
    )


def downgrade() -> None:
    op.drop_column("widget_configs", "event_ids", schema="widgets")
    op.drop_column("widget_configs", "name", schema="widgets")

    op.drop_index(
        "ix_widget_configs_tenant_id",
        table_name="widget_configs",
        schema="widgets",
    )
    op.execute("""
        ALTER TABLE widgets.widget_configs
            ADD CONSTRAINT widget_configs_tenant_id_key UNIQUE (tenant_id);
    """)
