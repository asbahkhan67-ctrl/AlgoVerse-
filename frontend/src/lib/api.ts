import type {
  DataItem,
  DataValueType,
  ScenarioLabel,
  StageTimingMetric,
} from "@/engine/types";

const RAW_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const API_BASE_URL = RAW_API_URL.replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  offline: boolean;

  constructor(message: string, status = 0, offline = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.offline = offline;
  }
}

export interface ApiUser {
  id: number;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: ApiUser;
}

export interface ParsedDatasetColumn {
  name: string;
  detectedType: DataValueType;
  sampleValues: string[];
  rawValues: string[];
  scenarioLabel: ScenarioLabel;
  inversionCount: number;
}

export interface ServerParsedUploadResult {
  fileName: string;
  format: "csv" | "tsv" | "json" | "txt" | "xlsx";
  rowCount: number;
  columns: ParsedDatasetColumn[];
}

export interface SavedDataset {
  id: number;
  userId: number | null;
  name: string;
  dataType: DataValueType;
  itemCount: number;
  items: DataItem[];
  scenarioLabel: ScenarioLabel;
  inversionCount: number;
  createdAt: string;
}

export interface CreateDatasetPayload {
  name: string;
  dataType: DataValueType;
  items: DataItem[];
}

export interface SavedRun {
  id: number;
  userId: number | null;
  algorithm: string;
  title: string;
  dataType: DataValueType;
  itemCount: number;
  comparisons: number;
  swaps: number;
  totalUs: number;
  stageTimings: StageTimingMetric[];
  config: Record<string, unknown>;
  createdAt: string;
}

export interface CreateRunPayload {
  algorithm: string;
  title: string;
  dataType: DataValueType;
  itemCount: number;
  comparisons: number;
  swaps: number;
  totalUs: number;
  stageTimings?: StageTimingMetric[] | Array<Record<string, unknown>>;
  config?: Record<string, unknown>;
}

export type BenchmarkDistribution =
  | "random"
  | "presorted"
  | "reverse"
  | "nearly_sorted";

export interface ServerBenchmarkPoint {
  n: number;
  quicksort_ms: number;
  heapsort_ms: number;
  mergesort_ms: number;
  insertionsort_ms: number;
  quicksort_ops: number;
  heapsort_ops: number;
  mergesort_ops: number;
  insertionsort_ops: number;
  extrapolated_quadratic: boolean;
  notes: string;
}

export interface ServerBenchmarkResponse {
  distribution: BenchmarkDistribution;
  points: ServerBenchmarkPoint[];
}

interface RequestOptions extends RequestInit {
  token?: string | null;
  timeoutMs?: number;
}

async function requestJson<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { token, timeoutMs, headers, body, ...rest } = options;
  const mergedHeaders = new Headers(headers);

  if (token) {
    mergedHeaders.set("Authorization", `Bearer ${token}`);
  }
  if (
    body &&
    !(body instanceof FormData) &&
    !mergedHeaders.has("Content-Type")
  ) {
    mergedHeaders.set("Content-Type", "application/json");
  }

  const controller = timeoutMs ? new AbortController() : null;
  const timer =
    controller && timeoutMs
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...rest,
      headers: mergedHeaders,
      body,
      signal: controller ? controller.signal : options.signal,
    });
  } catch {
    if (timer) clearTimeout(timer);
    throw new ApiError(
      `AlgoVerse backend is unreachable at ${API_BASE_URL}.`,
      0,
      true
    );
  }

  if (timer) clearTimeout(timer);

  let data: unknown = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    let message = response.statusText || `Request failed (${response.status})`;
    if (data && typeof data === "object") {
      const record = data as Record<string, unknown>;
      if (typeof record.detail === "string" && record.detail.trim()) {
        message = record.detail;
      } else if (typeof record.message === "string" && record.message.trim()) {
        message = record.message;
      }
    }
    throw new ApiError(message, response.status, false);
  }

  return data as T;
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const data = await requestJson<{ status: string; service: string }>(
      "/api/health",
      {
        method: "GET",
        timeoutMs: 2500,
      }
    );
    return data?.status === "ok";
  } catch {
    return false;
  }
}

export async function signupUser(
  name: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export async function loginUser(
  email: string,
  password: string
): Promise<AuthResponse> {
  return requestJson<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function fetchCurrentUser(token: string): Promise<ApiUser> {
  const data = await requestJson<{ user: ApiUser }>("/api/auth/me", {
    method: "GET",
    token,
  });
  return data.user;
}

export async function parseDatasetFileOnServer(
  file: File,
  token?: string | null
): Promise<ServerParsedUploadResult> {
  const formData = new FormData();
  formData.append("file", file);
  return requestJson<ServerParsedUploadResult>("/api/datasets/parse", {
    method: "POST",
    body: formData,
    token,
  });
}

export async function listSavedDatasets(
  token?: string | null
): Promise<SavedDataset[]> {
  const data = await requestJson<{ datasets: SavedDataset[] }>("/api/datasets", {
    method: "GET",
    token,
  });
  return data.datasets;
}

export async function saveDatasetOnServer(
  payload: CreateDatasetPayload,
  token?: string | null
): Promise<SavedDataset> {
  const data = await requestJson<{ dataset: SavedDataset }>("/api/datasets", {
    method: "POST",
    body: JSON.stringify(payload),
    token,
  });
  return data.dataset;
}

export async function deleteSavedDataset(
  id: number,
  token?: string | null
): Promise<boolean> {
  const data = await requestJson<{ deleted: boolean }>(`/api/datasets/${id}`, {
    method: "DELETE",
    token,
  });
  return Boolean(data.deleted);
}

export async function listSavedRuns(token?: string | null): Promise<SavedRun[]> {
  const data = await requestJson<{ runs: SavedRun[] }>("/api/runs", {
    method: "GET",
    token,
  });
  return data.runs;
}

export async function saveRunOnServer(
  payload: CreateRunPayload,
  token?: string | null
): Promise<SavedRun> {
  const data = await requestJson<{ run: SavedRun }>("/api/runs", {
    method: "POST",
    body: JSON.stringify(payload),
    token,
  });
  return data.run;
}

export async function deleteSavedRun(
  id: number,
  token?: string | null
): Promise<boolean> {
  const data = await requestJson<{ deleted: boolean }>(`/api/runs/${id}`, {
    method: "DELETE",
    token,
  });
  return Boolean(data.deleted);
}

export async function runServerBenchmark(
  distribution: BenchmarkDistribution,
  sizes?: number[],
  token?: string | null
): Promise<ServerBenchmarkResponse> {
  return requestJson<ServerBenchmarkResponse>("/api/benchmarks/run", {
    method: "POST",
    body: JSON.stringify(
      sizes ? { distribution, sizes } : { distribution }
    ),
    token,
  });
}
