"""Create the service foundation metadata; no vocabulary/user tables yet."""
from alembic import op
import sqlalchemy as sa

revision = '0001_foundation'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    table = op.create_table('service_metadata',
                            sa.Column('key', sa.String(80), primary_key=True),
                            sa.Column('value', sa.String(200), nullable=False))
    op.bulk_insert(table, [{'key': 'foundation', 'value': 'v1'}])


def downgrade():
    op.drop_table('service_metadata')
