import asyncio
import hmac

from fastapi import APIRouter, Header, HTTPException, status

from app.core.config import get_settings

router = APIRouter(prefix="/cron", tags=["webhooks"])


@router.post("/sync-prices", status_code=status.HTTP_202_ACCEPTED)
# github actions calls this once a day to trigger a background model price sync
async def sync_prices_webhook(x_cron_secret: str | None = Header(default=None)) -> dict:
    if not x_cron_secret or not hmac.compare_digest(x_cron_secret, get_settings().PRICE_SYNC_SECRET):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid cron secret")

    asyncio.create_task(_sync_prices())
    return {"started": True}


async def _sync_prices() -> None:
    from app.scripts.sync_models_catalogue import sync_models_catalogue

    await sync_models_catalogue(local=False)
