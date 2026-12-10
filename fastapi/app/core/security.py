"""clerk session token verification

tokens are verified against the instance jwks url. pyjwt caches the fetched
keys in memory, so this is one network call on a cold start and a signature
check per request after that.

no pinned public key. a copy of the instance key saved in config goes stale on
the first clerk key rotation and locks everyone out until someone notices, so
the jwks url is the only source. if clerk is unreachable on a cold start the
request fails closed with a 401.
"""
from datetime import datetime, timezone

import jwt

from app.core.config import get_settings

ALGORITHMS = ["RS256"]
LEEWAY_SECONDS = 5


class AuthError(Exception):
    """token missing, malformed, expired or signed by someone else"""


_jwks_client: jwt.PyJWKClient | None = None


def _client() -> jwt.PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        _jwks_client = jwt.PyJWKClient(get_settings().CLERK_JWKS_URL)
    return _jwks_client


def _decode(token: str) -> dict:
    try:
        key = _client().get_signing_key_from_jwt(token)
        return jwt.decode(token, key.key, algorithms=ALGORITHMS)
    except jwt.PyJWKClientError as exc:
        raise AuthError(f"cannot fetch signing keys: {exc}") from exc
    except jwt.PyJWTError as exc:
        raise AuthError(str(exc)) from exc


def verify_session_token(authorization: str | None) -> dict:
    """returns the token claims. raises AuthError when it cannot be trusted."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise AuthError("missing bearer token")
    claims = _decode(authorization.split(" ", 1)[1].strip())

    subject = claims.get("sub")
    if not subject:
        raise AuthError("token has no sub")
    if "exp" not in claims:
        raise AuthError("token has no exp")
    if int(claims["exp"]) < datetime.now(timezone.utc).timestamp() - LEEWAY_SECONDS:
        raise AuthError("token expired")
    if "nbf" in claims and int(claims["nbf"]) > datetime.now(timezone.utc).timestamp() + LEEWAY_SECONDS:
        raise AuthError("token not yet valid")
    return claims
