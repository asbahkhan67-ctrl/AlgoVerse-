"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart2,
  Code2,
  Download,
  Focus,
  Gauge,
  GitFork,
  Maximize2,
  Plus,
  Settings2,
  Upload,
} from "lucide-react";
import { DataInputPanel } from "@/components/simulator/DataInputPanel";
import { HeapPseudocodePanel } from "@/components/simulator/HeapPseudocodePanel";
import { HeapSortStage, type HeapVisualMode } from "@/components/simulator/HeapSortStage";
import { HeapTimingHUD } from "@/components/simulator/HeapTimingHUD";
import {
  SavedRunsHistoryList,
  SaveRunAndHistoryButtons,
  useSavedRunsHistory,
} from "@/components/simulator/SavedRunsPanel";
import { SimulatorViewportShell } from "@/components/simulator/SimulatorViewportShell";
import type { TreeFocusMode } from "@/components/simulator/SplitTreeDiagram";
import { coerceItems, detectDataType } from "@/engine/classifier";
import {
  generateHeapInsertTrace,
  generateHeapSortTrace,
  HEAPSORT_PRESETS,
} from "@/engine/heapsort";
import type { DataItem, DataValueType, HeapOrder, HeapSortMode } from "@/engine/types";
import type { SavedRun } from "@/lib/api";
import { cn } from "@/lib/utils";

const QUICK_SCENARIOS = [
  { presetId: "heap-slide-18", label: "Classic Heap (11)", hint: "Balanced 11-item binary heap" },
  { presetId: "heap-visual-10", label: "Tree Demo (10)", hint: "Clean 4-level binary tree" },
  { presetId: "heap-already-sorted", label: "Already Sorted", hint: "Still O(n log n) — no O(n²) trap!" },
  { presetId: "heap-reverse-ready", label: "Pre-Heaped", hint: "0 Build Heap swaps" },
  { presetId: "heap-large-31", label: "31-Node Heap", hint: "Full 5-level complete tree" },
  { presetId: "heap-slide-33-47", label: "47-Node Heap", hint: "Large 6-level scalable binary tree" },
] as const;

