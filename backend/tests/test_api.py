"""End-to-end API tests for the AlgoVerse FastAPI + SQLite backend."""

from __future__ import annotations

import io
import os
import sys
import time
from pathlib import Path

import openpyxl
import pytest
from fastapi.testclient import TestClient

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.auth import create_access_token
from app.main import app
from app.parsers import classify_sequence, count_inversions


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "test_algoverse.db"
    monkeypatch.setenv("ALGOVERSE_DB_PATH", str(db_file))
    monkeypatch.setenv("ALGOVERSE_SECRET_KEY", "test-secret-key")
    with TestClient(app) as test_client:
        yield test_client


def _signup_and_token(client: TestClient, name: str, email: str, password: str = "secret123") -> tuple[dict, str]:
    resp = client.post(
        "/api/auth/signup",
        json={"name": name, "email": email, "password": password},
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return data["user"], data["token"]


def test_health_check(client: TestClient) -> None:
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok", "service": "algoverse-api"}


def test_auth_signup_login_me_and_errors(client: TestClient) -> None:
    # Short password -> 400
    bad_pw = client.post(
        "/api/auth/signup",
        json={"name": "Ayesha", "email": "ayesha@example.com", "password": "123"},
    )
    assert bad_pw.status_code == 400

    # Invalid email -> 400
    bad_email = client.post(
        "/api/auth/signup",
        json={"name": "Ayesha", "email": "not-an-email", "password": "password123"},
    )
    assert bad_email.status_code == 400

    # Valid signup -> 201
    user, token = _signup_and_token(client, "Ayesha", "Ayesha@Example.com", "strongpass")
    assert user["name"] == "Ayesha"
    assert user["email"] == "ayesha@example.com"
    assert isinstance(user["id"], int)
    assert token

    # Duplicate email -> 409
    dup = client.post(
        "/api/auth/signup",
        json={"name": "Ayesha Two", "email": "ayesha@example.com", "password": "anotherpass"},
    )
    assert dup.status_code == 409

    # Wrong password -> 401
    wrong_pw = client.post(
        "/api/auth/login",
        json={"email": "ayesha@example.com", "password": "wrongpassword"},
    )
    assert wrong_pw.status_code == 401

    # Unknown user -> 401
    unknown = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "strongpass"},
    )
    assert unknown.status_code == 401

    # Valid login -> 200
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "ayesha@example.com", "password": "strongpass"},
    )
    assert login_resp.status_code == 200
    login_data = login_resp.json()
    assert login_data["user"]["email"] == "ayesha@example.com"
    assert login_data["token"]

    # /api/auth/me without token -> 401
    assert client.get("/api/auth/me").status_code == 401

    # /api/auth/me with invalid token -> 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.token.here"}).status_code == 401

    # /api/auth/me with expired token -> 401
    expired_token = create_access_token(
        user_id=user["id"],
        email=user["email"],
        name=user["name"],
        ttl_seconds=-10,
    )
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code == 401

    # /api/auth/me with valid token -> 200
    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {login_data['token']}"})
    assert me_resp.status_code == 200
    assert me_resp.json() == {"user": {"id": user["id"], "name": "Ayesha", "email": "ayesha@example.com"}}


