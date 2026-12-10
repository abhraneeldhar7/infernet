"""route protection middleware

explicit route lists, so a new router is never silently public. the middleware
rejects a request before the endpoint runs, endpoints still check ownership
again in app/api/deps.py. gateway routes are listed as the one exception.
"""
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

PUBLIC_PREFIXES: tuple[str, ...] = (
    "/healthz",
    "/ping",
    "/docs",
    "/redoc",
    "/openapi.json",
    "/webhooks",
    "/v1",
)

PUBLIC_EXACT: tuple[str, ...] = ("/",)


def _is_public(path: str) -> bool:
    if path in PUBLIC_EXACT:
        return True
    return any(path == prefix or path.startswith(prefix + "/") for prefix in PUBLIC_PREFIXES)


class RouteGuard(BaseHTTPMiddleware):
    """any non public route must carry a bearer token. token validity is checked
    by get_current_user, this only makes the surface explicit."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if request.method == "OPTIONS" or _is_public(request.url.path):
            return await call_next(request)

        if not request.headers.get("authorization"):
            return JSONResponse(
                status_code=status.HTTP_401_UNAUTHORIZED,
                content={"detail": "authentication required"},
                headers={"WWW-Authenticate": "Bearer"},
            )
        return await call_next(request)


def install(app: FastAPI) -> None:
    app.add_middleware(RouteGuard)
