import uuid

from fastapi import APIRouter, status

from app.api.deps import Auth, Session
from app.entities import UserProvider
from app.services import model_index_service
from app.services.access_control import require_access
from app.services.model_service import model_service
from app.services.provider_service import provider_service

router = APIRouter(prefix="/workspaces/{workspace_id}/providers", tags=["providers"])


@router.get("/catalog")
async def list_provider_catalog() -> list[dict]:
    return provider_service.available()


@router.get("")
async def list_providers(workspace_id: uuid.UUID, auth: Auth, db: Session) -> list[UserProvider]:
    require_access(auth, str(workspace_id), "view")
    return await provider_service.list_for_workspace(db, workspace_id)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_provider(workspace_id: uuid.UUID, payload: UserProvider, auth: Auth, db: Session) -> UserProvider:
    require_access(auth, str(workspace_id), "create")
    return await provider_service.create(db, workspace_id, payload)


@router.get("/{provider_id}")
async def read_provider(provider_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session) -> UserProvider:
    require_access(auth, str(workspace_id), "view")
    return await provider_service.require_owned(db, workspace_id, provider_id)


@router.patch("/{provider_id}")
async def update_provider(
    provider_id: uuid.UUID,
    workspace_id: uuid.UUID,
    payload: UserProvider,
    auth: Auth,
    db: Session,
) -> UserProvider:
    require_access(auth, str(workspace_id), "edit")
    provider = await provider_service.require_owned(db, workspace_id, provider_id)
    return await provider_service.update(db, provider, payload)


@router.delete("/{provider_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_provider(provider_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session) -> None:
    require_access(auth, str(workspace_id), "delete")
    await provider_service.require_owned(db, workspace_id, provider_id)
    await provider_service.delete(db, provider_id)


@router.post("/{provider_id}/refresh")
async def refresh_provider_models(
    provider_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session
) -> list[str]:
    require_access(auth, str(workspace_id), "edit")
    provider = await provider_service.require_owned(db, workspace_id, provider_id)
    return await model_index_service.index_provider(db, provider)


@router.get("/{provider_id}/models")
async def list_provider_models(
    provider_id: uuid.UUID, workspace_id: uuid.UUID, auth: Auth, db: Session
) -> list[str]:
    require_access(auth, str(workspace_id), "view")
    provider = await provider_service.require_owned(db, workspace_id, provider_id)
    return [model.model_id for model in await model_service.list_for_provider(db, provider.provider_id)]
