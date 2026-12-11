from fastapi import APIRouter

from app.endpoints.v1 import gateway

router = APIRouter(prefix="/v1")
router.include_router(gateway.router)
