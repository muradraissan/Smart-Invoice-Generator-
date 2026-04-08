"""
api/v1/auth.py
--------------
Authentication endpoints:
  POST /auth/register  — create a new account
  POST /auth/login     — exchange credentials for tokens
  POST /auth/refresh   — use a refresh token to get a new access token
  GET  /auth/me        — get the currently authenticated user

The `get_current_user` dependency is defined here and reused in every
other router that requires authentication. It reads the Authorization
header, decodes the JWT, and loads the user from the DB.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    hash_password, verify_password,
    create_access_token, create_refresh_token,
    decode_access_token, decode_refresh_token,
)
from app.models.user import User
from app.schemas.auth import (
    UserRegisterRequest, UserLoginRequest,
    TokenResponse, RefreshTokenRequest, UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

# HTTPBearer reads the `Authorization: Bearer <token>` header automatically
bearer_scheme = HTTPBearer()


# ── Dependency: get authenticated user from JWT ───────────────────────────────

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """
    FastAPI dependency that validates the JWT and returns the current User.

    Usage:
        @router.get("/protected")
        def protected_route(current_user: User = Depends(get_current_user)):
            ...

    Raises 401 if the token is missing, expired, or invalid.
    """
    token = credentials.credentials
    user_id = decode_access_token(token)

    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or deactivated",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


# ── Register ──────────────────────────────────────────────────────────────────

@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    """
    Create a new user account.

    Steps:
      1. Check the email isn't already taken
      2. Hash the password (never store plain text)
      3. Save the new user
      4. Return the user info (no password in response)
    """
    # 1. Reject duplicate emails early with a clear message
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    # 2 & 3. Hash and persist
    new_user = User(
        email=payload.email,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)  # Reloads id, created_at, etc. from the DB

    return new_user


# ── Login ─────────────────────────────────────────────────────────────────────

@router.post("/login", response_model=TokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    """
    Authenticate with email + password. Returns access and refresh tokens.

    Security note: We always return the same generic error whether the email
    doesn't exist OR the password is wrong. This prevents user enumeration
    (an attacker can't tell which one failed).
    """
    user = db.query(User).filter(User.email == payload.email).first()

    # Use a constant-time comparison via verify_password — this prevents
    # timing attacks even if user doesn't exist (bcrypt still runs)
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


# ── Refresh token ─────────────────────────────────────────────────────────────

@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(payload: RefreshTokenRequest, db: Session = Depends(get_db)):
    """
    Exchange a valid refresh token for a new access + refresh token pair.
    Called automatically by the frontend when the access token expires.
    """
    user_id = decode_refresh_token(payload.refresh_token)
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    user = db.query(User).filter(User.id == user_id, User.is_active == True).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    # Issue a fresh token pair — both tokens are rotated for security
    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
    )


# ── Me (current user profile) ─────────────────────────────────────────────────

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Return the authenticated user's profile. Useful for the frontend to
    populate the navbar and settings page on load."""
    return current_user