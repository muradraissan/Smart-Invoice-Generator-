"""
schemas/auth.py
---------------
Pydantic models for all auth-related request bodies and responses.

Convention used throughout this project:
  - XxxCreate  = what the client sends to CREATE something
  - XxxResponse = what the server sends BACK
  - XxxUpdate  = partial update (all fields optional)
"""

from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional
import re


class UserRegisterRequest(BaseModel):
    """Payload for POST /auth/register"""
    email:      EmailStr      # Pydantic validates this is a real email format
    full_name:  str
    password:   str

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        """
        Enforce a minimum password policy.
        In production you'd be more strict — this is a reasonable baseline.
        """
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("full_name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Full name cannot be blank")
        return v.strip()


class UserLoginRequest(BaseModel):
    """Payload for POST /auth/login"""
    email:    EmailStr
    password: str


class TokenResponse(BaseModel):
    """Response after successful login or token refresh"""
    access_token:  str
    refresh_token: str
    token_type:    str = "bearer"


class RefreshTokenRequest(BaseModel):
    """Payload for POST /auth/refresh"""
    refresh_token: str


class UserResponse(BaseModel):
    """Public user info returned after register/login — never includes password"""
    id:         int
    email:      str
    full_name:  str
    is_active:  bool

    # `from_attributes = True` tells Pydantic to read data from SQLAlchemy
    # model attributes instead of expecting a plain dict.
    model_config = {"from_attributes": True}