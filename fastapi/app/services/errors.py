from app.providers.openai_compatible import ProviderError


class AppError(Exception):
    status = 400

    def __init__(self, message: str) -> None:
        super().__init__(message)
        self.message = message


class NotFound(AppError):
    status = 404


class Conflict(AppError):
    status = 409


class InvalidProvider(AppError):
    status = 400


class ProviderCallFailed(AppError):
    status = 502


__all__ = [
    "AppError",
    "Conflict",
    "InvalidProvider",
    "NotFound",
    "ProviderCallFailed",
    "ProviderError",
]
