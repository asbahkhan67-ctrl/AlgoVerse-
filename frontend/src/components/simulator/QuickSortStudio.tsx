"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BarChart2,
  Code2,
  Download,
  Focus,
  Gauge,
  LayoutGrid,
  Maximize2,
  Settings2,
  Shuffle,
  Upload,
} from "lucide-react";
import { DataInputPanel } from "@/components/simulator/DataInputPanel";
import { PseudocodeTracePanel } from "@/components/simulator/PseudocodeTracePanel";
import { QuickSortStage, type StageVisualMode } from "@/components/simulator/QuickSortStage";
import {
  SavedRunsHistoryList,
  SaveRunAndHistoryButtons,
  useSavedRunsHistory,
} from "@/components/simulator/SavedRunsPanel";
import { SimulatorViewportShell } from "@/components/simulator/SimulatorViewportShell";
import type { TreeFocusMode } from "@/components/simulator/SplitTreeDiagram";
import { StageTimingHUD } from "@/components/simulator/StageTimingHUD";
import { QUICKSORT_PRESETS } from "@/engine/presets";
import { generateQuickSortTrace } from "@/engine/quicksort";
import { generateFisherYatesTrace } from "@/engine/shuffle";
import type {
  DataItem,
  DataValueType,
  PartitionScheme,
  PivotStrategy,
  QuickSortMode,
} from "@/engine/types";
import type { SavedRun } from "@/lib/api";
import { cn } from "@/lib/utils";

const PIVOT_OPTIONS: Array<{ value: PivotStrategy; label: string }> = [
  { value: "leftmost", label: "First item (Left-most)" },
  { value: "middle", label: "Middle item" },
  { value: "rightmost", label: "Last item (Right-most)" },
  { value: "random", label: "Random item" },
  { value: "median3", label: "Median of 3 (Smart)" },
];

// Primary 1-click scenario shortcuts shown directly above the stage
const QUICK_SCENARIOS = [
  { presetId: "best-case-balanced", label: "Best Case", hint: "Balanced splits · Fast" },
  { presetId: "average-case-random", label: "Average Case", hint: "Random order · Typical" },
  { presetId: "slide-21-presorted-trap", label: "Worst-Case Scenario", hint: "Already sorted · Slow O(n²)" },
  { presetId: "slide-15-strings", label: "Names Example", hint: "Alphabetical string sorting demo" },
  { presetId: "large-random-36", label: "36 Items", hint: "Larger bar view" },
] as const;

