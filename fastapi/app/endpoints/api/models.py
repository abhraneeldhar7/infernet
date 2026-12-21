from fastapi import APIRouter, Response

from app.core.schema import Model
from app.endpoints.deps import Auth, Session
from app.services.errors import NotFound
from app.services.model_service import model_service

router = APIRouter(prefix="/models", tags=["models"])


@router.get("")
async def read_model(
    provider_key: str, model_id: str, auth: Auth, db: Session, response: Response
) -> Model:
    model = await model_service.get(db, provider_key, model_id)
    if model is None:
        raise NotFound("model not found")
    response.headers["Vary"] = "Authorization"
    response.headers["Cache-Control"] = "private, max-age=86400"
    return model
