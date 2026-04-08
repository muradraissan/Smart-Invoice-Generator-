"""
database.py
-----------
Sets up the SQLAlchemy engine and session factory.

Design choice: We use SQLAlchemy's modern 2.0 style throughout.
The `get_db` function is a FastAPI dependency — it opens a DB session
at the start of each request and closes it cleanly when the request ends,
even if an exception is raised (the `finally` block guarantees cleanup).

SQLite note: check_same_thread=False is required because FastAPI runs
in async mode and SQLite's default thread-safety check would reject that.
We pass this only for SQLite; PostgreSQL handles it natively.
"""

from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, Session
from typing import Generator

from app.core.config import settings


# ── Engine setup ─────────────────────────────────────────────────────────────

# SQLite needs check_same_thread disabled for FastAPI's async context.
# We detect SQLite by checking if the URL starts with "sqlite".
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    # Pool settings — reasonable defaults for both SQLite and PostgreSQL
    echo=not settings.is_production,  # Log SQL queries in development only
)

# ── Session factory ───────────────────────────────────────────────────────────
SessionLocal = sessionmaker(
    autocommit=False,   # We commit explicitly — no surprise auto-commits
    autoflush=False,    # We flush explicitly — prevents premature DB writes
    bind=engine,
)

# ── Base class for all ORM models ─────────────────────────────────────────────
# Every model file will import this Base and subclass it.
Base = declarative_base()


# ── FastAPI dependency ────────────────────────────────────────────────────────
def get_db() -> Generator[Session, None, None]:
    """
    Yields a database session for use in a single request.
    The `finally` block ensures the session is always closed,
    preventing connection leaks.

    Usage in route:
        @router.get("/")
        def my_route(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()