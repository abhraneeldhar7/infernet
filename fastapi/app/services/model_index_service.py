"""list the models a connected provider account can use and store that index"""
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.providers.base import ProviderError
from app.providers.openai_compatible import OpenAICompatibleAdapter
from app.providers.registry import get_provider
from app.services import model_service, provider_service
from app.services.errors import InvalidProvider, ProviderCallFailed


async def index_provider(db: AsyncSession, provider: dict) -> list[str]:
    """scrape /v1/models with the decrypted key and replace the stored index"""
    info = get_provider(provider["provider_key"])
    api_key = await provider_service.reveal_key(provider)
    provider_id = provider["provider_id"]

    try:
        model_ids = await OpenAICompatibleAdapter(info.base_url).list_models(api_key)
    except ProviderError as exc:
        raise InvalidProvider(f"{info.label} rejected the key: {exc.message}") from exc
    except Exception as exc:  # noqa: BLE001, network faults are reported, not swallowed
        raise ProviderCallFailed(f"{info.label} unreachable: {exc}") from exc

    await model_service.replace_for_provider(db, provider_id, provider["provider_key"], model_ids)
    return sorted(model_ids)


async def index_workspace(db: AsyncSession, workspace_id: uuid.UUID) -> dict[str, list[str]]:
    """every account in the workspace. a broken key does not stop the others."""
    results: dict[str, list[str]] = {}
    for provider in await provider_service.list_for_workspace(db, workspace_id):
        provider_id = str(provider["provider_id"])
        try:
            results[provider_id] = await index_provider(db, provider)
        except (InvalidProvider, ProviderCallFailed):
            results[provider_id] = []
    return results
