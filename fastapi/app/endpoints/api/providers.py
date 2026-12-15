import uuid
from typing import Optional

from fastapi import APIRouter, Query, status
from pydantic import BaseModel

from app.endpoints.deps import Auth, Session
from app.core.schema import UserProvider
from app.services.access_control import require_access
from app.services.errors import NotFound
from app.services.model_service import model_service
from app.services.provider_service import ProviderCatalogueResponse, provider_service


class ProviderUpdate(BaseModel):
    name: Optional[str] = None
    encrypted_key: Optional[str] = None


class ConnectProviderPayload(BaseModel):
    provider_key: str
    encrypted_key: str
    name: Optional[str] = None

router = APIRouter(prefix="/providers", tags=["providers"])


@router.get("/")
# list provider accounts in a workspace; without workspace_id returns the public provider catalogue
async def list_providers(
    auth: Auth, db: Session, workspace_id: uuid.UUID | None = Query(default=None)
) -> list[UserProvider] | list[ProviderCatalogueResponse]:
    if workspace_id is None:
        return await provider_service.catalogue(db)
    require_access(auth, str(workspace_id), "view-provider")
    return await provider_service.list_for_workspace(db, workspace_id)


@router.post("", status_code=status.HTTP_201_CREATED)
# create a provider account (connect an API key) in a workspace
async def create_provider(
    payload: UserProvider, auth: Auth, db: Session, workspace_id: uuid.UUID
) -> UserProvider:
    require_access(auth, str(workspace_id), "create-provider")
    return await provider_service.create(db, workspace_id, auth.user_id, payload)


@router.post("/connect", status_code=status.HTTP_201_CREATED)
# connect (upsert) a provider account by validating the api key
async def connect_provider(
    payload: ConnectProviderPayload,
    auth: Auth,
    db: Session,
    workspace_id: uuid.UUID,
) -> UserProvider:
    require_access(auth, str(workspace_id), "create-provider")
    return await provider_service.connect(
        db,
        workspace_id,
        auth.user_id,
        payload.provider_key,
        payload.encrypted_key,
        payload.name,
    )


@router.post("/{provider_id}/disconnect", status_code=status.HTTP_200_OK)
# disconnect a provider account by clearing its stored api key (not deleting the row)
async def disconnect_provider(
    provider_id: uuid.UUID,
    auth: Auth,
    db: Session,
) -> UserProvider:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "edit-provider")
    return await provider_service.disconnect(db, provider_id)


@router.get("/{provider_id}")
# get a single provider account by id
async def read_provider(provider_id: uuid.UUID, auth: Auth, db: Session) -> UserProvider:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "view-provider")
    return provider


@router.patch("/{provider_id}")
# update a provider account (name, api key)
async def update_provider(
    provider_id: uuid.UUID, payload: ProviderUpdate, auth: Auth, db: Session
) -> UserProvider:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "edit-provider")
    changes = payload.model_dump(exclude_unset=True)
    return await provider_service.update(db, provider, changes)


@router.delete("/{provider_id}", status_code=status.HTTP_204_NO_CONTENT)
# delete a provider account
async def delete_provider(provider_id: uuid.UUID, auth: Auth, db: Session) -> None:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "delete-provider")
    await provider_service.delete(db, provider_id)


@router.get("/{provider_id}/models")
# list indexed models for a provider account
async def list_provider_models(provider_id: uuid.UUID, auth: Auth, db: Session) -> list[str]:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "view-provider")
    return [model.model_id for model in await model_service.list_for_provider(db, provider.provider_key)]
