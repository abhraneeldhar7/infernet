"""shared singletons built once from env"""
from functools import lru_cache

from app.core.config import get_settings
from app.core.crypto import CardKeyHasher, SecretCipher


@lru_cache
def cipher() -> SecretCipher:
    return SecretCipher(get_settings().APP_ENCRYPTION_KEY)


@lru_cache
def card_keys() -> CardKeyHasher:
    return CardKeyHasher(get_settings().CARD_KEY_SECRET)
