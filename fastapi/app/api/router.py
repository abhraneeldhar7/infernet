"""api router, everything under /api
gateway (/v1), webhooks and health are mounted separately in main.py because
they do not use the user session.
"""
from fastapi import APIRouter

from app.api import cards, providers, usage, users

api_router = APIRouter(prefix="/api")
api_router.include_router(users.router)
api_router.include_router(users.workspaces_router)
api_router.include_router(providers.router)
api_router.include_router(cards.router)
api_router.include_router(cards.models_router)
api_router.include_router(usage.router)
