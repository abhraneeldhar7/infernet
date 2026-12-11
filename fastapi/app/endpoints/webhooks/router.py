from fastapi import APIRouter

from app.endpoints.webhooks import clerk, sync_prices

router = APIRouter(prefix="/webhooks")
router.include_router(clerk.router)
router.include_router(sync_prices.router)
