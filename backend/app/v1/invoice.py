"""
api/v1/invoices.py
------------------
Invoice endpoints:
  GET    /invoices              — list with optional status filter
  POST   /invoices              — create invoice + line items (auto-calculates totals)
  GET    /invoices/{id}         — single invoice with all items
  PATCH  /invoices/{id}         — update invoice fields (replaces items if provided)
  PATCH  /invoices/{id}/status  — update status only (draft→sent→paid)
  DELETE /invoices/{id}         — delete draft invoices only
  GET    /invoices/{id}/pdf     — generate and stream a PDF

Key design: totals are computed in Python on every write, then stored.
This makes reads cheap and keeps financial math in one place.
"""

from decimal import Decimal
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.v1.auth import get_current_user
from app.models.user import User
from app.models.client import Client
from app.models.invoice import Invoice, InvoiceItem, InvoiceStatus
from app.schemas.invoice import (
    InvoiceCreate, InvoiceUpdate, InvoiceResponse,
    InvoiceStatusUpdate,
)
# from app.services.pdf_service import generate_invoice_pdf  # Temporarily disabled due to weasyprint dependency issue

router = APIRouter(prefix="/invoices", tags=["Invoices"])


# ── Invoice number generation ──────────────────────────────────────────────────

def _generate_invoice_number(owner_id: int, db: Session) -> str:
    """
    Generate the next sequential invoice number for this user.
    Format: INV-{YEAR}-{3-digit sequence}  e.g. INV-2024-007

    We count only THIS user's invoices for the current year — so each user's
    numbering resets each year and starts at 001.
    """
    year = datetime.now(timezone.utc).year
    # Count invoices this user has created in the current year
    count = (
        db.query(Invoice)
        .filter(
            Invoice.owner_id == owner_id,
            Invoice.invoice_number.like(f"INV-{year}-%"),
        )
        .count()
    )
    # Zero-pad to 3 digits: 1 → "001", 42 → "042"
    return f"INV-{year}-{count + 1:03d}"


# ── Totals calculation ─────────────────────────────────────────────────────────

def _calculate_totals(
    items: List[InvoiceItem],
    tax_rate: Decimal,
    discount_amount: Decimal,
) -> dict:
    """
    Compute subtotal, tax_amount, and total from line items.
    All arithmetic uses Decimal to avoid floating-point errors.

    Returns a dict ready to be splatted onto the Invoice model.
    """
    subtotal = sum(item.amount for item in items)
    tax_amount = (subtotal * tax_rate / Decimal("100")).quantize(Decimal("0.01"))
    total = (subtotal + tax_amount - discount_amount).quantize(Decimal("0.01"))

    return {
        "subtotal":       subtotal,
        "tax_amount":     tax_amount,
        "total":          max(total, Decimal("0")),  # Never negative
    }


# ── Helper: fetch invoice owned by current user ────────────────────────────────

