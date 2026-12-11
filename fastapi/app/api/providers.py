"""provider account routes"""
import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import CurrentUser, get_current_user, require_delete, require_edit, require_write, require_workspace
from app.core.database import get_db
from app.schemas.entities import (
    ModelOut,
    ProviderCatalogItem,
    ProviderCreate,
    ProviderCreateOut,
    ProviderOut,
    ProviderUpdate,
    Reply,
)
from app.services import model_index_service, model_service, provider_service
from app.services.audit_service import audit_service
from app.services.errors import AppError, InvalidProvider

router = APIRouter(prefix="/workspaces/{workspace_id}/providers", tags=["providers"])


@router.get("/catalog", response_model=list[ProviderCatalogItem])
async def list_provider_catalog() -> list[dict]:
    """every openai compatible endpoint we can connect to"""
    return provider_service.available()


@router.get("", response_model=list[ProviderOut])
async def list_providers(
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    return await provider_service.list_for_workspace(db, workspace_id)


@router.post("", response_model=ProviderCreateOut, status_code=201)
async def create_provider(
    payload: ProviderCreate,
    workspace_id: uuid.UUID = Depends(require_write),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """store the key encrypted, then index the models it can reach"""
    provider = await provider_service.create(db, workspace_id, payload.provider_key, payload.api_key, payload.name)
    try:
        model_ids = await model_index_service.index_provider(db, provider)
    except AppError:
        await provider_service.delete(db, provider["provider_id"])
        raise
    await audit_service.write(
        db,
        workspace_id=workspace_id,
        entity_type="provider",
        entity_id=provider["provider_id"],
        action="created",
        actor_id=current_user.user_id,
        changes={"provider_key": payload.provider_key, "name": payload.name},
    )
    return {"provider": provider, "models_indexed": len(model_ids)}


@router.get("/{provider_id}", response_model=ProviderOut)
async def read_provider(
    provider_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await provider_service.require_owned(db, workspace_id, provider_id)


@router.patch("/{provider_id}", response_model=ProviderOut)
async def update_provider(
    provider_id: uuid.UUID,
    payload: ProviderUpdate,
    workspace_id: uuid.UUID = Depends(require_edit),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    await provider_service.require_owned(db, workspace_id, provider_id)
    provider = await provider_service.update(db, provider_id, payload.name, payload.api_key)
    if payload.api_key:
        await model_index_service.index_provider(db, provider)
    await audit_service.write(
        db,
        workspace_id=workspace_id,
        entity_type="provider",
        entity_id=provider_id,
        action="updated",
        actor_id=current_user.user_id,
        changes={"name": payload.name, "key_rotated": bool(payload.api_key)},
    )
    return provider


@router.delete("/{provider_id}", response_model=Reply)
async def delete_provider(
    provider_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_delete),
    current_user: CurrentUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> Reply:
    """cards and indexed models go with it through the foreign key cascade"""
    provider = await provider_service.require_owned(db, workspace_id, provider_id)
    await provider_service.delete(db, provider_id)
    await audit_service.write(
        db,
        workspace_id=workspace_id,
        entity_type="provider",
        entity_id=provider_id,
        action="deleted",
        actor_id=current_user.user_id,
        changes={"provider_key": provider["provider_key"], "name": provider["name"]},
    )
    return Reply(detail="provider deleted")


@router.post("/{provider_id}/refresh", response_model=list[ModelOut])
async def refresh_provider_models(
    provider_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    provider = await provider_service.require_owned(db, workspace_id, provider_id)
    try:
        await model_index_service.index_provider(db, provider)
    except InvalidProvider:
        raise
    return await model_service.list_for_provider(db, provider_id)


@router.get("/{provider_id}/models", response_model=list[ModelOut])
async def list_provider_models(
    provider_id: uuid.UUID,
    workspace_id: uuid.UUID = Depends(require_workspace),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    await provider_service.require_owned(db, workspace_id, provider_id)
    return await model_service.list_for_provider(db, provider_id)
