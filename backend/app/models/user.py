"""
models/user.py
--------------
The User model represents a registered account.

Design notes:
  - Email is unique — it's the login identifier.
  - Password is stored hashed — the plain-text password never touches the DB.
  - `is_active` lets us deactivate accounts without deleting them.
  - `company` is a back-reference: once a user creates a Company, it's accessible
    via user.company without an extra query (SQLAlchemy lazy-loads it).
"""

from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class User(Base):
    __tablename__ = "users"

    id            = Column(Integer, primary_key=True, index=True)
    email         = Column(String(255), unique=True, index=True, nullable=False)
    full_name     = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    is_active     = Column(Boolean, default=True, nullable=False)

    # Timestamps — auto-set by the DB, never manually touched
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    updated_at    = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # ── Relationships ─────────────────────────────────────────
    # A user owns one company profile
    company       = relationship("Company", back_populates="owner", uselist=False)

    # A user manages many clients
    clients       = relationship("Client", back_populates="owner")

    # A user creates many invoices
    invoices      = relationship("Invoice", back_populates="owner")

    def __repr__(self):
        return f"<User id={self.id} email={self.email}>"