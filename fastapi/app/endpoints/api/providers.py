import uuid
from typing import Optional

from fastapi import APIRouter, Query, Request, Response, status
from pydantic import BaseModel

from app.endpoints.deps import Auth, Session, require_auth
from app.core.schema import Model, UserProvider
from app.providers.openai_compatible import OpenAICompatibleAdapter, ProviderError
from app.providers.providers import get_provider
from app.services.access_control import require_access
from app.services.errors import InvalidProvider, NotFound
from app.services.model_service import model_service
from app.services.provider_service import ProviderCatalogueResponse, provider_service


class ProviderUpdate(BaseModel):
    name: Optional[str] = None
    api_key: Optional[str] = None


class ProviderCreatePayload(BaseModel):
    provider_key: str
    api_key: str
    name: str

router = APIRouter(prefix="/providers", tags=["providers"])


@router.get("/")
# list provider accounts in a workspace; without workspace_id returns the public provider catalogue
async def list_providers(
    request: Request,
    db: Session,
    response: Response,
    workspace_id: uuid.UUID | None = Query(default=None),
) -> list[UserProvider] | list[ProviderCatalogueResponse]:
    if workspace_id is None:
        response.headers["Cache-Control"] = "public, max-age=86400"
        return await provider_service.catalogue(db)
    auth = await require_auth(request)
    require_access(auth, str(workspace_id), "view-provider")
    return await provider_service.list_for_workspace(db, workspace_id)


@router.post("/connect", status_code=status.HTTP_201_CREATED)
async def connect_provider(
    payload: ProviderCreatePayload,
    auth: Auth,
    db: Session,
    workspace_id: uuid.UUID,
) -> UserProvider:
    require_access(auth, str(workspace_id), "create-provider")
    provider = get_provider(payload.provider_key)
    if provider is None:
        raise InvalidProvider(f"unsupported provider {payload.provider_key}")

    adapter = OpenAICompatibleAdapter(provider.base_url)
    try:
        await adapter.chat(
            payload.api_key,
            {
                "model": provider.default_model,
                "messages": [{"role": "user", "content": "hello this is a test message"}],
                "max_tokens": 1,
            },
        )
    except ProviderError as exc:
        raise InvalidProvider(f"invalid api key for {provider.label}: {exc.message}")
    except Exception as exc:
        raise InvalidProvider(f"could not reach {provider.label}: {exc}")

    return await provider_service.create(
        db,
        workspace_id,
        auth.user_id,
        payload.provider_key,
        payload.name,
        payload.api_key,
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
    return await provider_service.disconnect(db, provider)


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
async def list_provider_models(
    provider_id: uuid.UUID, auth: Auth, db: Session, response: Response
) -> list[Model]:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "view-provider")
    response.headers["Cache-Control"] = "public, max-age=600"
    response.headers["Vary"] = "Authorization"
    return await model_service.list_for_provider(db, provider.provider_key)
