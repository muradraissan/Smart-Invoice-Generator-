# Import all models here so Alembic can discover them for migrations.
# Also so `from app.models import User` works cleanly everywhere.

from app.models.user import User
from app.models.company import Company
from app.models.client import Client
from app.models.invoice import Invoice, InvoiceItem, InvoiceStatus

__all__ = ["User", "Company", "Client", "Invoice", "InvoiceItem", "InvoiceStatus"]