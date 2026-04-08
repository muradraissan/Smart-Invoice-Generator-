"""
models/client.py
----------------
A Client is a person or business that receives invoices.

Design note: clients belong to a specific user (owner_id), so user A
can never see or use user B's clients. This tenant isolation is critical
for a multi-user SaaS product.
"""

from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Client(Base):
    __tablename__ = "clients"

    id            = Column(Integer, primary_key=True, index=True)
    owner_id      = Column(Integer, ForeignKey("users.id"), nullable=False)

    name          = Column(String(255), nullable=False)
    email         = Column(String(255))
    phone         = Column(String(50))
    company_name  = Column(String(255))   # The client's company (if applicable)
    address       = Column(Text)
    city          = Column(String(100))
    country       = Column(String(100))
    postal_code   = Column(String(20))

    # Optional internal notes about this client (not visible on invoices)
    notes         = Column(Text)

    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # ── Relationships ─────────────────────────────────────────
    owner         = relationship("User", back_populates="clients")
    invoices      = relationship("Invoice", back_populates="client")

    def __repr__(self):
        return f"<Client id={self.id} name={self.name}>"