"""File upload parsers (.csv, .tsv, .json, .txt, .xlsx), type detection, and sequence classification."""

from __future__ import annotations

import csv
import io
import json
import math
import re
from typing import Any, Literal

import openpyxl

DataValueType = Literal["integer", "decimal", "string"]
ScenarioLabel = Literal["Best Case", "Average Case", "Worst-Case Scenario"]

_NUMERIC_RE = re.compile(r"^-?\d+(\.\d+)?$")
_SUPPORTED_EXTENSIONS = {".csv", ".tsv", ".json", ".txt", ".xlsx"}


def detect_data_type(raw_tokens: list[str]) -> DataValueType:
    """Auto-detect whether tokens represent integers, decimals, or strings."""
    cleaned = [str(t).strip() for t in raw_tokens if str(t).strip()]
    if not cleaned:
        return "integer"

    has_decimal = False
    for token in cleaned:
        if not _NUMERIC_RE.match(token):
            return "string"
        if "." in token:
            has_decimal = True

    return "decimal" if has_decimal else "integer"


def coerce_items(raw_tokens: list[Any], data_type: DataValueType) -> list[int | float | str]:
    """Coerce raw values into int, float, or str according to data_type."""
    cleaned = [str(t).strip() for t in raw_tokens if t is not None and str(t).strip() != ""]
    if data_type == "string":
        return cleaned

    items: list[int | float | str] = []
    for token in cleaned:
        try:
            parsed = float(token)
        except ValueError:
            continue
        if not math.isfinite(parsed):
            continue
        if data_type == "integer":
            items.append(int(round(parsed)))
        else:
            items.append(round(parsed, 4))
    return items


def _to_sort_key(item: Any, data_type: DataValueType) -> int | float | str:
    if data_type == "string":
        return str(item).lower()
    if data_type == "integer":
        return int(round(float(item)))
    return float(item)


def count_inversions(items: list[Any], data_type: DataValueType) -> int:
    """Count exact inversions in O(n log n) time using merge sort."""
    n = len(items)
    if n <= 1:
        return 0

    arr = [_to_sort_key(x, data_type) for x in items]
    aux = [arr[0]] * n

    def sort_count(lo: int, hi: int) -> int:
        if lo >= hi:
            return 0
        mid = (lo + hi) >> 1
        inv = sort_count(lo, mid) + sort_count(mid + 1, hi)

        i = lo
        j = mid + 1
        k = lo

        while i <= mid and j <= hi:
            if arr[i] <= arr[j]:
                aux[k] = arr[i]
                i += 1
            else:
                aux[k] = arr[j]
                j += 1
                inv += mid - i + 1
            k += 1

        while i <= mid:
            aux[k] = arr[i]
            i += 1
            k += 1

        while j <= hi:
            aux[k] = arr[j]
            j += 1
            k += 1

        arr[lo : hi + 1] = aux[lo : hi + 1]
        return inv

    return sort_count(0, n - 1)


def classify_sequence(items: list[Any], data_type: DataValueType) -> dict[str, Any]:
    """Classify a sequence into Best Case, Average Case, or Worst-Case Scenario."""
    n = len(items)
    max_inversions = 0 if n <= 1 else (n * (n - 1)) // 2
    inversion_count = count_inversions(items, data_type)
    sortedness_percent = (
        100.0
        if max_inversions == 0
        else round(((max_inversions - inversion_count) / max_inversions) * 1000.0) / 10.0
    )

    keys = [_to_sort_key(x, data_type) for x in items]
    presorted = n >= 3 and inversion_count == 0
    reverse_sorted = n >= 3 and inversion_count == max_inversions
    is_worst_case_trap = n >= 5 and (presorted or reverse_sorted)

    pivot_near_median = False
    if n >= 4 and not is_worst_case_trap:
        pivot_key = keys[0]
        less_count = sum(1 for key in keys if key < pivot_key)
        rank_frac = less_count / max(1, n - 1)
        pivot_near_median = 0.36 <= rank_frac <= 0.64

    if is_worst_case_trap:
        scenario_label: ScenarioLabel = "Worst-Case Scenario"
    elif pivot_near_median:
        scenario_label = "Best Case"
    else:
        scenario_label = "Average Case"

    return {
        "inversion_count": inversion_count,
        "max_inversions": max_inversions,
        "sortedness_percent": sortedness_percent,
        "scenario_label": scenario_label,
    }


