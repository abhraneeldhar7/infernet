"""service instances, one per entity. routers and deps import from here."""
from app.services.card_service import card_service
from app.services.model_service import model_service
from app.services.provider_service import provider_service
from app.services.user_service import user_service
from app.services.workspace_service import workspace_service

__all__ = [
    "card_service",
    "model_service",
    "provider_service",
    "user_service",
    "workspace_service",
]
