"""
schemas/company.py  — Company request/response shapes
"""
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime


class CompanyCreate(BaseModel):
    name:          str
    email:         Optional[str] = None
    phone:         Optional[str] = None
    address:       Optional[str] = None
    city:          Optional[str] = None
    country:       Optional[str] = None
    postal_code:   Optional[str] = None
    tax_id:        Optional[str] = None
    logo_url:      Optional[str] = None
    bank_details:  Optional[str] = None


class CompanyUpdate(BaseModel):
    """All fields optional — PATCH semantics."""
    name:          Optional[str] = None
    email:         Optional[str] = None
    phone:         Optional[str] = None
    address:       Optional[str] = None
    city:          Optional[str] = None
    country:       Optional[str] = None
    postal_code:   Optional[str] = None
    tax_id:        Optional[str] = None
    logo_url:      Optional[str] = None
    bank_details:  Optional[str] = None


class CompanyResponse(BaseModel):
    id:            int
    owner_id:      int
    name:          str
    email:         Optional[str]
    phone:         Optional[str]
    address:       Optional[str]
    city:          Optional[str]
    country:       Optional[str]
    postal_code:   Optional[str]
    tax_id:        Optional[str]
    logo_url:      Optional[str]
    bank_details:  Optional[str]
    created_at:    datetime
    updated_at:    datetime

    model_config = {"from_attributes": True}