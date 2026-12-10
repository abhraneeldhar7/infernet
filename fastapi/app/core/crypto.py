"""secret handling

provider keys must be readable again, so fernet encrypts them.
card keys are only ever checked, so a keyed hmac is enough and the database
stays useless without env.

nothing here knows about postgres. values are plain strings in and out.
"""
import hmac
from hashlib import sha256
from secrets import token_hex

from cryptography.fernet import Fernet, InvalidToken, MultiFernet


class UnreadableSecret(Exception):
    """the stored ciphertext cannot be opened with the current env keys"""


class SecretCipher:
    """fernet wrapper. accepts a comma separated key list so a key can be rotated:
    the first key encrypts, every key decrypts."""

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
    """keyed hmac of the full card key. deterministic, so lookup is one indexed read
    and the stored hash is useless without CARD_KEY_SECRET."""

    PREFIX = "obk_"

    def __init__(self, secret: str) -> None:
        if not secret:
            raise ValueError("CARD_KEY_SECRET is empty")
        self._key = secret.encode()

    def generate(self) -> str:
        return f"{self.PREFIX}{token_hex(24)}"

    def hash(self, raw_key: str) -> str:
        return hmac.new(self._key, raw_key.encode(), sha256).hexdigest()

    def matches(self, raw_key: str, stored_hash: str) -> bool:
        return hmac.compare_digest(self.hash(raw_key), stored_hash)