export function QuickSortStudio() {
  const searchParams = useSearchParams();
  const modeParam = searchParams.get("mode");
  const initialModeParam: QuickSortMode =
    modeParam === "shuffle" ? "fisher-yates-shuffle" : "quicksort-hoare";

  // Start on Best Case balanced example so the Split Tree + Array Tiles look crystal clear immediately
  const defaultPreset = QUICKSORT_PRESETS[0];
  const [items, setItems] = useState<DataItem[]>(() => defaultPreset.items.slice());
  const [dataType, setDataType] = useState<DataValueType>(defaultPreset.dataType);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPreset.id);
  const [mode, setMode] = useState<QuickSortMode>(initialModeParam);
  const [lastSyncedParam, setLastSyncedParam] = useState<string | null>(modeParam);
  const [scheme, setScheme] = useState<PartitionScheme>("hoare");
  const [pivotStrategy, setPivotStrategy] = useState<PivotStrategy>("leftmost");
  const [visualMode, setVisualMode] = useState<StageVisualMode>("tiles");
  const [treeFocusMode, setTreeFocusMode] = useState<TreeFocusMode>("auto");
  const [inspectorTab, setInspectorTab] = useState<"code" | "complexity">("code");
  const [showDataDrawer, setShowDataDrawer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [runActionError, setRunActionError] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(1);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(480);

  // Sync mode when navigating between /simulator/quicksort and /simulator/quicksort?mode=shuffle
  if (modeParam !== lastSyncedParam) {
    setLastSyncedParam(modeParam);
    setMode(modeParam === "shuffle" ? "fisher-yates-shuffle" : "quicksort-hoare");
    setCurrentIndex(0);
    setIsPlaying(false);
  }

  const run = useMemo(() => {
    let s = 104729 + shuffleSeed * 7919 + items.length * 31;
    const rng = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    if (mode === "fisher-yates-shuffle") {
      return generateFisherYatesTrace(items, dataType, rng);
    }
    return generateQuickSortTrace({
      input: items,
      dataType,
      mode,
      scheme,
      pivotStrategy,
      rng,
    });
  }, [items, dataType, mode, scheme, pivotStrategy, shuffleSeed]);

  const safeIndex = Math.min(currentIndex, Math.max(0, run.steps.length - 1));
  const currentStep = run.steps[safeIndex] ?? run.steps[0];
  const finalStep = run.steps[run.steps.length - 1] ?? currentStep;
  const cls = run.inputClassification;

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

    if (
      cfg.mode === "quicksort-hoare" ||
      cfg.mode === "hoare-partition" ||
      cfg.mode === "fisher-yates-shuffle"
    ) {
      setMode(cfg.mode);
    }
    if (cfg.scheme === "hoare" || cfg.scheme === "lomuto") {
      setScheme(cfg.scheme);
    }
    if (
      cfg.pivotStrategy === "leftmost" ||
      cfg.pivotStrategy === "rightmost" ||
      cfg.pivotStrategy === "middle" ||
      cfg.pivotStrategy === "random" ||
      cfg.pivotStrategy === "median3"
    ) {
      setPivotStrategy(cfg.pivotStrategy);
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
  }, []);

  const handleSelectScenario = (presetId: string) => {
    const preset = QUICKSORT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setIsPlaying(false);
    setCurrentIndex(0);
    setItems(preset.items.slice());
    setDataType(preset.dataType);
    setActivePresetId(preset.id);
    if (mode === "fisher-yates-shuffle") setMode("quicksort-hoare");
  };

  const handleTriggerShuffle = useCallback(() => {
    if (items.length < 2) return;
    setMode("fisher-yates-shuffle");
    setShuffleSeed((n) => n + 1);
    setCurrentIndex(0);
    setIsPlaying(true);
  }, [items.length]);

  const handleApplyShuffledAndSort = useCallback(() => {
    const randomized = run.finalArray.slice();
    setItems(randomized);
    setActivePresetId(null);
    setMode("quicksort-hoare");
    setCurrentIndex(0);
    setIsPlaying(true);
  }, [run.finalArray]);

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
      "Position,Starting Value,Sorted Value",
      ...run.initialArray.map(
        (val, idx) => `${idx + 1},"${String(val)}","${String(run.finalArray[idx] ?? "")}"`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `algoverse-${mode}-n${items.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scenarioTone =
    cls.scenarioLabel === "Worst-Case Scenario"
      ? "border-[#d95f43]/40 bg-[#d95f43]/12 text-[#f19b85]"
      : cls.scenarioLabel === "Best Case"
      ? "border-[#5ea4ff]/35 bg-[#5ea4ff]/12 text-[#93c5fd]"
      : "border-white/12 bg-white/5 text-slate-200";

  return (
    <div className="min-h-screen bg-transparent pt-24 pb-16">
      <div className="mx-auto max-w-[1360px] space-y-4 px-4 sm:px-6">
        {/* Clean Single Header Row */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Quick Sort Visualizer
              </h1>
              <span
                className={cn(
                  "rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-medium",
                  scenarioTone
                )}
              >
                {cls.scenarioLabel} · {cls.expectedAsymptotic}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Watch how Quick Sort picks a pivot, splits items into smaller groups, and sorts step by step.
            </p>
          </div>

          {/* Primary Mode Switch + Settings */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-white/10 bg-[#0d1016] p-1 font-mono text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("quicksort-hoare");
                  setCurrentIndex(0);
                  setIsPlaying(false);
                }}
                className={cn(
                  "h-8 cursor-pointer rounded-md px-3 transition-colors",
                  mode === "quicksort-hoare"
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Quick Sort
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("hoare-partition");
                  setCurrentIndex(0);
                  setIsPlaying(false);
                }}
                className={cn(
                  "h-8 cursor-pointer rounded-md px-3 transition-colors",
                  mode === "hoare-partition"
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Single Partition
              </button>
              <button
                type="button"
                disabled={items.length < 2}
                onClick={handleTriggerShuffle}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  mode === "fisher-yates-shuffle"
                    ? "bg-[#e6b333] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle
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

        {/* Collapsible Advanced Options Bar (Hidden by default so screen stays clean!) */}
        {showSettings && (
          <div className="glass-panel rounded-xl px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                {mode === "quicksort-hoare" && (
                  <label className="flex items-center gap-2 text-slate-400">
                    <span>Partition Method</span>
                    <select
                      value={scheme}
                      onChange={(e) => {
                        setScheme(e.target.value as PartitionScheme);
                        setCurrentIndex(0);
                        setIsPlaying(false);
                      }}
                      className="h-8 cursor-pointer rounded-md border border-white/12 bg-[#141821] px-2.5 font-mono text-xs text-white outline-none"
                    >
                      <option value="hoare">Hoare (Two-pointer)</option>
                      <option value="lomuto">Lomuto (Single-scan)</option>
                    </select>
                  </label>
                )}

                {mode !== "fisher-yates-shuffle" && (
                  <label className="flex items-center gap-2 text-slate-400">
                    <span>Pivot Choice</span>
                    <select
                      value={pivotStrategy}
                      onChange={(e) => {
                        setPivotStrategy(e.target.value as PivotStrategy);
                        setCurrentIndex(0);
                        setIsPlaying(false);
                      }}
                      className="h-8 cursor-pointer rounded-md border border-white/12 bg-[#141821] px-2.5 font-mono text-xs text-white outline-none"
                    >
                      {PIVOT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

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
                    title:
                      mode === "fisher-yates-shuffle"
                        ? `Fisher-Yates Shuffle · ${items.length} items`
                        : mode === "hoare-partition"
                        ? `Single Partition (${scheme}) · ${items.length} items`
                        : `Quick Sort (${scheme}, ${pivotStrategy}) · ${cls.scenarioLabel}`,
                    dataType,
                    itemCount: items.length,
                    comparisons: finalStep?.metrics.comparisons ?? 0,
                    swaps: finalStep?.metrics.swaps ?? 0,
                    totalUs: Number(run.totalRealComputeUs.toFixed(2)),
                    stageTimings: run.stageTimings,
                    config: {
                      mode,
                      scheme,
                      pivotStrategy,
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

        {/* One-Click Plain-English Scenario Strip + Edit/Upload Data Trigger */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-mono text-[11px] text-slate-500">Try a scenario:</span>
            {QUICK_SCENARIOS.map((sc) => {
              const selected = activePresetId === sc.presetId;
              return (
                <button
                  key={sc.presetId}
                  type="button"
                  title={sc.hint}
                  onClick={() => handleSelectScenario(sc.presetId)}
                  className={cn(
                    "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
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

          <button
            type="button"
            onClick={() => setShowDataDrawer((v) => !v)}
            aria-expanded={showDataDrawer}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors",
              showDataDrawer
                ? "border-[#ebe2be]/50 bg-[#ebe2be] text-[#14161b]"
                : "border-white/14 bg-[#0e1219] text-slate-200 hover:border-white/30 hover:text-white"
            )}
          >
            <Upload className="h-3.5 w-3.5" />
            {showDataDrawer ? "Hide Data Panel" : "Edit / Upload Data"}
          </button>
        </div>

        {/* Collapsible Custom Data & File Ingestion Panel */}
        {showDataDrawer && (
          <DataInputPanel
            items={items}
            dataType={dataType}
            onChangeData={handleDataChange}
            onTriggerShuffle={handleTriggerShuffle}
            onResetRun={() => {
              setIsPlaying(false);
              setCurrentIndex(0);
            }}
            onClose={() => setShowDataDrawer(false)}
          />
        )}

        {/* Plain-English Worst-Case Scenario Banner (Appears automatically when list is sorted/reversed) */}
        {mode !== "fisher-yates-shuffle" && cls.isWorstCaseTrap && cls.trapWarning && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d95f43]/40 bg-[#231514] px-4 py-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d95f43]" />
              <div className="text-xs leading-relaxed text-[#f6d6cd]">
                <strong className="font-semibold text-white">Worst-Case Scenario (Slow — O(n²)): </strong>
                {cls.plainExplanation}
              </div>
            </div>
            <button
              type="button"
              onClick={handleTriggerShuffle}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#d95f43] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#e17056]"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle to Fix
            </button>
          </div>
        )}

        {/* Shuffle-to-Sort Bridge when watching Shuffle */}
        {mode === "fisher-yates-shuffle" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6b333]/35 bg-[#1e1a10] px-4 py-3">
            <p className="text-xs text-[#f2dfab]">
              Watching <strong className="text-white">Fisher-Yates Shuffle</strong> — scrambling the order evenly so Quick Sort avoids a Worst-Case Scenario.
            </p>
            <button
              type="button"
              onClick={handleApplyShuffledAndSort}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#e6b333] px-3.5 text-xs font-semibold text-[#14161b] transition-colors hover:bg-[#eec251]"
            >
              Sort This Shuffled List →
            </button>
          </div>
        )}

        {/* Calm 2-Column Main Workbench */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* LEFT: Primary Matte Studio Stage + Fullscreen/Zoom Shell + Playback */}
          <div className="xl:col-span-8">
            {(() => {
              const isLargeTree = currentStep.recursionTree.length > 12 || items.length > 16;
              const effectiveFocus =
                treeFocusMode === "focus" || (treeFocusMode === "auto" && isLargeTree);

              const viewModeToggle = (
                <div className="inline-flex rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setVisualMode("tiles")}
                    title="Tree + Array Tiles view (supports all dataset sizes)"
                    className={cn(
                      "inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2.5 transition-colors",
                      visualMode === "tiles"
                        ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                        : "text-slate-400 hover:text-white"
                    )}
                  >
                    <LayoutGrid className="h-3 w-3" />
                    Tiles &amp; Tree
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
                  {visualMode === "tiles" && mode === "quicksort-hoare" && (
                    <div className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
                      <button
                        type="button"
                        disabled={!isLargeTree}
                        onClick={() => setTreeFocusMode("focus")}
                        title={
                          isLargeTree
                            ? "Focus camera onto active split branch"
                            : "Full tree already fits cleanly for smaller arrays"
                        }
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded px-2 transition-colors",
                          !isLargeTree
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
                        disabled={!isLargeTree}
                        onClick={() => setTreeFocusMode("full")}
                        className={cn(
                          "inline-flex h-7 items-center gap-1 rounded px-2 transition-colors",
                          !isLargeTree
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
                  title="Quick Sort Visualizer"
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
                        <p className="font-display text-lg font-medium text-white">No items yet</p>
                        <p className="text-xs text-slate-400">
                          Pick a scenario above or click <strong>Edit / Upload Data</strong> to add numbers or names.
                        </p>
                      </div>
                    ) : (
                      <QuickSortStage
                        step={currentStep}
                        dataType={dataType}
                        mode={mode}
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

          {/* RIGHT: Clean 2-Tab Inspector (Locked desktop height matches workbench to prevent jump) */}
          <div className="glass-panel flex flex-col overflow-hidden rounded-xl xl:col-span-4 xl:h-[714px]">
            {/* Simple 2-Tab Bar */}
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
                <PseudocodeTracePanel
                  mode={mode}
                  scheme={run.scheme}
                  step={currentStep}
                  initialArray={run.initialArray}
                />
              ) : (
                <StageTimingHUD
                  run={run}
                  step={currentStep}
                  onTriggerShuffle={handleTriggerShuffle}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
