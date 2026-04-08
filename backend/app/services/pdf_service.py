"""
services/pdf_service.py
-----------------------
Converts an Invoice ORM object into a PDF file using WeasyPrint.

How it works:
  1. Load the Jinja2 HTML template (templates/invoice.html)
  2. Render it with the invoice + company data (produces an HTML string)
  3. Pass the HTML string to WeasyPrint, which renders it to PDF
  4. Save the PDF to disk and return the file path

Why Jinja2 + HTML instead of a programmatic PDF library?
  - Designers can edit the template without touching Python
  - CSS makes layout/styling trivial (flexbox, grid, custom fonts)
  - The same template can be previewed in a browser during development
  - WeasyPrint handles pagination, page numbers, and print CSS automatically
"""

import os
from pathlib import Path
from datetime import datetime

from jinja2 import Environment, FileSystemLoader
from weasyprint import HTML

from app.core.config import settings
from app.models.invoice import Invoice, InvoiceStatus
from app.models.company import Company


# Resolve the templates directory relative to this file's location
TEMPLATES_DIR = Path(__file__).parent.parent / "templates"

# Jinja2 environment — auto-escapes HTML to prevent injection
jinja_env = Environment(
    loader=FileSystemLoader(str(TEMPLATES_DIR)),
    autoescape=True,
)

# Register a custom filter so templates can do: {{ amount | currency }}
def format_currency(value, currency: str = "USD") -> str:
    """Format a Decimal as a currency string, e.g. 1500.00 → '$1,500.00'"""
    symbols = {"USD": "$", "EUR": "€", "GBP": "£", "AED": "د.إ", "SAR": "﷼"}
    symbol = symbols.get(currency, currency + " ")
    return f"{symbol}{float(value):,.2f}"

jinja_env.filters["currency"] = format_currency


def generate_invoice_pdf(invoice: Invoice, company: Company | None) -> str:
    """
    Render the invoice as a PDF and save it to disk.

    Args:
        invoice: The fully-loaded Invoice ORM object (with .items and .client)
        company: The user's Company profile (shown at top of invoice), or None

    Returns:
        The absolute path to the generated PDF file.
    """
    # ── 1. Load and render the HTML template ──────────────────
    template = jinja_env.get_template("invoice.html")

    html_content = template.render(
        invoice=invoice,
        company=company,
        client=invoice.client,
        items=invoice.items,
        # Pass helpers into the template context
        now=datetime.now(),
        format_currency=format_currency,
        InvoiceStatus=InvoiceStatus,
    )

    # ── 2. Generate PDF with WeasyPrint ───────────────────────
    # base_url tells WeasyPrint where to resolve relative asset paths (CSS, images)
    pdf = HTML(string=html_content, base_url=str(TEMPLATES_DIR)).write_pdf()

    # ── 3. Save to disk ───────────────────────────────────────
    output_dir = Path(settings.PDF_STORAGE_PATH)
    output_dir.mkdir(parents=True, exist_ok=True)

    # Use invoice number as filename — safe for filesystems (INV-2024-001.pdf)
    filename = f"{invoice.invoice_number}.pdf"
    output_path = output_dir / filename

    output_path.write_bytes(pdf)

    return str(output_path)