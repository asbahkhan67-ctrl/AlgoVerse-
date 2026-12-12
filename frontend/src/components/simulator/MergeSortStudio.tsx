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
  Settings2,
  Upload,
} from "lucide-react";
import { DataInputPanel } from "@/components/simulator/DataInputPanel";
import { ExtraSortInspector } from "@/components/simulator/ExtraSortInspector";
import { MergeSortStage, type MergeVisualMode } from "@/components/simulator/MergeSortStage";
import {
  SavedRunsHistoryList,
  SaveRunAndHistoryButtons,
  useSavedRunsHistory,
} from "@/components/simulator/SavedRunsPanel";
import { SimulatorViewportShell } from "@/components/simulator/SimulatorViewportShell";
import type { TreeFocusMode } from "@/components/simulator/SplitTreeDiagram";
import { generateMergeSortTrace } from "@/engine/mergesort";
import { MERGESORT_PRESETS } from "@/engine/presets";
import type { DataItem, DataValueType } from "@/engine/types";
import type { SavedRun } from "@/lib/api";
import { cn } from "@/lib/utils";

const QUICK_SCENARIOS = [
  { presetId: "merge-classic-10", label: "Classic Divide (10)", hint: "Clean balanced divide & merge" },
  { presetId: "merge-already-sorted", label: "Already Sorted", hint: "Still O(n log n) — no slow trap" },
  { presetId: "merge-reverse-12", label: "Reverse Order (12)", hint: "Guaranteed O(n log n) merge" },
  { presetId: "merge-duplicates", label: "Duplicates (Stable)", hint: "Shows stable left-first order" },
  { presetId: "merge-names-10", label: "Names Example", hint: "Alphabetical string sorting" },
  { presetId: "merge-large-36", label: "36 Items", hint: "Scalable divide & merge tree" },
] as const;

export function MergeSortStudio() {
  const defaultPreset = MERGESORT_PRESETS[0];
  const [items, setItems] = useState<DataItem[]>(() => defaultPreset.items.slice());
  const [dataType, setDataType] = useState<DataValueType>(defaultPreset.dataType);
  const [activePresetId, setActivePresetId] = useState<string | null>(defaultPreset.id);
  const [visualMode, setVisualMode] = useState<MergeVisualMode>("tiles");
  const [treeFocusMode, setTreeFocusMode] = useState<TreeFocusMode>("auto");
  const [inspectorTab, setInspectorTab] = useState<"code" | "complexity">("code");
  const [showDataDrawer, setShowDataDrawer] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [runActionError, setRunActionError] = useState<string | null>(null);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(480);

  const run = useMemo(
    () => generateMergeSortTrace({ input: items, dataType }),
    [items, dataType]
  );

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
    setRunActionError(null);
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
    const preset = MERGESORT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setIsPlaying(false);
    setCurrentIndex(0);
    setItems(preset.items.slice());
    setDataType(preset.dataType);
    setActivePresetId(preset.id);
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
      "Position,Starting Value,Sorted Value",
      ...run.initialArray.map(
        (val, idx) => `${idx + 1},"${String(val)}","${String(run.finalArray[idx] ?? "")}"`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mergesort-trace-${items.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isLargeTree = currentStep.recursionTree.length > 12 || items.length > 16;
  const effectiveFocus =
    treeFocusMode === "focus" || (treeFocusMode === "auto" && isLargeTree);

  const viewModeToggle = (
    <div className="inline-flex rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
      <button
        type="button"
        onClick={() => setVisualMode("tiles")}
        title="Divide & Merge Tree + Array Tiles view"
        className={cn(
          "inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2.5 transition-colors",
          visualMode === "tiles"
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
      {visualMode === "tiles" && (
        <div className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
          <button
            type="button"
            disabled={!isLargeTree}
            onClick={() => setTreeFocusMode("focus")}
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
    <div className="min-h-screen bg-transparent pt-24 pb-16">
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 sm:px-6">
        {/* Top Studio Bar */}
        <div className="flex flex-col justify-between gap-3 border-b border-white/8 pb-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Merge Sort Studio
              </h1>
              <span className="rounded-md border border-[#5ea4ff]/35 bg-[#5ea4ff]/12 px-2.5 py-0.5 font-mono text-xs font-medium text-[#93c5fd]">
                Guaranteed · O(n log n)
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Watch top-down divide splitting in halves and stable element-by-element merging in guaranteed O(n log n) time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              Options &amp; History
            </button>
          </div>
        </div>

        {/* Collapsible Save Run / History / Export Bar */}
        {showSettings && (
          <div className="glass-panel rounded-xl px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] text-slate-400">
                Top-Down Recursive Merge Sort · Extra Buffer {run.spaceComplexity} · Stable
              </span>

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
                    algorithm: "mergesort",
                    title: `Merge Sort · ${items.length} ${dataType} items`,
                    dataType,
                    itemCount: items.length,
                    comparisons: finalStep?.metrics.comparisons ?? 0,
                    swaps: finalStep?.metrics.swaps ?? 0,
                    totalUs: Number(run.totalRealComputeUs.toFixed(2)),
                    stageTimings: run.stageTimings,
                    config: {
                      algorithm: "mergesort",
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

        {/* Scenario Pills + Upload Drawer Trigger */}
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

        {showDataDrawer && (
          <DataInputPanel
            items={items}
            dataType={dataType}
            presets={MERGESORT_PRESETS}
            onChangeData={handleDataChange}
            onResetRun={() => {
              setIsPlaying(false);
              setCurrentIndex(0);
            }}
            onClose={() => setShowDataDrawer(false)}
          />
        )}

        {/* Calm 2-Column Main Workbench */}
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <SimulatorViewportShell
              title="Merge Sort Studio"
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
                      Pick an example above or click <strong>Edit / Upload Data</strong> to add keys.
                    </p>
                  </div>
                ) : (
                  <MergeSortStage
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
          </div>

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
              <ExtraSortInspector mode={inspectorTab} run={run} step={currentStep} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
