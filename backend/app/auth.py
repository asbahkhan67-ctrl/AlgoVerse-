"""Password hashing, signed HMAC-SHA256 bearer tokens, and FastAPI auth dependencies."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .database import get_connection

_PBKDF2_ITERATIONS = 120_000
_DEFAULT_TOKEN_TTL_SECONDS = 7 * 24 * 3600
_DEFAULT_SECRET_KEY = "algoverse-dev-secret-key-change-in-production"

_bearer_scheme = HTTPBearer(auto_error=False)


def _get_secret_key() -> bytes:
    """Return the active HMAC signing secret from ALGOVERSE_SECRET_KEY."""
    secret = os.environ.get("ALGOVERSE_SECRET_KEY") or _DEFAULT_SECRET_KEY
    return secret.encode("utf-8")


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(segment: str) -> bytes:
    padding = "=" * (-len(segment) % 4)
    return base64.urlsafe_b64decode(segment + padding)


def hash_password(password: str) -> str:
    """Hash a password with PBKDF2-SHA256 and a random 16-byte hex salt."""
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        _PBKDF2_ITERATIONS,
    ).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored salt$digest string."""
    parts = stored_hash.split("$", 1)
    if len(parts) != 2 or not parts[0] or not parts[1]:
        return False
    salt, expected_digest = parts
    candidate_digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        _PBKDF2_ITERATIONS,
    ).hex()
    return hmac.compare_digest(candidate_digest, expected_digest)


def create_access_token(
    user_id: int,
    email: str,
    name: str,
    ttl_seconds: int = _DEFAULT_TOKEN_TTL_SECONDS,
) -> str:
    """Create a signed HMAC-SHA256 bearer token containing user identity and expiry."""
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user_id,
        "email": email,
        "name": name,
        "exp": int(time.time()) + ttl_seconds,
    }
    header_b64 = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    signature = hmac.new(_get_secret_key(), signing_input, hashlib.sha256).digest()
    sig_b64 = _b64url_encode(signature)
    return f"{header_b64}.{payload_b64}.{sig_b64}"


def decode_access_token(token: str) -> dict[str, Any]:
    """Validate and decode an HMAC-SHA256 bearer token, raising ValueError on failure."""
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Malformed bearer token")

    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = hmac.new(_get_secret_key(), signing_input, hashlib.sha256).digest()

    try:
        actual_sig = _b64url_decode(sig_b64)
        header = json.loads(_b64url_decode(header_b64).decode("utf-8"))
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    except Exception as exc:
        raise ValueError("Invalid token encoding") from exc

    if not hmac.compare_digest(actual_sig, expected_sig):
        raise ValueError("Invalid token signature")

    if not isinstance(header, dict) or header.get("alg") != "HS256":
        raise ValueError("Unsupported token algorithm")

    if not isinstance(payload, dict) or "sub" not in payload or "exp" not in payload:
        raise ValueError("Missing required token claims")

    if not isinstance(payload["exp"], (int, float)) or time.time() >= float(payload["exp"]):
        raise ValueError("Token has expired")

    return payload


def _resolve_user_from_credentials(
    credentials: HTTPAuthorizationCredentials | None,
) -> dict[str, Any] | None:
    if credentials is None or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        return None

    payload = decode_access_token(credentials.credentials)
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError) as exc:
        raise ValueError("Invalid subject claim") from exc

    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, email, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()

    if row is None:
        raise ValueError("Authenticated user no longer exists")

    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "created_at": row["created_at"],
    }


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> dict[str, Any]:
    """Require a valid bearer token and return the authenticated user record."""
    try:
        user = _resolve_user_from_credentials(credentials)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> dict[str, Any] | None:
    """Return the authenticated user if a valid bearer token is provided, else None."""
    try:
        return _resolve_user_from_credentials(credentials)
    except ValueError:
        return None
