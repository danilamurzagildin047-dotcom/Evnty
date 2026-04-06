"""add_refunded_amount_to_orders

Revision ID: 0d6535e36409
Revises: 0002
Create Date: 2026-04-05 20:12:40.706008

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '0d6535e36409'
down_revision: Union[str, None] = '0002'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        'orders',
        sa.Column('refunded_amount', sa.Numeric(10, 2), nullable=False, server_default='0'),
        schema='tickets',
    )


def downgrade() -> None:
    op.drop_column('orders', 'refunded_amount', schema='tickets')
