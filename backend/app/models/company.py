"""
models/company.py
-----------------
Represents the user's own business/freelance profile.
This information appears at the top of every invoice they generate:
logo, name, address, tax ID, etc.

One user → one company (1:1 relationship).
"""

from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Company(Base):
    __tablename__ = "companies"

    id            = Column(Integer, primary_key=True, index=True)
    owner_id      = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)

    name          = Column(String(255), nullable=False)
    email         = Column(String(255))
    phone         = Column(String(50))
    address       = Column(Text)
    city          = Column(String(100))
    country       = Column(String(100))
    postal_code   = Column(String(20))

    # Tax/registration number shown on invoices (VAT, EIN, ABN, etc.)
    tax_id        = Column(String(100))

    # URL to a logo image (stored externally or as a base64 data URI)
    logo_url      = Column(Text)

    # Bank / payment details to print on the invoice
    bank_details  = Column(Text)

    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # ── Relationships ─────────────────────────────────────────
    owner         = relationship("User", back_populates="company")

    def __repr__(self):
        return f"<Company id={self.id} name={self.name}>"