export function HeapSortStudio() {
  const defaultPreset = HEAPSORT_PRESETS[0];
  const [items, setItems] = useState<DataItem[]>(() => defaultPreset.items.slice());
  const [dataType, setDataType] = useState<DataValueType>(defaultPreset.dataType);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPreset.id);
  const [mode, setMode] = useState<HeapSortMode>("heapsort");
  const [order, setOrder] = useState<HeapOrder>("max");
  const [visualMode, setVisualMode] = useState<HeapVisualMode>("tree");
  const [treeFocusMode, setTreeFocusMode] = useState<TreeFocusMode>("auto");
  const [inspectorTab, setInspectorTab] = useState<"code" | "complexity">("code");
  const [showDataDrawer, setShowDataDrawer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [runActionError, setRunActionError] = useState<string | null>(null);

  // Live Insert Key state (PDF Page 33 interactive Insert Key + Bubble-Up)
  const [insertInput, setInsertInput] = useState("");
  const [pendingInsert, setPendingInsert] = useState<{ base: DataItem[]; key: DataItem } | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(480);

  const run = useMemo(() => {
    if (mode === "heap-insert" && pendingInsert) {
      return generateHeapInsertTrace({
        baseItems: pendingInsert.base,
        newKey: pendingInsert.key,
        dataType,
        order,
      });
    }
    return generateHeapSortTrace({
      input: items,
      dataType,
      order,
      mode: mode === "build-heap" ? "build-heap" : "heapsort",
    });
  }, [items, dataType, order, mode, pendingInsert]);

  const safeIndex = Math.min(currentIndex, Math.max(0, run.steps.length - 1));
  const currentStep = run.steps[safeIndex] ?? run.steps[0];
  const finalStep = run.steps[run.steps.length - 1] ?? currentStep;

  const {
    runs: savedRuns,
    loading: runsLoading,
    offline: runsOffline,
    error: runsError,
    refresh: refreshSavedRuns,
    prependRun,
    removeRun,
  } = useSavedRunsHistory(showSettings && showHistory);

  const handleLoadSavedRun = useCallback((saved: SavedRun) => {
    const cfg = saved.config ?? {};
    const cfgItems = Array.isArray(cfg.items) ? (cfg.items as DataItem[]) : null;
    if (!cfgItems || cfgItems.length === 0) return;

    setIsPlaying(false);
    setCurrentIndex(0);
    setItems(cfgItems.slice(0, 120));
    setDataType(saved.dataType);
    setActivePresetId(null);
    setPendingInsert(null);

    if (cfg.order === "max" || cfg.order === "min") {
      setOrder(cfg.order);
    }
    if (cfg.mode === "build-heap") {
      setMode("build-heap");
    } else {
      setMode("heapsort");
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    if (safeIndex >= run.steps.length - 1) {
      const stopTimer = window.setTimeout(() => setIsPlaying(false), 0);
      return () => window.clearTimeout(stopTimer);
    }

    const timer = window.setTimeout(() => {
      setCurrentIndex((prev) => {
        const next = prev + 1;
        if (next >= run.steps.length - 1) {
          setIsPlaying(false);
          return run.steps.length - 1;
        }
        return next;
      });
    }, speedMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, safeIndex, run.steps.length, speedMs]);

  const handleDataChange = useCallback((nextItems: DataItem[], nextType: DataValueType) => {
    setIsPlaying(false);
    setCurrentIndex(0);
    setItems(nextItems);
    setDataType(nextType);
    setActivePresetId(null);
    setPendingInsert(null);
    setMode((m) => (m === "heap-insert" ? "heapsort" : m));
  }, []);

  const handleSelectScenario = (presetId: string) => {
    const preset = HEAPSORT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setIsPlaying(false);
    setCurrentIndex(0);
    setItems(preset.items.slice());
    setDataType(preset.dataType);
    setActivePresetId(preset.id);
    setPendingInsert(null);
    if (mode === "heap-insert") setMode("heapsort");
  };

  const handleLiveInsertKey = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = insertInput.trim();
    if (!raw || items.length >= 120) return;

    let nextType = dataType;
    if (items.length === 0) {
      nextType = detectDataType([raw]);
    } else if (nextType !== "string" && !/^-?\d+(\.\d+)?$/.test(raw)) {
      nextType = "string";
    } else if (nextType === "integer" && raw.includes(".")) {
      nextType = "decimal";
    }

    const baseCoerced = coerceItems(items.map(String), nextType);
    const keyCoerced = coerceItems([raw], nextType)[0];
    if (keyCoerced === undefined) return;

    const previewRun = generateHeapInsertTrace({
      baseItems: baseCoerced,
      newKey: keyCoerced,
      dataType: nextType,
      order,
    });

    setDataType(nextType);
    setItems(previewRun.finalArray.slice());
    setPendingInsert({ base: baseCoerced, key: keyCoerced });
    setActivePresetId(null);
    setMode("heap-insert");
    setCurrentIndex(0);
    setIsPlaying(true);
    setInsertInput("");
  };

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((playing) => {
      if (!playing && safeIndex >= run.steps.length - 1) {
        setCurrentIndex(0);
        return true;
      }
      return !playing;
    });
  }, [safeIndex, run.steps.length]);

  const handleExportCsv = () => {
    const lines = [
      "Position,Starting Value,Final Value",
      ...run.initialArray.map(
        (val, idx) => `${idx + 1},"${String(val)}","${String(run.finalArray[idx] ?? "")}"`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `algoverse-heapsort-${order}-n${items.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-transparent pt-24 pb-16">
      <div className="mx-auto max-w-[1360px] space-y-4 px-4 sm:px-6">
        {/* Clean Header Row */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Binary Heap Sort
              </h1>
              <span className="rounded-md border border-[#5ea4ff]/35 bg-[#5ea4ff]/12 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#93c5fd]">
                Worst-Case Guarantee · O(n log n)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Watch Phase 1 build a complete binary heap in O(n), then Phase 2 extract sorted keys one by one.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switch */}
            <div className="inline-flex rounded-lg border border-white/10 bg-[#0d1016] p-1 font-mono text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("heapsort");
                  setPendingInsert(null);
                  setCurrentIndex(0);
                  setIsPlaying(false);
                }}
                className={cn(
                  "h-8 cursor-pointer rounded-md px-3 transition-colors",
                  mode === "heapsort"
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Full Heap Sort
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("build-heap");
                  setPendingInsert(null);
                  setCurrentIndex(0);
                  setIsPlaying(false);
                }}
                className={cn(
                  "h-8 cursor-pointer rounded-md px-3 transition-colors",
                  mode === "build-heap"
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Build Heap Only
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              aria-expanded={showSettings}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors",
                showSettings
                  ? "border-white/30 bg-[#171b24] text-white"
                  : "border-white/10 bg-[#0d1016] text-slate-300 hover:border-white/25 hover:text-white"
              )}
            >
              <Settings2 className="h-3.5 w-3.5" />
              Options
            </button>
          </div>
        </div>

        {/* Collapsible Options Bar (Max-Heap vs Min-Heap + Save Run + History + Export CSV) */}
        {showSettings && (
          <div className="glass-panel rounded-xl px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-slate-400">
                <span>Heap Type</span>
                <select
                  value={order}
                  onChange={(e) => {
                    setOrder(e.target.value as HeapOrder);
                    setPendingInsert(null);
                    if (mode === "heap-insert") setMode("heapsort");
                    setCurrentIndex(0);
                    setIsPlaying(false);
                  }}
                  className="h-8 cursor-pointer rounded-md border border-white/12 bg-[#141821] px-2.5 font-mono text-xs text-white outline-none"
                >
                  <option value="max">Max-Heap (Sorts Ascending)</option>
                  <option value="min">Min-Heap (Sorts Descending)</option>
                </select>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <SaveRunAndHistoryButtons
                  disabled={items.length === 0}
                  historyOpen={showHistory}
                  onToggleHistory={() => setShowHistory((v) => !v)}
                  onSaved={(created) => {
                    prependRun(created);
                    setRunActionError(null);
                  }}
                  onStatusError={setRunActionError}
                  buildPayload={() => ({
                    algorithm: mode,
                    title: `${
                      mode === "build-heap"
                        ? "Build Heap"
                        : mode === "heap-insert"
                        ? "Heap Insert"
                        : "Binary Heap Sort"
                    } (${order === "max" ? "Max" : "Min"}) · ${items.length} items`,
                    dataType,
                    itemCount: items.length,
                    comparisons: finalStep?.metrics.comparisons ?? 0,
                    swaps: finalStep?.metrics.swaps ?? 0,
                    totalUs: Number(run.totalRealComputeUs.toFixed(2)),
                    stageTimings: run.stageTimings,
                    config: {
                      mode,
                      order,
                      items,
                    },
                  })}
                />

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-[#141821] px-3 font-mono text-xs text-slate-200 transition-colors hover:border-white/30 hover:text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {runActionError && (
              <p role="alert" className="mt-2 font-mono text-[11px] text-[#f19b85]">
                {runActionError}
              </p>
            )}

            {showHistory && (
              <SavedRunsHistoryList
                runs={savedRuns}
                loading={runsLoading}
                offline={runsOffline}
                error={runsError}
                onRefresh={() => void refreshSavedRuns()}
                onDeleteRun={removeRun}
                onLoadRun={handleLoadSavedRun}
                canLoadRun={(saved) => Array.isArray(saved.config?.items)}
              />
            )}
          </div>
        )}

        {/* Scenario Strip + Live Insert Key (PDF Page 33) + Edit/Upload Drawer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[11px] text-slate-500">Examples:</span>
            {QUICK_SCENARIOS.map((sc) => {
              const selected = activePresetId === sc.presetId;
              return (
                <button
                  key={sc.presetId}
                  type="button"
                  title={sc.hint}
                  onClick={() => handleSelectScenario(sc.presetId)}
                  className={cn(
                    "cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                    selected
                      ? "border-white/35 bg-[#1b202b] text-white"
                      : "border-white/10 bg-[#0d1016] text-slate-400 hover:border-white/25 hover:text-slate-100"
                  )}
                >
                  {sc.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Insert Key with Bubble-Up animation (PDF Page 33 signature!) */}
            <form onSubmit={handleLiveInsertKey} className="flex items-center gap-1.5">
              <input
                type="text"
                value={insertInput}
                onChange={(e) => setInsertInput(e.target.value)}
                placeholder={dataType === "string" ? "Insert name..." : "Insert key (e.g. 40)..."}
                aria-label="Insert a key into the heap"
                className="h-9 w-36 rounded-lg border border-white/12 bg-[#0e1219] px-2.5 font-mono text-xs text-white placeholder:text-slate-500 outline-none focus:border-white/35 sm:w-40"
              />
              <button
                type="submit"
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[#5ea4ff]/40 bg-[#162238] px-3 text-xs font-medium text-[#93c5fd] transition-colors hover:border-[#5ea4ff] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Insert Key
              </button>
            </form>

            <button
              type="button"
              onClick={() => setShowDataDrawer((v) => !v)}
              aria-expanded={showDataDrawer}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors",
                showDataDrawer
                  ? "border-[#ebe2be]/50 bg-[#ebe2be] text-[#14161b]"
                  : "border-white/14 bg-[#0e1219] text-slate-200 hover:border-white/30 hover:text-white"
              )}
            >
              <Upload className="h-3.5 w-3.5" />
              {showDataDrawer ? "Hide Data Panel" : "Edit / Upload Data"}
            </button>
          </div>
        </div>

        {/* Collapsible Custom Data & CSV/JSON Upload Panel */}
        {showDataDrawer && (
          <DataInputPanel
            items={items}
            dataType={dataType}
            presets={HEAPSORT_PRESETS}
            onChangeData={handleDataChange}
            onResetRun={() => {
              setIsPlaying(false);
              setCurrentIndex(0);
            }}
            onClose={() => setShowDataDrawer(false)}
          />
        )}

        {/* Live Insert Banner when watching HEAP-INSERT bubble-up */}
        {mode === "heap-insert" && (
          <div className="glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#5ea4ff]/35 px-4 py-3">
            <p className="text-xs text-[#93c5fd]">
              Watching <strong className="text-white">Live Heap Insert (Bubble-Up)</strong> — your new key climbs to its right spot in O(log n).
            </p>
            <button
              type="button"
              onClick={() => {
                setMode("heapsort");
                setPendingInsert(null);
                setCurrentIndex(0);
                setIsPlaying(true);
              }}
              data-keep-white="true"
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563eb] px-3.5 text-xs font-semibold text-white hover:bg-[#3b82f6]"
            >
              Sort This Updated Heap →
            </button>
          </div>
        )}

        {/* Calm 2-Column Main Workbench */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* LEFT: Matte Binary Tree + Fullscreen/Zoom Shell + Scrubber */}
          <div className="xl:col-span-8">
            {(() => {
              const isLargeHeap = items.length > 15;
              const effectiveFocus =
                treeFocusMode === "focus" || (treeFocusMode === "auto" && isLargeHeap);

              const viewModeToggle = (
                <div className="inline-flex rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setVisualMode("tree")}
                    title="Binary Tree + Array Tiles view (supports all dataset sizes)"
                    className={cn(
                      "inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2.5 transition-colors",
                      visualMode === "tree"
                        ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                        : "text-slate-400 hover:text-white"
                    )}
                  >
                    <GitFork className="h-3 w-3" />
                    Tree &amp; Tiles
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisualMode("bars")}
                    className={cn(
                      "inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2.5 transition-colors",
                      visualMode === "bars"
                        ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                        : "text-slate-400 hover:text-white"
                    )}
                  >
                    <BarChart2 className="h-3 w-3" />
                    Matte Bars
                  </button>
                </div>
              );

              const fullscreenBottomLeftControls = (
                <>
                  {viewModeToggle}
                  {visualMode === "tree" && (
                    <div className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
                      <button
                        type="button"
                        disabled={!isLargeHeap}
                        onClick={() => setTreeFocusMode("focus")}
                        title={
                          isLargeHeap
                            ? "Focus camera onto active heap branch"
                            : "Full tree already fits cleanly for smaller heaps"
                        }
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded px-2 transition-colors",
                          !isLargeHeap
                            ? "cursor-not-allowed text-slate-600"
                            : effectiveFocus
                            ? "cursor-pointer bg-[#ebe2be] font-semibold text-[#14161b]"
                            : "cursor-pointer text-slate-400 hover:text-white"
                        )}
                      >
                        <Focus className="h-3 w-3" />
                        Focus
                      </button>
                      <button
                        type="button"
                        disabled={!isLargeHeap}
                        onClick={() => setTreeFocusMode("full")}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded px-2 transition-colors",
                          !isLargeHeap
                            ? "cursor-not-allowed text-slate-600"
                            : !effectiveFocus
                            ? "cursor-pointer bg-[#ebe2be] font-semibold text-[#14161b]"
                            : "cursor-pointer text-slate-400 hover:text-white"
                        )}
                      >
                        <Maximize2 className="h-3 w-3" />
                        Full Tree
                      </button>
                    </div>
                  )}
                </>
              );

              return (
                <SimulatorViewportShell
                  title="Binary Heap Sort"
                  stageLabel={currentStep.stageLabel}
                  stepDescription={currentStep.description}
                  headerControls={viewModeToggle}
                  fullscreenBottomLeftControls={fullscreenBottomLeftControls}
                  normalBodyHeightClass="h-[520px] sm:h-[540px]"
                  playbackProps={{
                    steps: run.steps,
                    currentIndex: safeIndex,
                    isPlaying,
                    speedMs,
                    onSeek: (idx) => {
                      setIsPlaying(false);
                      setCurrentIndex(idx);
                    },
                    onTogglePlay: handleTogglePlay,
                    onSpeedChange: setSpeedMs,
                  }}
                >
                  {({ isFullscreen, zoom, resetSignal }) =>
                    items.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                        <p className="font-display text-lg font-medium text-white">Heap is empty</p>
                        <p className="text-xs text-slate-400">
                          Pick an example above, type a key into <strong>Insert Key</strong>, or upload a file.
                        </p>
                      </div>
                    ) : (
                      <HeapSortStage
                        step={currentStep}
                        dataType={dataType}
                        visualMode={visualMode}
                        treeMode={treeFocusMode}
                        onTreeModeChange={(m) => setTreeFocusMode(m)}
                        hideTreeControls={isFullscreen}
                        zoom={zoom}
                        resetSignal={resetSignal}
                      />
                    )
                  }
                </SimulatorViewportShell>
              );
            })()}
          </div>

          {/* RIGHT: Clean 2-Tab Inspector (Locked height matches stage to prevent scroll jumping) */}
          <div className="glass-panel flex flex-col overflow-hidden rounded-xl xl:col-span-4 xl:h-[714px]">
            <div className="grid grid-cols-2 border-b border-white/8 bg-[#0b0d12] p-1 font-mono text-xs">
              <button
                type="button"
                onClick={() => setInspectorTab("code")}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg transition-colors",
                  inspectorTab === "code"
                    ? "bg-[#171b24] font-semibold text-white"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <Code2 className="h-3.5 w-3.5" />
                Code Trace
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab("complexity")}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg transition-colors",
                  inspectorTab === "complexity"
                    ? "bg-[#171b24] font-semibold text-white"
                    : "text-slate-400 hover:text-slate-200"
                )}
              >
                <Gauge className="h-3.5 w-3.5" />
                Speed &amp; Time
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {inspectorTab === "code" ? (
                <HeapPseudocodePanel
                  mode={mode}
                  order={order}
                  step={currentStep}
                  initialArray={run.initialArray}
                />
              ) : (
                <HeapTimingHUD run={run} step={currentStep} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
