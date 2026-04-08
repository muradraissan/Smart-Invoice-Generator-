"""
api/v1/clients.py
-----------------
Full CRUD for clients:
  GET    /clients          — list all clients (owned by current user)
  POST   /clients          — create a new client
  GET    /clients/{id}     — get a single client
  PATCH  /clients/{id}     — partial update
  DELETE /clients/{id}     — soft-check: block delete if client has invoices

Tenant isolation: EVERY query filters by owner_id = current_user.id.
This means a user can never access another user's clients, even if they
guess a valid client ID. This is the most important security rule in a
multi-tenant SaaS product.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.v1.auth import get_current_user
from app.models.user import User
from app.models.client import Client
from app.models.invoice import Invoice
from app.schemas.client import ClientCreate, ClientUpdate, ClientResponse

router = APIRouter(prefix="/clients", tags=["Clients"])


def _get_client_or_404(client_id: int, owner_id: int, db: Session) -> Client:
    """
    Helper: fetch a client that belongs to the current user.
    Returns 404 for both "not found" and "belongs to another user" —
    revealing that a record exists (but is forbidden) is an info leak.
    """
    client = (
        db.query(Client)
        .filter(Client.id == client_id, Client.owner_id == owner_id)
        .first()
    )
    if not client:
        raise HTTPException(status_code=404, detail="Client not found")
    return client


# ── List clients ───────────────────────────────────────────────────────────────

@router.get("", response_model=List[ClientResponse])
def list_clients(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return all clients owned by the current user, newest first."""
    return (
        db.query(Client)
        .filter(Client.owner_id == current_user.id)
        .order_by(Client.created_at.desc())
        .all()
    )


# ── Create client ──────────────────────────────────────────────────────────────

@router.post("", response_model=ClientResponse, status_code=status.HTTP_201_CREATED)
def create_client(
    payload: ClientCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new client for the current user."""
    client = Client(owner_id=current_user.id, **payload.model_dump())
    db.add(client)
    db.commit()
    db.refresh(client)
    return client


# ── Get single client ──────────────────────────────────────────────────────────

@router.get("/{client_id}", response_model=ClientResponse)
def get_client(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_client_or_404(client_id, current_user.id, db)


# ── Partial update ─────────────────────────────────────────────────────────────

@router.patch("/{client_id}", response_model=ClientResponse)
def update_client(
    client_id: int,
    payload: ClientUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    client = _get_client_or_404(client_id, current_user.id, db)

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(client, field, value)

    db.commit()
    db.refresh(client)
    return client


# ── Delete client ──────────────────────────────────────────────────────────────

@router.delete("/{client_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_client(
    client_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Delete a client. Blocked if the client has any invoices — deleting them
    would orphan financial records and break invoice history.
    The frontend should warn the user and offer to archive instead.
    """
    client = _get_client_or_404(client_id, current_user.id, db)

    # Guard: don't allow deleting a client with existing invoices
    invoice_count = (
        db.query(Invoice)
        .filter(Invoice.client_id == client_id)
        .count()
    )
    if invoice_count > 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot delete client with {invoice_count} invoice(s). "
                   "Archive the client or delete the invoices first.",
        )

    db.delete(client)
    db.commit()
    # 204 No Content — no response body