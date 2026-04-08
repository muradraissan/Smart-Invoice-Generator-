"""
schemas/invoice.py  — Invoice and InvoiceItem request/response shapes

The invoice creation flow:
  1. Frontend sends InvoiceCreate (with a list of InvoiceItemCreate)
  2. Backend computes subtotal, tax_amount, total and stores them
  3. Backend returns InvoiceResponse (with computed totals + nested items)

Why accept line items inside the invoice create payload?
  Creating an invoice always involves line items — splitting them into
  two separate API calls (POST /invoices, then POST /invoices/{id}/items)
  would be awkward. Accepting them nested is more natural and atomic.
"""

from pydantic import BaseModel, field_validator
from typing import Optional, List
from datetime import datetime
from decimal import Decimal

from app.models.invoice import InvoiceStatus


# ── Line items ────────────────────────────────────────────────────────────────

class InvoiceItemCreate(BaseModel):
    description:  str
    quantity:     Decimal
    unit_price:   Decimal

    @field_validator("quantity", "unit_price")
    @classmethod
    def must_be_positive(cls, v: Decimal) -> Decimal:
        if v <= 0:
            raise ValueError("Quantity and unit price must be positive")
        return v


class InvoiceItemResponse(BaseModel):
    id:           int
    description:  str
    quantity:     Decimal
    unit_price:   Decimal
    amount:       Decimal

    model_config = {"from_attributes": True}


# ── Invoice ───────────────────────────────────────────────────────────────────

class InvoiceCreate(BaseModel):
    client_id:       int
    issue_date:      datetime
    due_date:        datetime
    tax_rate:        Decimal = Decimal("0")
    discount_amount: Decimal = Decimal("0")
    notes:           Optional[str] = None
    payment_terms:   Optional[str] = None
    currency:        str = "USD"
    items:           List[InvoiceItemCreate]   # At least one item required

    @field_validator("items")
    @classmethod
    def at_least_one_item(cls, v):
        if not v:
            raise ValueError("Invoice must have at least one line item")
        return v

    @field_validator("due_date")
    @classmethod
    def due_after_issue(cls, v, info):
        # FastAPI calls validators in field order, so issue_date may exist in info.data
        issue = info.data.get("issue_date")
        if issue and v < issue:
            raise ValueError("Due date must be on or after issue date")
        return v


class InvoiceUpdate(BaseModel):
    """Partial update — only fields provided will change."""
    client_id:       Optional[int] = None
    issue_date:      Optional[datetime] = None
    due_date:        Optional[datetime] = None
    tax_rate:        Optional[Decimal] = None
    discount_amount: Optional[Decimal] = None
    notes:           Optional[str] = None
    payment_terms:   Optional[str] = None
    currency:        Optional[str] = None
    status:          Optional[InvoiceStatus] = None
    items:           Optional[List[InvoiceItemCreate]] = None


class InvoiceStatusUpdate(BaseModel):
    """Lightweight body for just updating invoice status."""
    status: InvoiceStatus


class InvoiceResponse(BaseModel):
    id:              int
    owner_id:        int
    client_id:       int
    invoice_number:  str
    status:          InvoiceStatus
    issue_date:      datetime
    due_date:        datetime
    tax_rate:        Decimal
    subtotal:        Decimal
    tax_amount:      Decimal
    discount_amount: Decimal
    total:           Decimal
    notes:           Optional[str]
    payment_terms:   Optional[str]
    currency:        str
    items:           List[InvoiceItemResponse]
    created_at:      datetime
    updated_at:      datetime

    model_config = {"from_attributes": True}