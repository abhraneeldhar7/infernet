import hmac
from functools import lru_cache
from hashlib import sha256
from secrets import token_hex

from cryptography.fernet import Fernet, InvalidToken, MultiFernet

from app.core.config import get_settings


class UnreadableSecret(Exception):
    """the stored ciphertext cannot be opened with the current env keys"""


class SecretCipher:
    """for the user's personal providers api keys right?"""

    def __init__(self, raw: str) -> None:
        keys = [key.strip() for key in raw.split(",") if key.strip()]
        if not keys:
            raise ValueError("APP_ENCRYPTION_KEY is empty")
        self._cipher = MultiFernet([Fernet(key.encode()) for key in keys])

    def encrypt(self, plaintext: str) -> str:
        return self._cipher.encrypt(plaintext.encode()).decode()

    def decrypt(self, ciphertext: str) -> str:
        try:
            return self._cipher.decrypt(ciphertext.encode()).decode()
        except InvalidToken as exc:
            raise UnreadableSecret() from exc


class CardKeyHasher:
    """for access card vitrual keys"""

    PREFIX = "inf_"

    def __init__(self, secret: str) -> None:
        if not secret:
            raise ValueError("CARD_KEY_SECRET is empty")
        self._key = secret.encode()

    def generate(self) -> str:
        return f"{self.PREFIX}{token_hex(24)}"

    def hash(self, raw_key: str) -> str:
        return hmac.new(self._key, raw_key.encode(), sha256).hexdigest()


@lru_cache
def cipher() -> SecretCipher:
    return SecretCipher(get_settings().APP_ENCRYPTION_KEY)


@lru_cache
def card_keys() -> CardKeyHasher:
    return CardKeyHasher(get_settings().CARD_KEY_SECRET)
