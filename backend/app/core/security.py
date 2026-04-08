"""
security.py
-----------
All cryptographic operations live here:
  - Password hashing (bcrypt via passlib)
  - JWT access token creation and verification
  - JWT refresh token creation and verification

Why separate access and refresh tokens?
  - Access tokens are SHORT-LIVED (30 min) and sent with every request.
    If stolen, exposure window is small.
  - Refresh tokens are LONG-LIVED (7 days) and only sent to /auth/refresh.
    They're used to silently issue new access tokens so users stay logged in.
  - This is the industry-standard dual-token pattern used by Google, GitHub, etc.

The `sub` (subject) field in JWT holds the user's ID as a string.
The `type` field distinguishes access vs refresh tokens — this prevents
an attacker from using a refresh token as an access token.
"""

from datetime import datetime, timedelta, timezone
from typing import Optional

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import settings


# ── Password hashing ──────────────────────────────────────────────────────────

# bcrypt is the gold standard for password hashing — it's slow by design,
# making brute-force attacks impractical.
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password. Always store the hash, never the original."""
    return pwd_context.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against a stored hash."""
    return pwd_context.verify(plain_password, hashed_password)


# ── JWT tokens ────────────────────────────────────────────────────────────────

def _create_token(data: dict, expires_delta: timedelta, token_type: str) -> str:
    """
    Internal helper: creates a signed JWT with an expiry and type claim.
    Not exported — callers use the specific access/refresh functions below.
    """
    payload = data.copy()
    expire = datetime.now(timezone.utc) + expires_delta
    payload.update({
        "exp": expire,
        "iat": datetime.now(timezone.utc),  # Issued-at time (useful for audit)
        "type": token_type,                  # Prevent token type confusion attacks
    })
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_access_token(user_id: int) -> str:
    """
    Create a short-lived JWT access token for a user.
    Include the user ID as the subject (`sub`).
    """
    return _create_token(
        data={"sub": str(user_id)},
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
        token_type="access",
    )


def create_refresh_token(user_id: int) -> str:
    """
    Create a long-lived JWT refresh token for a user.
    Used only at /auth/refresh — not sent with regular API calls.
    """
    return _create_token(
        data={"sub": str(user_id)},
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        token_type="refresh",
    )


def decode_access_token(token: str) -> Optional[int]:
    """
    Decode and validate an access token.
    Returns the user ID if valid, None otherwise.

    Checks:
      - Token is a valid JWT (not tampered with)
      - Token has not expired
      - Token type is 'access' (not a refresh token being misused)
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id_str: str = payload.get("sub")
        token_type: str = payload.get("type")

        if user_id_str is None or token_type != "access":
            return None

        return int(user_id_str)
    except JWTError:
        return None


def decode_refresh_token(token: str) -> Optional[int]:
    """
    Decode and validate a refresh token.
    Returns the user ID if valid, None otherwise.
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id_str: str = payload.get("sub")
        token_type: str = payload.get("type")

        if user_id_str is None or token_type != "refresh":
            return None

        return int(user_id_str)
    except JWTError:
        return None