def _build_column_payload(name: str, raw_values: list[str]) -> dict[str, Any]:
    detected_type = detect_data_type(raw_values)
    coerced = coerce_items(raw_values, detected_type)
    classification = classify_sequence(coerced, detected_type)
    return {
        "name": name,
        "detectedType": detected_type,
        "sampleValues": raw_values[:5],
        "rawValues": raw_values,
        "scenarioLabel": classification["scenario_label"],
        "inversionCount": classification["inversion_count"],
    }


def _decode_text(content: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            return content.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise ValueError("Unable to decode uploaded file as text.")


def _cell_to_str(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return str(value)
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if not math.isfinite(value):
            return ""
        if value.is_integer():
            return str(int(value))
        return str(value)
    return str(value).strip()


def _parse_rows_as_columns(rows: list[list[str]], default_single_name: str) -> tuple[int, list[dict[str, Any]]]:
    if not rows:
        raise ValueError("Uploaded file contains no data rows.")

    max_cols = max(len(r) for r in rows)
    normalized = [r + [""] * (max_cols - len(r)) for r in rows]

    first_row = [c.strip() for c in normalized[0]]
    first_non_empty = [c for c in first_row if c != ""]
    first_row_all_strings = bool(first_non_empty) and all(
        not _NUMERIC_RE.match(c) for c in first_non_empty
    )

    if max_cols >= 2 and len(normalized) >= 2:
        headers = (
            [c or f"Column {idx + 1}" for idx, c in enumerate(first_row)]
            if first_row_all_strings
            else [f"Column {idx + 1}" for idx in range(max_cols)]
        )
        data_rows = normalized[1:] if first_row_all_strings else normalized
        columns: list[dict[str, Any]] = []
        for col_idx, header in enumerate(headers):
            raw_values = [r[col_idx].strip() for r in data_rows if r[col_idx].strip()]
            columns.append(_build_column_payload(header, raw_values))
        return len(data_rows), columns

    # Single-column table: treat first row as header if it is non-numeric and body rows are numeric
    has_single_header = (
        max_cols == 1
        and len(normalized) >= 2
        and first_row_all_strings
        and all(_NUMERIC_RE.match(r[0].strip()) for r in normalized[1:] if r[0].strip())
    )
    header_name = first_row[0] if has_single_header else default_single_name
    data_rows = normalized[1:] if has_single_header else normalized
    raw_values = [r[0].strip() for r in data_rows if r[0].strip()]
    if not raw_values:
        raise ValueError("Uploaded file contains no valid values.")
    return len(raw_values), [_build_column_payload(header_name, raw_values)]


def _parse_xlsx(filename: str, content: bytes) -> dict[str, Any]:
    try:
        wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    except Exception as exc:
        raise ValueError("Invalid or corrupted .xlsx workbook.") from exc

    try:
        ws = wb.active
        if ws is None:
            raise ValueError("Workbook does not contain an active worksheet.")
        rows: list[list[str]] = []
        for raw_row in ws.iter_rows(values_only=True):
            str_row = [_cell_to_str(cell) for cell in raw_row]
            if any(cell != "" for cell in str_row):
                rows.append(str_row)
    finally:
        wb.close()

    if not rows:
        raise ValueError("Uploaded .xlsx workbook is empty.")

    # Trim trailing completely empty columns
    last_non_empty_col = 0
    for row in rows:
        for idx, cell in enumerate(row):
            if cell != "" and idx + 1 > last_non_empty_col:
                last_non_empty_col = idx + 1
    trimmed_rows = [row[:last_non_empty_col] for row in rows]

    row_count, columns = _parse_rows_as_columns(trimmed_rows, "Input Keys")
    return {
        "fileName": filename,
        "format": "xlsx",
        "rowCount": row_count,
        "columns": columns,
    }


def _parse_json(filename: str, text: str) -> dict[str, Any]:
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise ValueError("Invalid JSON file.") from exc

    if isinstance(parsed, dict):
        if "items" in parsed and isinstance(parsed["items"], list):
            parsed = parsed["items"]
        elif "data" in parsed and isinstance(parsed["data"], list):
            parsed = parsed["data"]
        elif parsed and all(isinstance(v, list) for v in parsed.values()):
            columns = []
            max_len = 0
            for key, vals in parsed.items():
                raw_values = [_cell_to_str(v) for v in vals if _cell_to_str(v) != ""]
                max_len = max(max_len, len(raw_values))
                columns.append(_build_column_payload(str(key), raw_values))
            return {
                "fileName": filename,
                "format": "json",
                "rowCount": max_len,
                "columns": columns,
            }
        else:
            raise ValueError("JSON object must contain a list of records or column arrays.")

    if not isinstance(parsed, list) or len(parsed) == 0:
        raise ValueError("JSON dataset must be a non-empty array.")

    if isinstance(parsed[0], dict):
        keys: list[str] = []
        seen: set[str] = set()
        for row in parsed:
            if isinstance(row, dict):
                for key in row.keys():
                    key_str = str(key)
                    if key_str not in seen:
                        seen.add(key_str)
                        keys.append(key_str)

        columns = []
        for key in keys:
            raw_values = [
                _cell_to_str(row.get(key))
                for row in parsed
                if isinstance(row, dict) and _cell_to_str(row.get(key)) != ""
            ]
            columns.append(_build_column_payload(key, raw_values))

        return {
            "fileName": filename,
            "format": "json",
            "rowCount": len(parsed),
            "columns": columns,
        }

    raw_values = [_cell_to_str(v) for v in parsed if _cell_to_str(v) != ""]
    if not raw_values:
        raise ValueError("JSON array contains no non-empty values.")

    return {
        "fileName": filename,
        "format": "json",
        "rowCount": len(raw_values),
        "columns": [_build_column_payload("Values", raw_values)],
    }


def parse_uploaded_file(filename: str, content: bytes) -> dict[str, Any]:
    """Parse .csv, .tsv, .json, .txt, or .xlsx bytes into typed, classified columns."""
    clean_name = (filename or "upload.txt").strip()
    lower = clean_name.lower()
    dot_idx = lower.rfind(".")
    ext = lower[dot_idx:] if dot_idx != -1 else ""

    if ext and ext not in _SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file format '{ext}'. Supported formats: .csv, .tsv, .json, .txt, .xlsx."
        )

    if not content:
        raise ValueError("Uploaded file is empty.")

    if ext == ".xlsx":
        return _parse_xlsx(clean_name, content)

    text = _decode_text(content).strip()
    if not text:
        raise ValueError("Uploaded file is empty.")

    if ext == ".json" or text.startswith("[") or text.startswith("{"):
        try:
            return _parse_json(clean_name, text)
        except ValueError:
            if ext == ".json":
                raise

    lines = [line.strip() for line in text.splitlines() if line.strip()]
    is_tsv = ext == ".tsv" or ("\t" in lines[0] and "," not in lines[0])
    delimiter = "\t" if is_tsv else ","

    if len(lines) >= 2 and delimiter in lines[0]:
        reader = csv.reader(io.StringIO(text), delimiter=delimiter)
        parsed_rows = [
            [cell.strip() for cell in row]
            for row in reader
            if any(cell.strip() for cell in row)
        ]
        if parsed_rows and (
            len(parsed_rows[0]) >= 2
            or (
                len(parsed_rows) >= 2
                and not _NUMERIC_RE.match(parsed_rows[0][0])
                and all(_NUMERIC_RE.match(r[0]) for r in parsed_rows[1:] if r and r[0])
            )
        ):
            row_count, columns = _parse_rows_as_columns(parsed_rows, "Input Keys")
            fmt = "tsv" if is_tsv else "csv"
            return {
                "fileName": clean_name,
                "format": fmt,
                "rowCount": row_count,
                "columns": columns,
            }

    # Flat delimited tokens (.txt or single-line comma/space/semicolon list)
    tokens = [tok.strip() for tok in re.split(r"[\s,;]+", text) if tok.strip()]
    if not tokens:
        raise ValueError("Uploaded file contains no parseable values.")

    fmt = "csv" if ext == ".csv" else "tsv" if ext == ".tsv" else "txt"
    return {
        "fileName": clean_name,
        "format": fmt,
        "rowCount": len(tokens),
        "columns": [_build_column_payload("Input Keys", tokens)],
    }
