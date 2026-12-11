import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.entities import UserProvider
from app.providers.base import ProviderError
from app.providers.openai_compatible import OpenAICompatibleAdapter
from app.providers.registry import get_provider
from app.services import model_service, provider_service
from app.services.errors import InvalidProvider, ProviderCallFailed


async def index_provider(db: AsyncSession, provider: UserProvider) -> list[str]:
    info = get_provider(provider.provider_key)
    api_key = provider_service.reveal_key(provider)

    try:
        records = await OpenAICompatibleAdapter(info.base_url).list_models(api_key)
    except ProviderError as exc:
        if exc.status in (401, 403):
            raise InvalidProvider(f"{info.label} rejected the key: {exc.message}") from exc
        raise ProviderCallFailed(f"{info.label} rejected the request: {exc.message}") from exc

    await model_service.replace_for_provider(db, provider.provider_id, provider.provider_key, records)
    return sorted(record["model_id"] for record in records)


async def index_workspace(db: AsyncSession, workspace_id: uuid.UUID) -> dict[str, list[str]]:
    results: dict[str, list[str]] = {}
    for provider in await provider_service.list_for_workspace(db, workspace_id):
        try:
            results[str(provider.provider_id)] = await index_provider(db, provider)
        except (InvalidProvider, ProviderCallFailed):
            results[str(provider.provider_id)] = []
    return results
