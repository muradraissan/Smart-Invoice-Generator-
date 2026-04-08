"""
api/v1/router.py
----------------
Registers all v1 routers under /api/v1.
Adding a new feature module = one import + one include_router line here.
"""

from fastapi import APIRouter
from app.v1.auth import router as auth_router
from app.v1.companies import router as companies_router
from app.v1.client import router as clients_router
from app.v1.invoice import router as invoices_router

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth_router)
api_router.include_router(companies_router)
api_router.include_router(clients_router)
api_router.include_router(invoices_router)