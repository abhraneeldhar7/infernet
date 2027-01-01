from __future__ import annotations

from typing import TYPE_CHECKING

from app.core import entity

if TYPE_CHECKING:
    from app.services.provider_service import ProviderCatalogueResponse


class StaticData:
    def __init__(self) -> None:
        self._models_all: list[entity.Model] | None = None
        self._models_by_provider: dict[str, list[entity.Model]] = {}
        self._provider_catalog: list[ProviderCatalogueResponse] | None = None

    def get_models_all(self) -> list[entity.Model] | None:
        return self._models_all

    def set_models_all(self, models: list[entity.Model]) -> None:
        self._models_all = models

    def get_models_for_provider(self, provider_key: str) -> list[entity.Model] | None:
        return self._models_by_provider.get(provider_key)

    def set_models_for_provider(self, provider_key: str, models: list[entity.Model]) -> None:
        self._models_by_provider[provider_key] = models

    def set_models_by_provider(self, models_by_provider: dict[str, list[entity.Model]]) -> None:
        self._models_by_provider = models_by_provider

    def get_provider_catalog(self) -> list[ProviderCatalogueResponse] | None:
        return self._provider_catalog

    def set_provider_catalog(self, catalog: list[ProviderCatalogueResponse]) -> None:
        self._provider_catalog = catalog


static_data = StaticData()
