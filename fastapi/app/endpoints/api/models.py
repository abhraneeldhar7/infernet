import uuid

from fastapi import APIRouter, Response

from app.core.entity import Model
from app.endpoints.deps import Auth, Session
from app.core.errors import NotFound
from app.services.model_service import model_service

router = APIRouter(prefix="/models", tags=["models"])


@router.get("/{model_id}")
# read one model by id
async def read_model(
    model_id: uuid.UUID, auth: Auth, db: Session, response: Response
) -> Model:
    model = await model_service.get(db, model_id)
    if model is None:
        raise NotFound("model not found")
    response.headers["Vary"] = "Authorization"
    response.headers["Cache-Control"] = "private, max-age=86400"
    return model
