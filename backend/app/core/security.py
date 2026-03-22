"""JWT validation, current-user dependency, and RBAC helpers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict, List, Optional

from fastapi import Depends, Header, Query, WebSocket
from jose import JWTError, jwt
import structlog

from app.core.config import Settings, get_settings
from app.core.exceptions import ForbiddenError, UnauthorizedError

logger = structlog.get_logger(__name__)


# ── Token helpers ────────────────────────────────────────────────────────

def create_access_token(
    data: Dict[str, Any],
    settings: Settings | None = None,
    expires_delta: timedelta | None = None,
) -> str:
    """Create a signed JWT access token."""
    _settings = settings or get_settings()
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=_settings.JWT_EXPIRY_MINUTES))
    to_encode["exp"] = expire
    to_encode["type"] = "access"
    return jwt.encode(to_encode, _settings.JWT_SECRET, algorithm=_settings.JWT_ALGORITHM)


def create_refresh_token(
    data: Dict[str, Any],
    settings: Settings | None = None,
) -> str:
    """Create a signed JWT refresh token (7-day expiry)."""
    _settings = settings or get_settings()
    to_encode = data.copy()
    to_encode["exp"] = datetime.now(timezone.utc) + timedelta(days=7)
    to_encode["type"] = "refresh"
    return jwt.encode(to_encode, _settings.JWT_SECRET, algorithm=_settings.JWT_ALGORITHM)


def decode_token(token: str, settings: Settings | None = None) -> Dict[str, Any]:
    """Decode and validate a JWT token. Raises UnauthorizedError on failure."""
    _settings = settings or get_settings()
    try:
        payload = jwt.decode(token, _settings.JWT_SECRET, algorithms=[_settings.JWT_ALGORITHM])
        return payload
    except JWTError as exc:
        raise UnauthorizedError(f"Invalid token: {exc}")


# ── Current user model ──────────────────────────────────────────────────

class CurrentUser:
    """Lightweight user context extracted from JWT."""

    def __init__(
        self,
        id: str,
        email: str,
        role: str,
        organization_id: str,
        display_name: str = "",
    ) -> None:
        self.id = id
        self.email = email
        self.role = role
        self.organization_id = organization_id
        self.display_name = display_name

    def has_role(self, *roles: str) -> bool:
        return self.role in roles

    def __repr__(self) -> str:
        return f"CurrentUser(id={self.id}, email={self.email}, role={self.role})"


# ── Dependencies ─────────────────────────────────────────────────────────

def _extract_bearer_token(authorization: Optional[str]) -> str:
    """Extract the JWT from the Authorization header."""
    if not authorization:
        raise UnauthorizedError("Missing Authorization header")
    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise UnauthorizedError("Invalid Authorization header format")
    return parts[1]


async def get_current_user(
    authorization: Optional[str] = Header(None, alias="Authorization"),
    settings: Settings = Depends(get_settings),
) -> CurrentUser:
    """FastAPI dependency: extract and validate the current user from JWT."""
    token = _extract_bearer_token(authorization)
    payload = decode_token(token, settings)

    user_id = payload.get("sub")
    email = payload.get("email", "")
    role = payload.get("role", "member")
    organization_id = payload.get("organization_id", "")
    display_name = payload.get("display_name", "")

    if not user_id or not organization_id:
        raise UnauthorizedError("Token missing required claims")

    return CurrentUser(
        id=user_id,
        email=email,
        role=role,
        organization_id=organization_id,
        display_name=display_name,
    )


async def get_ws_user(
    websocket: WebSocket,
    token: Optional[str] = Query(None),
) -> CurrentUser:
    """Extract the current user from a WebSocket query param token."""
    if not token:
        await websocket.close(code=4001, reason="Missing token")
        raise UnauthorizedError("Missing token query parameter")

    settings = get_settings()
    payload = decode_token(token, settings)

    user_id = payload.get("sub")
    email = payload.get("email", "")
    role = payload.get("role", "member")
    organization_id = payload.get("organization_id", "")
    display_name = payload.get("display_name", "")

    if not user_id or not organization_id:
        await websocket.close(code=4001, reason="Invalid token")
        raise UnauthorizedError("Token missing required claims")

    return CurrentUser(
        id=user_id,
        email=email,
        role=role,
        organization_id=organization_id,
        display_name=display_name,
    )


def require_role(*allowed_roles: str) -> Callable[..., CurrentUser]:
    """Dependency factory: returns a dependency that enforces role membership."""

    async def _check(user: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if not user.has_role(*allowed_roles):
            raise ForbiddenError(
                f"Role '{user.role}' not in allowed roles: {', '.join(allowed_roles)}"
            )
        return user

    return _check