def test_parse_csv_json_and_xlsx_uploads(client: TestClient) -> None:
    # 1. CSV upload
    csv_bytes = b"Student,Score,GPA\nAyesha,88,3.75\nTariq,95,3.92\nBaqi,74,3.21\n"
    csv_resp = client.post(
        "/api/datasets/parse",
        files={"file": ("students.csv", csv_bytes, "text/csv")},
    )
    assert csv_resp.status_code == 200, csv_resp.text
    csv_data = csv_resp.json()
    assert csv_data["fileName"] == "students.csv"
    assert csv_data["format"] == "csv"
    assert csv_data["rowCount"] == 3
    cols = {c["name"]: c for c in csv_data["columns"]}
    assert cols["Student"]["detectedType"] == "string"
    assert cols["Score"]["detectedType"] == "integer"
    assert cols["GPA"]["detectedType"] == "decimal"
    assert cols["GPA"]["sampleValues"] == ["3.75", "3.92", "3.21"]
    assert cols["GPA"]["inversionCount"] == 2
    assert cols["Score"]["rawValues"] == ["88", "95", "74"]

    # 2. JSON upload (presorted Worst-Case Scenario)
    json_bytes = b"[10, 20, 30, 40, 50, 60, 70, 80, 90]"
    json_resp = client.post(
        "/api/datasets/parse",
        files={"file": ("sorted.json", json_bytes, "application/json")},
    )
    assert json_resp.status_code == 200, json_resp.text
    json_data = json_resp.json()
    assert json_data["format"] == "json"
    assert json_data["rowCount"] == 9
    assert json_data["columns"][0]["detectedType"] == "integer"
    assert json_data["columns"][0]["inversionCount"] == 0
    assert json_data["columns"][0]["scenarioLabel"] == "Worst-Case Scenario"

    # 3. In-memory XLSX upload
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Metrics"
    ws.append(["Name", "Rank", "Latency"])
    ws.append(["QuickSort", 50, 1.25])
    ws.append(["HeapSort", 20, 2.10])
    ws.append(["MergeSort", 80, 1.80])
    ws.append(["TimSort", 40, 0.95])
    ws.append(["RadixSort", 70, 0.70])
    xlsx_buffer = io.BytesIO()
    wb.save(xlsx_buffer)
    wb.close()

    xlsx_resp = client.post(
        "/api/datasets/parse",
        files={
            "file": (
                "metrics.xlsx",
                xlsx_buffer.getvalue(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert xlsx_resp.status_code == 200, xlsx_resp.text
    xlsx_data = xlsx_resp.json()
    assert xlsx_data["format"] == "xlsx"
    assert xlsx_data["rowCount"] == 5
    xcols = {c["name"]: c for c in xlsx_data["columns"]}
    assert xcols["Name"]["detectedType"] == "string"
    assert xcols["Rank"]["detectedType"] == "integer"
    assert xcols["Latency"]["detectedType"] == "decimal"
    assert xcols["Rank"]["inversionCount"] == count_inversions([50, 20, 80, 40, 70], "integer")

    # 4. TSV and TXT uploads
    tsv_resp = client.post(
        "/api/datasets/parse",
        files={"file": ("scores.tsv", b"Player\tPoints\nAli\t42\nSara\t99\n", "text/tab-separated-values")},
    )
    assert tsv_resp.status_code == 200, tsv_resp.text
    assert tsv_resp.json()["format"] == "tsv"
    assert [c["detectedType"] for c in tsv_resp.json()["columns"]] == ["string", "integer"]

    txt_resp = client.post(
        "/api/datasets/parse",
        files={"file": ("numbers.txt", b"10 20, 30; 40 50 60", "text/plain")},
    )
    assert txt_resp.status_code == 200, txt_resp.text
    assert txt_resp.json()["format"] == "txt"
    assert txt_resp.json()["rowCount"] == 6
    assert txt_resp.json()["columns"][0]["scenarioLabel"] == "Worst-Case Scenario"

    # 5. Empty upload -> 400
    empty_resp = client.post(
        "/api/datasets/parse",
        files={"file": ("empty.csv", b"   ", "text/csv")},
    )
    assert empty_resp.status_code == 400


def test_classifier_scenarios() -> None:
    assert classify_sequence([10, 20, 30, 40, 50, 60], "integer")["scenario_label"] == "Worst-Case Scenario"
    assert classify_sequence([60, 50, 40, 30, 20, 10], "integer")["scenario_label"] == "Worst-Case Scenario"
    assert classify_sequence([50, 20, 80, 40, 70, 10, 90, 30, 60, 100], "integer")["scenario_label"] == "Best Case"
    assert classify_sequence([22, 68, 14, 83, 41, 95, 19, 54, 76, 33], "integer")["scenario_label"] == "Average Case"


def test_datasets_crud_and_ownership(client: TestClient) -> None:
    # Guest dataset lifecycle
    guest_create = client.post(
        "/api/datasets",
        json={"name": "Guest Presorted", "dataType": "integer", "items": [10, 20, 30, 40, 50]},
    )
    assert guest_create.status_code == 201, guest_create.text
    guest_ds = guest_create.json()["dataset"]
    assert guest_ds["userId"] is None
    assert guest_ds["itemCount"] == 5
    assert guest_ds["scenarioLabel"] == "Worst-Case Scenario"
    assert guest_ds["inversionCount"] == 0

    guest_list = client.get("/api/datasets")
    assert guest_list.status_code == 200
    assert [d["id"] for d in guest_list.json()["datasets"]] == [guest_ds["id"]]

    # User-owned datasets and ownership enforcement
    user_a, token_a = _signup_and_token(client, "User A", "a@example.com")
    user_b, token_b = _signup_and_token(client, "User B", "b@example.com")

    a_create = client.post(
        "/api/datasets",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"name": "User A Decimals", "dataType": "decimal", "items": [3.5, 1.2, 4.8, 2.9]},
    )
    assert a_create.status_code == 201, a_create.text
    a_ds = a_create.json()["dataset"]
    assert a_ds["userId"] == user_a["id"]

    # User A sees own dataset; User B and guest do not
    assert [d["id"] for d in client.get("/api/datasets", headers={"Authorization": f"Bearer {token_a}"}).json()["datasets"]] == [a_ds["id"]]
    assert client.get("/api/datasets", headers={"Authorization": f"Bearer {token_b}"}).json()["datasets"] == []
    assert [d["id"] for d in client.get("/api/datasets").json()["datasets"]] == [guest_ds["id"]]

    # Guest cannot delete User A dataset (401); User B cannot delete User A dataset (403)
    assert client.delete(f"/api/datasets/{a_ds['id']}").status_code == 401
    assert client.delete(f"/api/datasets/{a_ds['id']}", headers={"Authorization": f"Bearer {token_b}"}).status_code == 403

    # User A deletes own dataset -> 200
    del_a = client.delete(f"/api/datasets/{a_ds['id']}", headers={"Authorization": f"Bearer {token_a}"})
    assert del_a.status_code == 200
    assert del_a.json() == {"deleted": True}
    assert client.delete(f"/api/datasets/{a_ds['id']}", headers={"Authorization": f"Bearer {token_a}"}).status_code == 404

    # Guest deletes guest dataset -> 200
    del_guest = client.delete(f"/api/datasets/{guest_ds['id']}")
    assert del_guest.status_code == 200
    assert del_guest.json() == {"deleted": True}


def test_runs_crud_and_ownership(client: TestClient) -> None:
    user_a, token_a = _signup_and_token(client, "Runner A", "runnera@example.com")
    _user_b, token_b = _signup_and_token(client, "Runner B", "runnerb@example.com")

    run_payload = {
        "algorithm": "quicksort-hoare",
        "title": "Slide 7 Quick Sort",
        "dataType": "integer",
        "itemCount": 10,
        "comparisons": 24,
        "swaps": 9,
        "totalUs": 18.4,
        "stageTimings": [{"stageId": "partition-1", "realComputeUs": 6.2}],
        "config": {"pivotStrategy": "leftmost", "scheme": "hoare"},
    }

    # Guest save/list/delete
    guest_run = client.post("/api/runs", json=run_payload)
    assert guest_run.status_code == 201, guest_run.text
    guest_id = guest_run.json()["run"]["id"]
    assert len(client.get("/api/runs").json()["runs"]) == 1
    assert client.delete(f"/api/runs/{guest_id}").json() == {"deleted": True}

    # Authenticated save/list/delete
    a_run_resp = client.post(
        "/api/runs",
        headers={"Authorization": f"Bearer {token_a}"},
        json=run_payload,
    )
    assert a_run_resp.status_code == 201, a_run_resp.text
    a_run = a_run_resp.json()["run"]
    assert a_run["userId"] == user_a["id"]
    assert a_run["stageTimings"] == [{"stageId": "partition-1", "realComputeUs": 6.2}]
    assert a_run["config"] == {"pivotStrategy": "leftmost", "scheme": "hoare"}

    assert len(client.get("/api/runs", headers={"Authorization": f"Bearer {token_a}"}).json()["runs"]) == 1
    assert client.get("/api/runs", headers={"Authorization": f"Bearer {token_b}"}).json()["runs"] == []

    assert client.delete(f"/api/runs/{a_run['id']}").status_code == 401
    assert client.delete(f"/api/runs/{a_run['id']}", headers={"Authorization": f"Bearer {token_b}"}).status_code == 403
    assert client.delete(f"/api/runs/{a_run['id']}", headers={"Authorization": f"Bearer {token_a}"}).json() == {"deleted": True}
    assert client.delete(f"/api/runs/{a_run['id']}", headers={"Authorization": f"Bearer {token_a}"}).status_code == 404


def test_benchmarks_run_random_and_presorted(client: TestClient) -> None:
    # 1. Random distribution up to n = 20000
    t0 = time.perf_counter()
    rand_resp = client.post(
        "/api/benchmarks/run",
        json={"distribution": "random", "sizes": [500, 2000, 5000, 20000]},
    )
    elapsed_rand = time.perf_counter() - t0
    assert rand_resp.status_code == 200, rand_resp.text
    assert elapsed_rand < 2.0

    rand_data = rand_resp.json()
    assert rand_data["distribution"] == "random"
    points = rand_data["points"]
    assert [p["n"] for p in points] == [500, 2000, 5000, 20000]

    for point in points:
        for key in (
            "n",
            "quicksort_ms",
            "heapsort_ms",
            "mergesort_ms",
            "insertionsort_ms",
            "quicksort_ops",
            "heapsort_ops",
            "mergesort_ops",
            "insertionsort_ops",
            "extrapolated_quadratic",
        ):
            assert key in point
        assert point["quicksort_ms"] >= 0
        assert point["heapsort_ms"] >= 0
        assert point["mergesort_ms"] >= 0
        assert point["insertionsort_ms"] >= 0

    assert points[0]["extrapolated_quadratic"] is False
    assert points[1]["extrapolated_quadratic"] is False
    assert points[2]["extrapolated_quadratic"] is True
    assert points[3]["extrapolated_quadratic"] is True
    assert "extrapolated" in points[3]["notes"].lower()
    assert points[3]["quicksort_ops"] > points[0]["quicksort_ops"]
    assert points[3]["heapsort_ops"] > points[0]["heapsort_ops"]
    assert points[3]["mergesort_ops"] > points[0]["mergesort_ops"]

    # 2. Presorted distribution (QuickSort leftmost hits O(n^2) and extrapolates > 4000; InsertionSort is linear O(n))
    t1 = time.perf_counter()
    pre_resp = client.post(
        "/api/benchmarks/run",
        json={"distribution": "presorted", "sizes": [500, 2000, 5000, 20000]},
    )
    elapsed_pre = time.perf_counter() - t1
    assert pre_resp.status_code == 200, pre_resp.text
    assert elapsed_pre < 2.0

    pre_points = pre_resp.json()["points"]
    assert pre_points[0]["extrapolated_quadratic"] is False
    assert pre_points[3]["extrapolated_quadratic"] is True
    assert pre_points[3]["insertionsort_ops"] == 19999
    assert pre_points[3]["quicksort_ops"] > pre_points[3]["mergesort_ops"]

    # 3. Nearly-sorted and reverse distributions
    nearly_resp = client.post(
        "/api/benchmarks/run",
        json={"distribution": "nearly_sorted", "sizes": [1000, 10000]},
    )
    assert nearly_resp.status_code == 200, nearly_resp.text
    assert nearly_resp.json()["points"][1]["extrapolated_quadratic"] is False

    rev_resp = client.post(
        "/api/benchmarks/run",
        json={"distribution": "reverse", "sizes": [1000, 10000]},
    )
    assert rev_resp.status_code == 200, rev_resp.text
    assert rev_resp.json()["points"][1]["extrapolated_quadratic"] is True

    # 4. Invalid distribution -> 400
    assert client.post("/api/benchmarks/run", json={"distribution": "unknown"}).status_code == 400
