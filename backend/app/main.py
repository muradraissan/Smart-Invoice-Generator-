"""
main.py
-------
FastAPI application factory.

This file:
  1. Creates the FastAPI app with metadata (used by /docs)
  2. Adds CORS middleware (so the React frontend can call the API)
  3. Creates all DB tables on startup (dev only — prod uses Alembic migrations)
  4. Mounts all routes from the v1 router
  5. Adds a health check endpoint

To run in development:
    cd backend
    cp .env.example .env          # fill in SECRET_KEY at minimum
    pip install -r requirements.txt
    uvicorn app.main:app --reload --port 8000

API docs auto-generated at: http://localhost:8000/docs
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine, Base

# Import all models so SQLAlchemy knows about them when calling Base.metadata.create_all
import app.models  # noqa: F401 — side-effect import registers models with Base

from app.v1.router import api_router


# ── App factory ───────────────────────────────────────────────────────────────

app = FastAPI(
    title=settings.APP_NAME,
    description="API for generating professional invoices",
    version="1.0.0",
    # Disable /docs and /redoc in production for security
    docs_url="/docs" if not settings.is_production else None,
    redoc_url="/redoc" if not settings.is_production else None,
)


# ── CORS ──────────────────────────────────────────────────────────────────────
# Allows the React dev server (localhost:5173) to call the API.
# In production, restrict this to your actual frontend domain.

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Database: create tables on startup ────────────────────────────────────────
# In development this is convenient — tables are created automatically.
# In production, remove this and use `alembic upgrade head` instead,
# which gives you proper migration history and rollback capability.

@app.on_event("startup")
def create_tables():
    Base.metadata.create_all(bind=engine)


# ── Routes ────────────────────────────────────────────────────────────────────

app.include_router(api_router)


# ── Health check ──────────────────────────────────────────────────────────────
# Used by load balancers and uptime monitors to verify the app is running.

@app.get("/health", tags=["System"])
def health_check():
    return {"status": "ok", "app": settings.APP_NAME}


# ── Root ──────────────────────────────────────────────────────────────────────

@app.get("/", tags=["System"])
def root():
    return {
        "app": settings.APP_NAME,
        "docs": "/docs",
        "version": "1.0.0",
    }