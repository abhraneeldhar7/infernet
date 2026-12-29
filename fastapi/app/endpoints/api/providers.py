import uuid

from fastapi import APIRouter, Response, status
from pydantic import BaseModel

from app.core.entity import Model, ProviderStatus
from app.endpoints.deps import Auth, Session
from app.providers.openai_compatible import OpenAICompatibleAdapter, ProviderError
from app.providers.providers import get_provider
from app.services.access_control import require_access
from app.services.errors import AppError, InvalidProvider, NotFound
from app.services.model_service import model_service
from app.services.provider_service import (
    ProviderCatalogueResponse,
    UserProviderResponse,
    provider_service,
)


class ProviderConnectRequest(BaseModel):
    provider_key: str
    api_key: str
    name: str


class ProviderUpdateRequest(BaseModel):
    name: str | None = None
    status: ProviderStatus | None = None


class ProviderKeyRequest(BaseModel):
    api_key: str


async def _verify_api_key(provider_key: str, api_key: str) -> None:
    provider = get_provider(provider_key)
    if provider is None:
        raise InvalidProvider(f"unsupported provider {provider_key}")

    adapter = OpenAICompatibleAdapter(provider.base_url)
    try:
        await adapter.chat(
            api_key,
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

router = APIRouter(prefix="/providers", tags=["providers"])


@router.get("/catalogue")
# public provider catalogue with model counts
async def provider_catalogue(db: Session, response: Response) -> list[ProviderCatalogueResponse]:
    response.headers["Cache-Control"] = "public, max-age=86400"
    return await provider_service.catalogue(db)


@router.get("")
# provider accounts in a workspace
async def list_providers(
    workspace_id: uuid.UUID,
    auth: Auth,
    db: Session,
) -> list[UserProviderResponse]:
    require_access(auth, str(workspace_id), "view-provider")
    return await provider_service.list_for_workspace(db, workspace_id)


@router.post("/connect", status_code=status.HTTP_201_CREATED)
async def connect_provider(
    payload: ProviderConnectRequest,
    auth: Auth,
    db: Session,
    workspace_id: uuid.UUID,
) -> UserProviderResponse:
    require_access(auth, str(workspace_id), "create-provider")
    await _verify_api_key(payload.provider_key, payload.api_key)

    return await provider_service.create(
        db,
        workspace_id,
        auth.user_id,
        payload.provider_key,
        payload.name,
        payload.api_key,
        actor_id=auth.user_id,
    )


@router.get("/models")
# list models for a provider account or provider key, or read one by model_id
async def read_models(
    auth: Auth,
    db: Session,
    response: Response,
    provider_id: uuid.UUID | None = None,
    provider_key: str | None = None,
    model_id: uuid.UUID | None = None,
) -> Model | list[Model]:
    if provider_id is not None:
        provider = await provider_service.get(db, provider_id)
        if provider is None:
            raise NotFound("provider not found")
        require_access(auth, str(provider.workspace_id), "view-provider")
        provider_key = provider.provider_key
    elif provider_key is not None:
        if get_provider(provider_key) is None:
            raise InvalidProvider(f"unsupported provider {provider_key}")

    response.headers["Vary"] = "Authorization"
    response.headers["Cache-Control"] = "private, max-age=86400"
    if model_id is not None:
        model = await model_service.get(db, model_id)
        if model is None or (provider_key is not None and model.provider_key != provider_key):
            raise NotFound("model not found")
        return model
    if provider_key is None:
        raise AppError("provider_id, provider_key or model_id is required")
    return await model_service.list_for_provider(db, provider_key)


@router.get("/{provider_id}")
# get a single provider account by id
async def read_provider(
    provider_id: uuid.UUID, auth: Auth, db: Session
) -> UserProviderResponse:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "view-provider")
    return await provider_service.get_details(db, provider)


@router.patch("/{provider_id}")
# update a provider account (name or status)
async def update_provider(
    provider_id: uuid.UUID,
    payload: ProviderUpdateRequest,
    auth: Auth,
    db: Session,
) -> UserProviderResponse:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "edit-provider")
    changes = payload.model_dump(exclude_unset=True, exclude_none=True)
    return await provider_service.update(db, provider, changes, actor_id=auth.user_id)


@router.patch("/{provider_id}/api-key")
# change the stored api key after checking it with the provider
async def change_provider_api_key(
    provider_id: uuid.UUID,
    payload: ProviderKeyRequest,
    auth: Auth,
    db: Session,
) -> UserProviderResponse:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "edit-provider")
    await _verify_api_key(provider.provider_key, payload.api_key)
    return await provider_service.update(
        db, provider, {"api_key": payload.api_key}, actor_id=auth.user_id
    )


@router.patch("/{provider_id}/disconnect", status_code=status.HTTP_204_NO_CONTENT)
# disconnect a provider account (clear the stored encrypted api key)
async def disconnect_provider(
    provider_id: uuid.UUID, auth: Auth, db: Session
) -> None:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "edit-provider")
    await provider_service.disconnect(db, provider, actor_id=auth.user_id)


@router.delete("/{provider_id}", status_code=status.HTTP_204_NO_CONTENT)
# delete a provider account
async def delete_provider(provider_id: uuid.UUID, auth: Auth, db: Session) -> None:
    provider = await provider_service.get(db, provider_id)
    if provider is None:
        raise NotFound("provider not found")
    require_access(auth, str(provider.workspace_id), "delete-provider")
    await provider_service.delete(db, provider_id, actor_id=auth.user_id)
