from fastapi import APIRouter

from app.endpoints.api import cards, providers, users, workspaces, usage

router = APIRouter(prefix="/api")
router.include_router(users.router)
router.include_router(workspaces.router)
router.include_router(providers.router)
router.include_router(providers.catalog_router)
router.include_router(cards.router)
router.include_router(usage.router)
