import uuid

from fastapi import APIRouter, Query, status

from app.api.deps import Auth, Session
from app.entities import UserProvider
from app.services.access_control import require_access
from app.services.model_service import model_service
from app.services.provider_service import provider_service

router = APIRouter(prefix="/providers", tags=["providers"])


@router.get("")
async def list_providers(
    auth: Auth, db: Session, workspace_id: uuid.UUID | None = Query(default=None)
) -> list[UserProvider] | list[dict]:
    """no workspace_id lists the catalogue, one lists the keys that workspace holds"""
    if workspace_id is None:
        return provider_service.catalogue()
    require_access(auth, str(workspace_id), "view-provider")
    return await provider_service.list_for_workspace(db, workspace_id)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_provider(
    payload: UserProvider, auth: Auth, db: Session, workspace_id: uuid.UUID = Query()
) -> UserProvider:
    require_access(auth, str(workspace_id), "create-provider")
    return await provider_service.create(db, workspace_id, payload)


@router.get("/{provider_id}")
async def read_provider(provider_id: uuid.UUID, auth: Auth, db: Session) -> UserProvider:
    provider = await provider_service.require_owned(db, provider_id)
    require_access(auth, str(provider.workspace_id), "view-provider")
    return provider


@router.patch("/{provider_id}")
async def update_provider(
    provider_id: uuid.UUID, payload: UserProvider, auth: Auth, db: Session
) -> UserProvider:
    provider = await provider_service.require_owned(db, provider_id)
    require_access(auth, str(provider.workspace_id), "edit-provider")
    return await provider_service.update(db, provider, payload)


@router.delete("/{provider_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_provider(provider_id: uuid.UUID, auth: Auth, db: Session) -> None:
    provider = await provider_service.require_owned(db, provider_id)
    require_access(auth, str(provider.workspace_id), "delete-provider")
    await provider_service.delete(db, provider_id)


@router.get("/{provider_id}/models")
async def list_provider_models(provider_id: uuid.UUID, auth: Auth, db: Session) -> list[str]:
    provider = await provider_service.require_owned(db, provider_id)
    require_access(auth, str(provider.workspace_id), "view-provider")
    return [model.model_id for model in await model_service.list_for_provider(db, provider.provider_key)]
