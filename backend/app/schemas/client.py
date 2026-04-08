"""
schemas/client.py  — Client request/response shapes
"""
from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ClientCreate(BaseModel):
    name:          str
    email:         Optional[str] = None
    phone:         Optional[str] = None
    company_name:  Optional[str] = None
    address:       Optional[str] = None
    city:          Optional[str] = None
    country:       Optional[str] = None
    postal_code:   Optional[str] = None
    notes:         Optional[str] = None


class ClientUpdate(BaseModel):
    """All fields optional — PATCH semantics."""
    name:          Optional[str] = None
    email:         Optional[str] = None
    phone:         Optional[str] = None
    company_name:  Optional[str] = None
    address:       Optional[str] = None
    city:          Optional[str] = None
    country:       Optional[str] = None
    postal_code:   Optional[str] = None
    notes:         Optional[str] = None


class ClientResponse(BaseModel):
    id:            int
    owner_id:      int
    name:          str
    email:         Optional[str]
    phone:         Optional[str]
    company_name:  Optional[str]
    address:       Optional[str]
    city:          Optional[str]
    country:       Optional[str]
    postal_code:   Optional[str]
    notes:         Optional[str]
    created_at:    datetime
    updated_at:    datetime

    model_config = {"from_attributes": True}