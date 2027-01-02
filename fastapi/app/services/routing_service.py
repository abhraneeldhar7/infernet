import json
import math
import uuid
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import entity
from app.providers.providers import get_provider
from app.services.model_service import model_service
from app.services.provider_service import provider_service


class RouteError(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message


@dataclass(frozen=True)
class InferenceTarget:
    provider: entity.UserProvider
    model: entity.Model


def is_free_model(model: entity.Model) -> bool:
    return model.input_per_1m == 0 and model.output_per_1m == 0


def _content_chars(content: object) -> tuple[int, int]:
    if isinstance(content, str):
        return len(content), 0
    if not isinstance(content, list):
        return len(json.dumps(content, default=str)), 0

    chars = 0
    images = 0
    for part in content:
        if not isinstance(part, dict):
            chars += len(str(part))
            continue
        part_type = part.get("type")
        if part_type in ("text", "input_text"):
            chars += len(str(part.get("text", "")))
        elif part_type in ("image_url", "input_image", "image"):
            images += 1
        else:
            chars += len(json.dumps(part, default=str))
    return chars, images


def _required_context_tokens(body: dict) -> int:
    chars = 0
    images = 0
    message_count = 0
    for message in body.get("messages") or []:
        if not isinstance(message, dict):
            continue
        message_count += 1
        message_chars, message_images = _content_chars(message.get("content"))
        chars += message_chars
        images += message_images

    if body.get("tools"):
        chars += len(json.dumps(body["tools"], default=str))
    if body.get("response_format"):
        chars += len(json.dumps(body["response_format"], default=str))

    requested_output = 0
    for key in ("max_completion_tokens", "max_tokens"):
        try:
            requested_output = max(requested_output, int(body.get(key) or 0))
        except (TypeError, ValueError):
            continue

    estimate = (
        math.ceil(chars / 3)
        + message_count * 4
        + images * 1000
        + requested_output
    )
    return max(1, math.ceil(estimate * 1.1))


def _fits(model: entity.Model, required_tokens: int) -> bool:
    return model.context_window is None or model.context_window >= required_tokens


def _provider_default_model(provider: entity.UserProvider) -> str | None:
    info = get_provider(provider.provider_key)
    return info.default_model if info is not None else None


def _requested_model(body: dict) -> str | None:
    value = body.get("model")
    if not isinstance(value, str):
        return None
    value = value.strip()
    if not value or value == "auto":
        return None
    return value


async def _eligible_providers(
    db: AsyncSession,
    card: entity.Card,
) -> list[entity.UserProvider]:
    allowed_ids = list(dict.fromkeys(card.allowed_provider_ids or []))
    if not allowed_ids:
        raise RouteError(503, "no_allowed_providers", "card has no allowed providers")

    providers: list[entity.UserProvider] = []
    for provider_id in allowed_ids:
        provider = await provider_service.get(db, provider_id)
        if (
            provider is None
            or provider.workspace_id != card.workspace_id
            or provider.status != entity.ProviderStatus.ENABLED
            or provider.encrypted_key is None
            or get_provider(provider.provider_key) is None
        ):
            continue
        providers.append(provider)
    if not providers:
        raise RouteError(503, "no_allowed_providers", "card has no enabled allowed providers")
    return providers


async def _models_by_provider_key(
    db: AsyncSession,
    providers: list[entity.UserProvider],
) -> dict[str, list[entity.Model]]:
    keys = list(dict.fromkeys(provider.provider_key for provider in providers))
    models: dict[str, list[entity.Model]] = {key: [] for key in keys}
    for key in keys:
        rows = await model_service.list_for_provider(db, key)
        models[key] = sorted(
            [
                row
                for row in rows
                if not row.is_deprecated and row.model_type == "chat"
            ],
            key=lambda model: model.model_key,
        )
    return models


def _dedupe(targets: list[InferenceTarget]) -> list[InferenceTarget]:
    seen: set[tuple[uuid.UUID, uuid.UUID]] = set()
    unique: list[InferenceTarget] = []
    for target in targets:
        key = (target.provider.provider_id, target.model.model_id)
        if key in seen:
            continue
        seen.add(key)
        unique.append(target)
    return unique


def _prioritize_requested(
    targets: list[InferenceTarget], requested_model: str | None
) -> list[InferenceTarget]:
    if not requested_model:
        return targets
    matched = [target for target in targets if target.model.model_key == requested_model]
    if not matched:
        return targets
    rest = [target for target in targets if target.model.model_key != requested_model]
    return _dedupe(matched + rest)


def _ordered_targets(
    providers: list[entity.UserProvider],
    models: dict[str, list[entity.Model]],
    required_tokens: int,
    model_filter,
) -> list[InferenceTarget]:
    defaults: list[InferenceTarget] = []
    for provider in providers:
        default_model = _provider_default_model(provider)
        if not default_model:
            continue
        model = next(
            (
                item
                for item in models[provider.provider_key]
                if item.model_key == default_model
                and model_filter(item)
                and _fits(item, required_tokens)
            ),
            None,
        )
        if model is not None:
            defaults.append(InferenceTarget(provider=provider, model=model))

    remaining: list[InferenceTarget] = []
    for provider in providers:
        remaining.extend(
            InferenceTarget(provider=provider, model=model)
            for model in models[provider.provider_key]
            if model_filter(model) and _fits(model, required_tokens)
        )
    return _dedupe(defaults + remaining)


def _auto_targets(
    providers: list[entity.UserProvider],
    models: dict[str, list[entity.Model]],
    required_tokens: int,
    requested_model: str | None,
) -> list[InferenceTarget]:
    targets = _ordered_targets(providers, models, required_tokens, lambda _: True)
    if not targets:
        has_models = any(models[provider.provider_key] for provider in providers)
        if has_models:
            raise RouteError(400, "context_length_exceeded", "no model context is large enough")
        raise RouteError(503, "no_model_available", "no model is available for this card")
    return _prioritize_requested(targets, requested_model)


def _free_targets(
    providers: list[entity.UserProvider],
    models: dict[str, list[entity.Model]],
    required_tokens: int,
    requested_model: str | None,
) -> list[InferenceTarget]:
    targets = _ordered_targets(
        providers, models, required_tokens, is_free_model
    )
    if not targets:
        has_free = any(
            is_free_model(model)
            for provider in providers
            for model in models[provider.provider_key]
        )
        if has_free:
            raise RouteError(400, "context_length_exceeded", "no free model context is large enough")
        raise RouteError(503, "no_free_model", "no free model is available for this card")
    return _prioritize_requested(targets, requested_model)


async def _fixed_targets(
    db: AsyncSession,
    card: entity.Card,
    providers: list[entity.UserProvider],
    required_tokens: int,
    requested_model: str | None,
) -> list[InferenceTarget]:
    if not card.fixed_model_ids:
        raise RouteError(400, "fixed_model_required", "fixed mode requires a model")

    targets: list[InferenceTarget] = []
    saw_valid = False
    saw_context_failed = False
    for model_id in card.fixed_model_ids:
        model = await model_service.get(db, model_id)
        if model is None or model.is_deprecated or model.model_type != "chat":
            continue
        saw_valid = True
        matching = [
            provider for provider in providers if provider.provider_key == model.provider_key
        ]
        if not matching:
            continue
        if not _fits(model, required_tokens):
            saw_context_failed = True
            continue
        for provider in matching:
            targets.append(InferenceTarget(provider=provider, model=model))

    ordered = _dedupe(targets)
    if not ordered:
        if saw_valid and saw_context_failed:
            raise RouteError(400, "context_length_exceeded", "fixed model context is too small")
        raise RouteError(503, "fixed_model_unavailable", "fixed model is not available")
    return _prioritize_requested(ordered, requested_model)


async def resolve_targets(
    db: AsyncSession,
    card: entity.Card,
    body: dict,
) -> list[InferenceTarget]:
    providers = await _eligible_providers(db, card)
    required_tokens = _required_context_tokens(body)
    requested_model = _requested_model(body)
    mode = entity.InferenceMode(card.mode)

    if mode == entity.InferenceMode.FIXED:
        return await _fixed_targets(
            db, card, providers, required_tokens, requested_model
        )

    models = await _models_by_provider_key(db, providers)

    if mode == entity.InferenceMode.FREE:
        return _free_targets(providers, models, required_tokens, requested_model)

    return _auto_targets(providers, models, required_tokens, requested_model)
