"""
api/v1/companies.py
-------------------
Company profile endpoints (one per user):
  GET    /companies/me     — get the current user's company
  POST   /companies        — create company profile
  PUT    /companies/me     — replace entire company profile
  PATCH  /companies/me     — partial update (only provided fields change)

Why PUT vs PATCH?
  PUT replaces the whole resource. PATCH updates only the fields you send.
  We expose both so the frontend can use PATCH for single-field updates
  (e.g. just updating the logo URL) without sending the full payload.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.v1.auth import get_current_user
from app.models.user import User
from app.models.company import Company
from app.schemas.company import CompanyCreate, CompanyUpdate, CompanyResponse

router = APIRouter(prefix="/companies", tags=["Company"])


# ── Get my company ─────────────────────────────────────────────────────────────

@router.get("/me", response_model=CompanyResponse)
def get_my_company(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the current user's company profile."""
    company = db.query(Company).filter(Company.owner_id == current_user.id).first()
    if not company:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company profile not created yet",
        )
    return company


# ── Create company ─────────────────────────────────────────────────────────────

@router.post("", response_model=CompanyResponse, status_code=status.HTTP_201_CREATED)
def create_company(
    payload: CompanyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Create a company profile for the authenticated user.
    Each user can only have one company — return 409 if one already exists.
    """
    existing = db.query(Company).filter(Company.owner_id == current_user.id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Company profile already exists. Use PATCH /companies/me to update it.",
        )

    company = Company(owner_id=current_user.id, **payload.model_dump())
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


# ── Full update (PUT) ──────────────────────────────────────────────────────────

@router.put("/me", response_model=CompanyResponse)
def replace_company(
    payload: CompanyCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Replace the entire company profile."""
    company = db.query(Company).filter(Company.owner_id == current_user.id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    for field, value in payload.model_dump().items():
        setattr(company, field, value)

    db.commit()
    db.refresh(company)
    return company


# ── Partial update (PATCH) ─────────────────────────────────────────────────────

@router.patch("/me", response_model=CompanyResponse)
def update_company(
    payload: CompanyUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Update only the provided fields.
    `exclude_unset=True` ensures fields not in the request body are ignored —
    this is the key to proper PATCH behaviour.
    """
    company = db.query(Company).filter(Company.owner_id == current_user.id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")

    # Only update fields that were actually sent in the request
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(company, field, value)

    db.commit()
    db.refresh(company)
    return company