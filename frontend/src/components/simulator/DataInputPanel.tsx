"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  FileSpreadsheet,
  Loader2,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { coerceItems, detectDataType } from "@/engine/classifier";
import { extractColumnItems, parseUploadedText, type ParsedUploadResult } from "@/engine/fileParser";
import { generateSyntheticDataset, QUICKSORT_PRESETS, type DatasetPreset, type DistributionKind } from "@/engine/presets";
import type { DataItem, DataValueType } from "@/engine/types";
import {
  ApiError,
  deleteSavedDataset,
  listSavedDatasets,
  parseDatasetFileOnServer,
  saveDatasetOnServer,
  type SavedDataset,
  type ServerParsedUploadResult,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";

interface DataInputPanelProps {
  items: DataItem[];
  dataType: DataValueType;
  presets?: DatasetPreset[];
  onChangeData: (items: DataItem[], dataType: DataValueType) => void;
  onTriggerShuffle?: () => void;
  onResetRun: () => void;
  onClose?: () => void;
}

type InputTab = "type" | "file" | "generate";

export function DataInputPanel({
  items,
  dataType,
  presets = QUICKSORT_PRESETS,
  onChangeData,
  onTriggerShuffle,
  onResetRun,
  onClose,
}: DataInputPanelProps) {
  const token = useAuthStore((s) => s.token);
  const backendOnline = useAuthStore((s) => s.backendOnline);

  const [tab, setTab] = useState<InputTab>("type");
  const [singleKey, setSingleKey] = useState("");
  const [bulkText, setBulkText] = useState(() => items.join(", "));
  const [genSize, setGenSize] = useState(12);
  const [genDist, setGenDist] = useState<DistributionKind>("random");
  const [dragOver, setDragOver] = useState(false);
  const [uploadPreview, setUploadPreview] = useState<
    ParsedUploadResult | ServerParsedUploadResult | null
  >(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [parsingFile, setParsingFile] = useState(false);

  const [savedDatasets, setSavedDatasets] = useState<SavedDataset[]>([]);
  const [serverReachable, setServerReachable] = useState(backendOnline);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [savingList, setSavingList] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await listSavedDatasets(token);
        if (!active) return;
        setSavedDatasets(list);
        setServerReachable(true);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.offline) {
          setServerReachable(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  const handleInsertKey = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = singleKey.trim();
    if (!raw) return;

    let nextType = dataType;
    if (items.length === 0) {
      nextType = detectDataType([raw]);
    } else if (nextType !== "string" && !/^-?\d+(\.\d+)?$/.test(raw)) {
      nextType = "string";
    } else if (nextType === "integer" && raw.includes(".")) {
      nextType = "decimal";
    }

    const combinedRaw = [...items.map(String), raw];
    const coerced = coerceItems(combinedRaw, nextType).slice(0, 120);
    if (coerced.length > 0) {
      onChangeData(coerced, nextType);
      setBulkText(coerced.join(", "));
      setSingleKey("");
    }
  };

  const handleApplyBulk = () => {
    const tokens = bulkText
      .split(/[\s,;]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    const detected = detectDataType(tokens);
    const coerced = coerceItems(tokens, detected).slice(0, 120);
    if (coerced.length > 0) {
      onChangeData(coerced, detected);
      onClose?.();
    }
  };

  const handleTypeSwitch = (nextType: DataValueType) => {
    if (nextType === dataType) return;
    if (nextType === "string") {
      const strs = items.map(String);
      onChangeData(strs, "string");
      setBulkText(strs.join(", "));
      return;
    }
    const numeric = coerceItems(items.map(String), nextType);
    if (numeric.length >= 2) {
      onChangeData(numeric, nextType);
      setBulkText(numeric.join(", "));
    } else {
      const fresh = generateSyntheticDataset(Math.max(8, Math.min(14, items.length || 10)), "random", nextType);
      onChangeData(fresh, nextType);
      setBulkText(fresh.join(", "));
    }
  };

  const handleFile = async (file: File) => {
    setUploadError(null);
    const isXlsx = file.name.toLowerCase().endsWith(".xlsx");
    try {
      let parsed: ParsedUploadResult | ServerParsedUploadResult;
      if (isXlsx) {
        setParsingFile(true);
        parsed = await parseDatasetFileOnServer(file, token);
        setServerReachable(true);
      } else {
        const text = await file.text();
        parsed = parseUploadedText(file.name, text);
      }

      if (parsed.columns.length === 1) {
        const extracted = extractColumnItems(parsed.columns[0]);
        if (extracted.items.length === 0) {
          setUploadError("No sortable values found in this file.");
          return;
        }
        const sliced = extracted.items.slice(0, 120);
        onChangeData(sliced, extracted.dataType);
        setBulkText(sliced.join(", "));
        setUploadPreview(null);
        onClose?.();
      } else {
        setUploadPreview(parsed);
      }
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        setServerReachable(false);
        setUploadError(
          "Excel (.xlsx) parsing requires the AlgoVerse backend (:8000). Start the API server or upload a .csv, .json, or .txt file."
        );
      } else {
        setUploadError(
          err instanceof Error ? err.message : "Could not read this file."
        );
      }
    } finally {
      setParsingFile(false);
    }
  };

  const handleSelectColumn = (colIndex: number) => {
    if (!uploadPreview) return;
    const col = uploadPreview.columns[colIndex];
    if (!col) return;
    const extracted = extractColumnItems(col);
    if (extracted.items.length > 0) {
      const sliced = extracted.items.slice(0, 120);
      onChangeData(sliced, extracted.dataType);
      setBulkText(sliced.join(", "));
      setUploadPreview(null);
      onClose?.();
    }
  };

  const handleSaveCurrentList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || savingList) return;
    const cleanName =
      saveName.trim() || `Custom ${dataType} (${items.length})`;
    setSavingList(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const created = await saveDatasetOnServer(
        { name: cleanName, dataType, items },
        token
      );
      setSavedDatasets((prev) => [
        created,
        ...prev.filter((d) => d.id !== created.id),
      ]);
      setServerReachable(true);
      setShowSaveForm(false);
      setSaveName("");
      setSaveMessage(`Saved "${created.name}"`);
      window.setTimeout(() => setSaveMessage(null), 2400);
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        setServerReachable(false);
        setSaveError("Backend (:8000) is offline — start FastAPI to save lists.");
      } else {
        setSaveError(
          err instanceof Error ? err.message : "Could not save list."
        );
      }
    } finally {
      setSavingList(false);
    }
  };

  const handleDeleteSavedList = async (datasetId: number) => {
    setSaveError(null);
    try {
      await deleteSavedDataset(datasetId, token);
      setSavedDatasets((prev) => prev.filter((d) => d.id !== datasetId));
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not delete saved list."
      );
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-white/12 bg-[#0e1117] p-4">
      {/* Clean Header Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#090b0f] p-1 font-mono text-xs">
          {(
            [
              { id: "type", label: "Type / Paste" },
              { id: "file", label: "Upload File" },
              { id: "generate", label: "Generate List" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "h-8 cursor-pointer rounded-md px-3 transition-colors",
                tab === t.id ? "bg-[#ebe2be] font-semibold text-[#14161b]" : "text-slate-400 hover:text-white"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {onTriggerShuffle && (
            <button
              type="button"
              disabled={items.length < 2}
              onClick={onTriggerShuffle}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-[#141821] px-2.5 text-xs text-slate-200 transition-colors hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle
            </button>
          )}
          <button
            type="button"
            onClick={onResetRun}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/12 bg-[#141821] text-slate-300 hover:border-white/30 hover:text-white"
            aria-label="Reset playback"
            title="Reset playback"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeData([], dataType);
              setBulkText("");
            }}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/12 bg-[#141821] text-slate-300 hover:border-[#d95f43]/50 hover:text-[#d95f43]"
            aria-label="Clear list"
            title="Clear list"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close data panel"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: Type / Paste Custom Values */}
      {tab === "type" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <form onSubmit={handleInsertKey} className="flex gap-2">
              <input
                type="text"
                value={singleKey}
                onChange={(e) => setSingleKey(e.target.value)}
                placeholder={
                  dataType === "string"
                    ? "Add one name (e.g. Ali)..."
                    : dataType === "decimal"
                    ? "Add one decimal (e.g. 4.25)..."
                    : "Add one number (e.g. 42)..."
                }
                aria-label="Add a single item"
                className="h-9 flex-1 rounded-lg border border-white/12 bg-[#141821] px-3 font-mono text-xs text-white placeholder:text-slate-500 outline-none focus:border-white/35"
              />
              <button
                type="submit"
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-[#ebe2be] px-3.5 text-xs font-semibold text-[#14161b] hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </form>

            <div>
              <label htmlFor="bulk-list-editor" className="mb-1.5 block text-xs text-slate-400">
                Or edit the full list (comma or space separated — up to 120 items):
              </label>
              <textarea
                id="bulk-list-editor"
                rows={2}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder="e.g. 50, 20, 80, 40, 70, 10"
                className="w-full rounded-lg border border-white/12 bg-[#141821] p-2.5 font-mono text-xs text-white outline-none focus:border-white/35"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#090b0f] p-0.5 font-mono text-[11px]">
                  {(["integer", "decimal", "string"] as DataValueType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleTypeSwitch(t)}
                      className={cn(
                        "h-7 cursor-pointer rounded px-2.5 transition-colors",
                        dataType === t ? "bg-[#222733] font-semibold text-white" : "text-slate-500 hover:text-slate-200"
                      )}
                    >
                      {t === "integer" ? "Integers" : t === "decimal" ? "Decimals" : "Text / Names"}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleApplyBulk}
                  className="inline-flex h-8 cursor-pointer items-center rounded-lg bg-white px-4 text-xs font-semibold text-[#090b0f] hover:bg-slate-200"
                >
                  Apply List
                </button>
              </div>
            </div>
          </div>

          {/* All Textbook Presets */}
          <div className="space-y-2 border-t border-white/8 pt-3 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
            <p className="font-mono text-[11px] text-slate-500">All Ready-Made Examples</p>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.sourceNote}
                  onClick={() => {
                    onChangeData(preset.items.slice(), preset.dataType);
                    setBulkText(preset.items.join(", "));
                    onClose?.();
                  }}
                  className="cursor-pointer rounded-md border border-white/10 bg-[#141821] px-2.5 py-1.5 text-left text-[11px] text-slate-300 transition-colors hover:border-white/30 hover:text-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Drag & Drop File Upload */}
      {tab === "file" && (
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-7 text-center transition-colors",
              dragOver ? "border-[#ebe2be] bg-[#171b24]" : "border-white/16 bg-[#11151d]"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.json,.txt,.xlsx"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = "";
              }}
            />
            <FileSpreadsheet className="h-5 w-5 text-slate-400" />
            <p className="text-xs text-slate-300">
              Drag and drop a <span className="font-mono text-white">.csv</span>,{" "}
              <span className="font-mono text-white">.tsv</span>,{" "}
              <span className="font-mono text-white">.json</span>,{" "}
              <span className="font-mono text-white">.txt</span>, or{" "}
              <span className="font-mono text-white">.xlsx</span> file here
            </p>
            <button
              type="button"
              disabled={parsingFile}
              onClick={() => fileInputRef.current?.click()}
              className="mt-1 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#ebe2be] px-4 text-xs font-semibold text-[#14161b] hover:bg-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {parsingFile ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Parsing Workbook...
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  Browse Computer
                </>
              )}
            </button>
          </div>

          {uploadPreview && (
            <div className="rounded-lg border border-white/12 bg-[#141821] p-3">
              <p className="mb-2 text-xs text-slate-300">
                Loaded <strong>{uploadPreview.fileName}</strong> ({uploadPreview.rowCount} rows) — pick which column to sort:
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {uploadPreview.columns.map((col, idx) => (
                  <button
                    key={`${col.name}-${idx}`}
                    type="button"
                    onClick={() => handleSelectColumn(idx)}
                    className="cursor-pointer rounded-lg border border-white/10 bg-[#0d1016] p-2.5 text-left transition-colors hover:border-white/35"
                  >
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="font-semibold text-white">{col.name}</span>
                      <span className="text-[10px] text-slate-400">{col.detectedType}</span>
                    </div>
                    <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
                      {col.sampleValues.join(", ")}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {uploadError && (
            <p role="alert" className="text-xs text-[#d95f43]">
              {uploadError}
            </p>
          )}
        </div>
      )}

      {/* TAB 3: Plain-English Scenario Generator */}
      {tab === "generate" && (
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-[180px] flex-1">
            <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
              <span>How many items?</span>
              <span className="font-mono font-semibold text-white">{genSize}</span>
            </div>
            <input
              type="range"
              min={5}
              max={48}
              value={genSize}
              onChange={(e) => setGenSize(Number(e.target.value))}
              aria-label="Number of items"
              className="w-full accent-[#ebe2be]"
            />
          </div>

          <label className="min-w-[220px] flex-1 space-y-1.5 text-xs text-slate-400">
            <span>Input Scenario</span>
            <select
              value={genDist}
              onChange={(e) => setGenDist(e.target.value as DistributionKind)}
              className="h-9 w-full rounded-lg border border-white/12 bg-[#141821] px-2.5 font-mono text-xs text-white outline-none"
            >
              <option value="random">Average Case (Random Order)</option>
              <option value="presorted">Worst-Case Scenario (Already Sorted)</option>
              <option value="reverse">Worst-Case Scenario (Reverse Sorted)</option>
              <option value="nearly_sorted">Nearly Sorted</option>
              <option value="few_unique">Many Duplicate Values</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => {
              const generated = generateSyntheticDataset(genSize, genDist, dataType);
              onChangeData(generated, dataType);
              setBulkText(generated.join(", "));
              onClose?.();
            }}
            className="h-9 cursor-pointer rounded-lg bg-[#ebe2be] px-5 text-xs font-semibold text-[#14161b] hover:bg-white"
          >
            Create List
          </button>
        </div>
      )}

      {/* Saved Lists Persistence Strip (shown when backend is reachable or saved lists exist) */}
      {(serverReachable || savedDatasets.length > 0) && (
        <div className="space-y-2 border-t border-white/8 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {showSaveForm ? (
              <form
                onSubmit={(e) => void handleSaveCurrentList(e)}
                className="flex flex-1 flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  placeholder={`List name (e.g. Lab Test ${items.length})`}
                  aria-label="Dataset name"
                  className="h-8 min-w-[180px] flex-1 rounded-md border border-white/14 bg-[#141821] px-2.5 font-mono text-xs text-white placeholder:text-slate-500 outline-none focus:border-white/35"
                />
                <button
                  type="submit"
                  disabled={savingList || items.length === 0}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md bg-[#ebe2be] px-3 text-xs font-semibold text-[#14161b] hover:bg-white disabled:opacity-50"
                >
                  {savingList ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSaveForm(false);
                    setSaveError(null);
                  }}
                  className="h-8 cursor-pointer rounded-md border border-white/12 px-2.5 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={items.length === 0}
                  onClick={() => {
                    setSaveError(null);
                    setSaveName(`Custom ${dataType} (${items.length})`);
                    setShowSaveForm(true);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-[#141821] px-3 font-mono text-xs text-slate-200 transition-colors hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <BookmarkPlus className="h-3.5 w-3.5 text-[#4fd1c5]" />
                  Save List
                </button>

                {saveMessage && (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#4fd1c5]">
                    <Check className="h-3 w-3" />
                    {saveMessage}
                  </span>
                )}
                {saveError && (
                  <span role="alert" className="font-mono text-[11px] text-[#f19b85]">
                    {saveError}
                  </span>
                )}
              </div>
            )}
          </div>

          {savedDatasets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-mono text-[11px] text-slate-500">
                Saved Lists:
              </span>
              {savedDatasets.map((ds) => (
                <div
                  key={ds.id}
                  className="inline-flex items-center overflow-hidden rounded-md border border-white/10 bg-[#141821]"
                >
                  <button
                    type="button"
                    title={`${ds.scenarioLabel} · ${ds.inversionCount} inversions · ${ds.dataType}`}
                    onClick={() => {
                      const sliced = ds.items.slice(0, 120);
                      onChangeData(sliced, ds.dataType);
                      setBulkText(sliced.join(", "));
                      onClose?.();
                    }}
                    className="cursor-pointer px-2.5 py-1 text-[11px] text-slate-200 transition-colors hover:bg-[#1c222e] hover:text-white"
                  >
                    {ds.name}{" "}
                    <span className="font-mono text-[10px] text-slate-400">
                      ({ds.itemCount})
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete saved list ${ds.name}`}
                    onClick={() => void handleDeleteSavedList(ds.id)}
                    className="cursor-pointer border-l border-white/10 px-1.5 py-1 text-slate-500 transition-colors hover:text-[#d95f43]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
