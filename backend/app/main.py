"""AlgoVerse FastAPI application entry point and REST API routes."""

from __future__ import annotations

import json
import re
import sqlite3
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, File, HTTPException, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import AliasChoices, BaseModel, ConfigDict, Field

from .auth import (
    create_access_token,
    get_current_user,
    get_optional_user,
    hash_password,
    verify_password,
)
from .benchmarks import DEFAULT_BENCHMARK_SIZES, DistributionType, run_scaling_benchmark
from .database import get_connection, init_db
from .parsers import DataValueType, classify_sequence, coerce_items, parse_uploaded_file

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_VALID_DATA_TYPES: set[str] = {"integer", "decimal", "string"}
_VALID_DISTRIBUTIONS: set[str] = {"random", "presorted", "reverse", "nearly_sorted"}
_MAX_UPLOAD_BYTES = 15 * 1024 * 1024


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="AlgoVerse API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------


class SignupRequest(BaseModel):
    name: str
    email: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class CreateDatasetRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: str
    dataType: str = Field(validation_alias=AliasChoices("dataType", "data_type"))
    items: list[Any]


class CreateRunRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    algorithm: str
    title: str
    dataType: str = Field(validation_alias=AliasChoices("dataType", "data_type"))
    itemCount: int = Field(validation_alias=AliasChoices("itemCount", "item_count"))
    comparisons: int
    swaps: int
    totalUs: float = Field(validation_alias=AliasChoices("totalUs", "total_us"))
    stageTimings: list[dict[str, Any]] = Field(
        default_factory=list,
        validation_alias=AliasChoices("stageTimings", "stage_timings"),
    )
    config: dict[str, Any] = Field(default_factory=dict)


class BenchmarkRunRequest(BaseModel):
    distribution: str = "random"
    sizes: list[int] | None = None


# ---------------------------------------------------------------------------
# Serialization & Ownership Helpers
# ---------------------------------------------------------------------------


def _serialize_dataset(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "userId": row["user_id"],
        "name": row["name"],
        "dataType": row["data_type"],
        "itemCount": row["item_count"],
        "items": json.loads(row["items_json"]),
        "scenarioLabel": row["scenario_label"],
        "inversionCount": row["inversion_count"],
        "createdAt": row["created_at"],
    }


def _serialize_run(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "userId": row["user_id"],
        "algorithm": row["algorithm"],
        "title": row["title"],
        "dataType": row["data_type"],
        "itemCount": row["item_count"],
        "comparisons": row["comparisons"],
        "swaps": row["swaps"],
        "totalUs": row["total_us"],
        "stageTimings": json.loads(row["stage_timings_json"]),
        "config": json.loads(row["config_json"]),
        "createdAt": row["created_at"],
    }


def _delete_owned_record(
    table: str,
    record_id: int,
    label: str,
    user: dict[str, Any] | None,
) -> dict[str, bool]:
    if table not in {"datasets", "saved_runs"}:
        raise ValueError(f"Unsupported table: {table}")

    with get_connection() as conn:
        row = conn.execute(
            f"SELECT id, user_id FROM {table} WHERE id = ?",
            (record_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"{label} not found",
            )
        if row["user_id"] is not None:
            if user is None:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=f"Authentication required to delete this {label.lower()}",
                )
            if row["user_id"] != user["id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"You do not have permission to delete this {label.lower()}",
                )

        conn.execute(f"DELETE FROM {table} WHERE id = ?", (record_id,))

    return {"deleted": True}


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "algoverse-api"}


# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------


