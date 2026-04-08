"""
models/invoice.py
-----------------
Invoice and InvoiceItem are the heart of the application.

Design decisions:
  - Invoice stores computed totals (subtotal, tax_amount, total) as DB columns.
    Why? It's tempting to always compute them on-the-fly, but storing them means:
      1. Filtering by total in a query is instant (no scan + compute)
      2. Historical totals are preserved even if tax rates change later
      3. PDF generation doesn't need to recompute anything
  - InvoiceItem.amount = quantity × unit_price (also stored, same reasons)
  - Status uses a Python Enum so typos are caught at the model layer,
    not just at the API layer.
  - invoice_number is a human-readable ID shown on the document (e.g. INV-2024-001).
    It's separate from the database `id` (integer primary key).
"""

import enum
from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, Numeric, Enum
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class InvoiceStatus(str, enum.Enum):
    """
    Invoice lifecycle states.
    Using `str` as the mixin means FastAPI serialises these as plain strings,
    not as {"value": "draft"} objects.
    """
    DRAFT   = "draft"    # Created but not sent to client yet
    SENT    = "sent"     # Emailed / shared with client
    PAID    = "paid"     # Payment received
    OVERDUE = "overdue"  # Past due date and not paid


class Invoice(Base):
    __tablename__ = "invoices"

    id               = Column(Integer, primary_key=True, index=True)
    owner_id         = Column(Integer, ForeignKey("users.id"), nullable=False)
    client_id        = Column(Integer, ForeignKey("clients.id"), nullable=False)

    # Human-readable invoice number (e.g. "INV-2024-001")
    invoice_number   = Column(String(50), unique=True, nullable=False, index=True)

    # Status — enforced at DB level via Enum column
    status           = Column(Enum(InvoiceStatus), default=InvoiceStatus.DRAFT, nullable=False)

    # Dates
    issue_date       = Column(DateTime(timezone=True), nullable=False)
    due_date         = Column(DateTime(timezone=True), nullable=False)

    # ── Financial fields ──────────────────────────────────────
    # All monetary values use Numeric(12, 2) — this avoids floating-point
    # rounding errors that are unacceptable in financial calculations.
    # e.g. 0.1 + 0.2 = 0.30000000000000004 in float, but exact in Decimal.

    tax_rate         = Column(Numeric(5, 2), default=0)     # e.g. 20.00 (%)
    subtotal         = Column(Numeric(12, 2), default=0)    # Sum of item amounts
    tax_amount       = Column(Numeric(12, 2), default=0)    # Computed: subtotal × tax_rate / 100
    discount_amount  = Column(Numeric(12, 2), default=0)    # Flat discount (if any)
    total            = Column(Numeric(12, 2), default=0)    # subtotal + tax_amount - discount

    # Optional free-text fields shown on the invoice document
    notes            = Column(Text)           # e.g. "Thank you for your business"
    payment_terms    = Column(Text)           # e.g. "Net 30", "Due on receipt"
    currency         = Column(String(10), default="USD")

    created_at       = Column(DateTime(timezone=True), server_default=func.now())
    updated_at       = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # ── Relationships ─────────────────────────────────────────
    owner            = relationship("User", back_populates="invoices")
    client           = relationship("Client", back_populates="invoices")

    # cascade="all, delete-orphan" means: when an invoice is deleted,
    # all its line items are automatically deleted too (no orphaned rows).
    items            = relationship(
        "InvoiceItem",
        back_populates="invoice",
        cascade="all, delete-orphan",
        order_by="InvoiceItem.id",
    )

    def __repr__(self):
        return f"<Invoice id={self.id} number={self.invoice_number} status={self.status}>"


class InvoiceItem(Base):
    """A single line item on an invoice (e.g. '5 hours of consulting @ $150/hr')."""

    __tablename__ = "invoice_items"

    id             = Column(Integer, primary_key=True, index=True)
    invoice_id     = Column(Integer, ForeignKey("invoices.id"), nullable=False)

    description    = Column(Text, nullable=False)          # e.g. "Web design services"
    quantity       = Column(Numeric(10, 2), nullable=False) # e.g. 5.0 hours
    unit_price     = Column(Numeric(12, 2), nullable=False) # e.g. 150.00
    amount         = Column(Numeric(12, 2), nullable=False) # Stored = quantity × unit_price

    # ── Relationships ─────────────────────────────────────────
    invoice        = relationship("Invoice", back_populates="items")

    def __repr__(self):
        return f"<InvoiceItem id={self.id} desc={self.description!r} amount={self.amount}>"