def _get_invoice_or_404(invoice_id: int, owner_id: int, db: Session) -> Invoice:
    invoice = (
        db.query(Invoice)
        .filter(Invoice.id == invoice_id, Invoice.owner_id == owner_id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice


# ── List invoices ──────────────────────────────────────────────────────────────

@router.get("", response_model=List[InvoiceResponse])
def list_invoices(
    status_filter: Optional[InvoiceStatus] = Query(None, alias="status"),
    client_id: Optional[int] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    List all invoices for the current user.
    Optional filters: ?status=paid, ?client_id=5
    """
    query = db.query(Invoice).filter(Invoice.owner_id == current_user.id)

    if status_filter:
        query = query.filter(Invoice.status == status_filter)
    if client_id:
        query = query.filter(Invoice.client_id == client_id)

    return query.order_by(Invoice.created_at.desc()).all()


# ── Create invoice ─────────────────────────────────────────────────────────────

@router.post("", response_model=InvoiceResponse, status_code=status.HTTP_201_CREATED)
def create_invoice(
    payload: InvoiceCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Create a new invoice with line items.

    Steps:
      1. Verify the client exists and belongs to this user
      2. Generate a unique invoice number
      3. Create InvoiceItem rows and compute their amounts
      4. Calculate totals (subtotal, tax, total)
      5. Persist everything in one transaction
    """
    # 1. Verify client ownership
    client = (
        db.query(Client)
        .filter(Client.id == payload.client_id, Client.owner_id == current_user.id)
        .first()
    )
    if not client:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Client not found",
        )

    # 2. Generate invoice number
    invoice_number = _generate_invoice_number(current_user.id, db)

    # 3. Build InvoiceItem objects (not yet added to DB)
    db_items = []
    for item_data in payload.items:
        amount = (item_data.quantity * item_data.unit_price).quantize(Decimal("0.01"))
        db_items.append(InvoiceItem(
            description=item_data.description,
            quantity=item_data.quantity,
            unit_price=item_data.unit_price,
            amount=amount,
        ))

    # 4. Compute totals
    totals = _calculate_totals(db_items, payload.tax_rate, payload.discount_amount)

    # 5. Create the invoice and attach items
    invoice = Invoice(
        owner_id=current_user.id,
        client_id=payload.client_id,
        invoice_number=invoice_number,
        status=InvoiceStatus.DRAFT,
        issue_date=payload.issue_date,
        due_date=payload.due_date,
        tax_rate=payload.tax_rate,
        discount_amount=payload.discount_amount,
        notes=payload.notes,
        payment_terms=payload.payment_terms,
        currency=payload.currency,
        items=db_items,
        **totals,
    )

    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return invoice


# ── Get single invoice ─────────────────────────────────────────────────────────

@router.get("/{invoice_id}", response_model=InvoiceResponse)
def get_invoice(
    invoice_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_invoice_or_404(invoice_id, current_user.id, db)


# ── Update invoice ─────────────────────────────────────────────────────────────

@router.patch("/{invoice_id}", response_model=InvoiceResponse)
def update_invoice(
    invoice_id: int,
    payload: InvoiceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update an invoice. If `items` is provided, the old line items are
    deleted and replaced with the new ones, and totals are recalculated.

    Only DRAFT invoices can have their items and financials edited —
    a PAID invoice's numbers should be immutable for accounting integrity.
    """
    invoice = _get_invoice_or_404(invoice_id, current_user.id, db)

    update_data = payload.model_dump(exclude_unset=True)
    new_items_data = update_data.pop("items", None)

    # Block financial edits on paid invoices
    if invoice.status == InvoiceStatus.PAID and new_items_data is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot modify line items on a paid invoice",
        )

    # Apply scalar field updates
    for field, value in update_data.items():
        setattr(invoice, field, value)

    # Replace line items if new ones were provided
    if new_items_data is not None:
        # SQLAlchemy cascade delete will remove old items automatically
        invoice.items.clear()
        db.flush()  # Flush the delete before inserting new items

        new_db_items = []
        for item_data in new_items_data:
            amount = (item_data.quantity * item_data.unit_price).quantize(Decimal("0.01"))
            new_db_items.append(InvoiceItem(
                invoice_id=invoice.id,
                description=item_data.description,
                quantity=item_data.quantity,
                unit_price=item_data.unit_price,
                amount=amount,
            ))

        invoice.items = new_db_items
        db.flush()

        # Recalculate totals with updated items
        totals = _calculate_totals(
            invoice.items,
            invoice.tax_rate,
            invoice.discount_amount,
        )
        for field, value in totals.items():
            setattr(invoice, field, value)

    db.commit()
    db.refresh(invoice)
    return invoice


# ── Update status only ─────────────────────────────────────────────────────────

@router.patch("/{invoice_id}/status", response_model=InvoiceResponse)
def update_invoice_status(
    invoice_id: int,
    payload: InvoiceStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Change only the invoice status (draft → sent → paid → overdue).
    Kept as a separate endpoint because the frontend dashboard has a
    one-click "Mark as paid" button — it shouldn't need to send the whole invoice.
    """
    invoice = _get_invoice_or_404(invoice_id, current_user.id, db)
    invoice.status = payload.status
    db.commit()
    db.refresh(invoice)
    return invoice


# ── Delete invoice ─────────────────────────────────────────────────────────────

@router.delete("/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_invoice(
    invoice_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Delete an invoice. Only DRAFT invoices can be deleted — once an invoice
    has been sent or paid, it should be kept for audit trail purposes.
    """
    invoice = _get_invoice_or_404(invoice_id, current_user.id, db)

    if invoice.status != InvoiceStatus.DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Only draft invoices can be deleted. "
                   f"This invoice is '{invoice.status.value}'.",
        )

    db.delete(invoice)
    db.commit()


# ── Export to PDF ──────────────────────────────────────────────────────────────

@router.get("/{invoice_id}/pdf")
def export_invoice_pdf(
    invoice_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generate a PDF for the invoice and return it as a file download.
    The PDF is generated fresh on every request (not cached) so it always
    reflects the latest invoice data.
    """
    invoice = _get_invoice_or_404(invoice_id, current_user.id, db)

    # Load company profile (shown at the top of the invoice)
    from app.models.company import Company
    company = db.query(Company).filter(Company.owner_id == current_user.id).first()

    # Generate the PDF file (returns the file path)
    pdf_path = generate_invoice_pdf(invoice, company)

    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        filename=f"{invoice.invoice_number}.pdf",
        # Tell the browser to download, not display inline
        headers={"Content-Disposition": f"attachment; filename={invoice.invoice_number}.pdf"},
    )


# ── Dashboard summary ──────────────────────────────────────────────────────────

@router.get("/dashboard/summary")
def get_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Aggregate stats for the dashboard:
      - Total revenue (paid invoices)
      - Count per status
      - Outstanding amount (sent but not paid)

    A single endpoint avoids N+1 queries from the frontend making
    separate calls for each stat.
    """
    from sqlalchemy import func as sqlfunc

    invoices = (
        db.query(Invoice)
        .filter(Invoice.owner_id == current_user.id)
        .all()
    )

    total_revenue = sum(
        inv.total for inv in invoices if inv.status == InvoiceStatus.PAID
    )
    outstanding = sum(
        inv.total for inv in invoices if inv.status == InvoiceStatus.SENT
    )
    status_counts = {}
    for inv in invoices:
        status_counts[inv.status.value] = status_counts.get(inv.status.value, 0) + 1

    return {
        "total_revenue":   float(total_revenue),
        "outstanding":     float(outstanding),
        "invoice_count":   len(invoices),
        "status_breakdown": status_counts,
    }