@app.post("/api/auth/signup", status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest) -> dict[str, Any]:
    name = payload.name.strip()
    email = payload.email.strip().lower()
    password = payload.password

    if not name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Name is required")
    if not _EMAIL_RE.match(email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Valid email is required")
    if len(password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters",
        )

    password_hash = hash_password(password)
    created_at = _utc_now_iso()

    try:
        with get_connection() as conn:
            cursor = conn.execute(
                """
                INSERT INTO users (name, email, password_hash, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (name, email, password_hash, created_at),
            )
            user_id = int(cursor.lastrowid)
    except sqlite3.IntegrityError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from exc

    token = create_access_token(user_id=user_id, email=email, name=name)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "name": name,
            "email": email,
        },
    }


@app.post("/api/auth/login")
def login(payload: LoginRequest) -> dict[str, Any]:
    email = payload.email.strip().lower()
    password = payload.password

    if not email or not password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    with get_connection() as conn:
        row = conn.execute(
            "SELECT id, name, email, password_hash FROM users WHERE email = ?",
            (email,),
        ).fetchone()

    if row is None or not verify_password(password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = create_access_token(user_id=row["id"], email=row["email"], name=row["name"])
    return {
        "token": token,
        "user": {
            "id": row["id"],
            "name": row["name"],
            "email": row["email"],
        },
    }


@app.get("/api/auth/me")
def get_me(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
        }
    }


# ---------------------------------------------------------------------------
# Datasets (Parse & Persistence)
# ---------------------------------------------------------------------------


@app.post("/api/datasets/parse")
async def parse_dataset_file(file: UploadFile = File(...)) -> dict[str, Any]:
    content = await file.read()
    if len(content) > _MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file exceeds 15 MB limit",
        )

    try:
        return parse_uploaded_file(file.filename or "upload.txt", content)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@app.get("/api/datasets")
def list_datasets(user: dict[str, Any] | None = Depends(get_optional_user)) -> dict[str, Any]:
    with get_connection() as conn:
        if user is not None:
            rows = conn.execute(
                "SELECT * FROM datasets WHERE user_id = ? ORDER BY id DESC",
                (user["id"],),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM datasets WHERE user_id IS NULL ORDER BY id DESC"
            ).fetchall()

    return {"datasets": [_serialize_dataset(row) for row in rows]}


@app.post("/api/datasets", status_code=status.HTTP_201_CREATED)
def create_dataset(
    payload: CreateDatasetRequest,
    user: dict[str, Any] | None = Depends(get_optional_user),
) -> dict[str, Any]:
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Dataset name is required")

    data_type = payload.dataType.strip().lower()
    if data_type not in _VALID_DATA_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="dataType must be one of: integer, decimal, string",
        )

    if not payload.items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Dataset items list must not be empty",
        )

    typed_data_type: DataValueType = data_type  # type: ignore[assignment]
    coerced = coerce_items(payload.items, typed_data_type)
    if len(coerced) != len(payload.items):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"All items must be valid {data_type} values",
        )

    classification = classify_sequence(coerced, typed_data_type)
    created_at = _utc_now_iso()
    user_id = user["id"] if user is not None else None

    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO datasets (
                user_id, name, data_type, item_count, items_json,
                scenario_label, inversion_count, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                name,
                data_type,
                len(coerced),
                json.dumps(coerced),
                classification["scenario_label"],
                classification["inversion_count"],
                created_at,
            ),
        )
        dataset_id = int(cursor.lastrowid)
        row = conn.execute("SELECT * FROM datasets WHERE id = ?", (dataset_id,)).fetchone()

    return {"dataset": _serialize_dataset(row)}


@app.delete("/api/datasets/{dataset_id}")
def delete_dataset(
    dataset_id: int,
    user: dict[str, Any] | None = Depends(get_optional_user),
) -> dict[str, bool]:
    return _delete_owned_record("datasets", dataset_id, "Dataset", user)


# ---------------------------------------------------------------------------
# Saved Runs
# ---------------------------------------------------------------------------


@app.get("/api/runs")
def list_runs(user: dict[str, Any] | None = Depends(get_optional_user)) -> dict[str, Any]:
    with get_connection() as conn:
        if user is not None:
            rows = conn.execute(
                "SELECT * FROM saved_runs WHERE user_id = ? ORDER BY id DESC",
                (user["id"],),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM saved_runs WHERE user_id IS NULL ORDER BY id DESC"
            ).fetchall()

    return {"runs": [_serialize_run(row) for row in rows]}


@app.post("/api/runs", status_code=status.HTTP_201_CREATED)
def create_run(
    payload: CreateRunRequest,
    user: dict[str, Any] | None = Depends(get_optional_user),
) -> dict[str, Any]:
    algorithm = payload.algorithm.strip()
    title = payload.title.strip()
    data_type = payload.dataType.strip().lower()

    if not algorithm:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Algorithm is required")
    if not title:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Title is required")
    if data_type not in _VALID_DATA_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="dataType must be one of: integer, decimal, string",
        )
    if payload.itemCount < 0 or payload.comparisons < 0 or payload.swaps < 0 or payload.totalUs < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Metrics must be non-negative",
        )

    created_at = _utc_now_iso()
    user_id = user["id"] if user is not None else None

    with get_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO saved_runs (
                user_id, algorithm, title, data_type, item_count,
                comparisons, swaps, total_us, stage_timings_json, config_json, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                algorithm,
                title,
                data_type,
                payload.itemCount,
                payload.comparisons,
                payload.swaps,
                float(payload.totalUs),
                json.dumps(payload.stageTimings),
                json.dumps(payload.config),
                created_at,
            ),
        )
        run_id = int(cursor.lastrowid)
        row = conn.execute("SELECT * FROM saved_runs WHERE id = ?", (run_id,)).fetchone()

    return {"run": _serialize_run(row)}


@app.delete("/api/runs/{run_id}")
def delete_run(
    run_id: int,
    user: dict[str, Any] | None = Depends(get_optional_user),
) -> dict[str, bool]:
    return _delete_owned_record("saved_runs", run_id, "Run", user)


# ---------------------------------------------------------------------------
# Native Scaling Benchmarks
# ---------------------------------------------------------------------------


@app.post("/api/benchmarks/run")
def run_benchmarks(payload: BenchmarkRunRequest) -> dict[str, Any]:
    distribution = payload.distribution.strip().lower()
    if distribution not in _VALID_DISTRIBUTIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="distribution must be one of: random, presorted, reverse, nearly_sorted",
        )

    if payload.sizes is None:
        sizes = list(DEFAULT_BENCHMARK_SIZES)
    else:
        if not payload.sizes or len(payload.sizes) > 25:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="sizes must contain between 1 and 25 entries",
            )
        if any(s < 1 or s > 100_000 for s in payload.sizes):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Each benchmark size must be between 1 and 100000",
            )
        sizes = payload.sizes

    typed_dist: DistributionType = distribution  # type: ignore[assignment]
    points = run_scaling_benchmark(distribution=typed_dist, sizes=sizes)
    return {
        "distribution": distribution,
        "points": points,
    }
