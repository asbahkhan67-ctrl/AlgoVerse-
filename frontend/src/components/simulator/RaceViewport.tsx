"use client";

import { useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { BarChart2, Flag, GitFork, X } from "lucide-react";
import { BinaryHeapTreeSVG } from "@/components/simulator/HeapSortStage";
import { getDensityBarMetrics } from "@/components/simulator/SimulatorViewportShell";
import {
  SplitTreeDiagram,
  type TreeFocusMode,
} from "@/components/simulator/SplitTreeDiagram";
import type { DataItem, DataValueType, RaceAlgorithmId, SimulationStep } from "@/engine/types";
import { useStageTheme, type StageThemePalette } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

export const RACE_ALGORITHM_OPTIONS: Array<{
  id: RaceAlgorithmId;
  label: string;
  shortLabel: string;
  supportsTree: boolean;
}> = [
  { id: "quicksort-hoare", label: "Quick Sort (Hoare)", shortLabel: "Quick Sort", supportsTree: true },
  { id: "heapsort", label: "Binary Heap Sort", shortLabel: "Heap Sort", supportsTree: true },
  { id: "mergesort", label: "Merge Sort", shortLabel: "Merge Sort", supportsTree: true },
  { id: "insertion-sort", label: "Insertion Sort", shortLabel: "Insertion Sort", supportsTree: false },
];

export function algorithmSupportsTree(algo: RaceAlgorithmId): boolean {
  return algo !== "insertion-sort";
}

export type RaceBadgeTone = "worst" | "best" | "guaranteed" | "average";
export type RaceFinishRank = 1 | 2 | 3 | 4 | "tie" | null;
export type RaceLaneViewMode = "bars" | "tree";

interface RaceViewportProps {
  laneId: string;
  laneLabel: string;
  algorithm: RaceAlgorithmId;
  onAlgorithmChange: (algorithm: RaceAlgorithmId) => void;
  viewMode: RaceLaneViewMode;
  onViewModeChange: (mode: RaceLaneViewMode) => void;
  treeFocus: TreeFocusMode;
  onTreeFocusChange: (mode: "focus" | "full") => void;
  steps: SimulationStep[];
  clampedIndex: number;
  dataType: DataValueType;
  badgeLabel: string;
  badgeTone: RaceBadgeTone;
  isFinished: boolean;
  finishRank: RaceFinishRank;
  isClient: boolean;
  canRemove?: boolean;
  onRemove?: () => void;
  hideTreeControls?: boolean;
  zoom?: number;
  resetSignal?: number;
}

type BarRole = "active" | "swap" | "compare" | "sorted" | "unsorted";

function getBarRole(index1: number, step: SimulationStep, isFinished: boolean): BarRole {
  if (isFinished || step.operation === "complete") return "sorted";
  const h = step.highlights;
  if (h.swapIndices.includes(index1)) return "swap";
  if (h.activeIndices.includes(index1)) return "active";
  if (h.compareIndices.includes(index1)) return "compare";
  if (h.sortedIndices.includes(index1)) return "sorted";
  return "unsorted";
}

function barHex(role: BarRole, st: StageThemePalette): string {
  switch (role) {
    case "active":
      return st.bars.active;
    case "swap":
      return st.bars.swap;
    case "compare":
      return st.bars.compare;
    case "sorted":
      return st.bars.sorted;
    default:
      return st.bars.unsorted;
  }
}

function labelColorClass(role: BarRole, st: StageThemePalette): string {
  switch (role) {
    case "active":
      return st.barLabels.active;
    case "swap":
      return st.barLabels.swap;
    case "compare":
      return st.barLabels.compare;
    case "sorted":
      return st.barLabels.sorted;
    default:
      return st.barLabels.unsorted;
  }
}

function badgeToneClasses(tone: RaceBadgeTone, st: StageThemePalette): string {
  switch (tone) {
    case "worst":
      return "border-[#d95f43]/40 bg-[#d95f43]/12 text-[#f19b85]";
    case "best":
    case "guaranteed":
      return st.sortedBadgeClass;
    default:
      return "border-white/12 bg-white/5 text-slate-200";
  }
}

function finishBadgeLabel(rank: RaceFinishRank): string {
  if (typeof rank === "number") return `FINISHED #${rank}`;
  return "FINISHED";
}

/**
 * Single contender lane for the Multi-Algorithm Race Arena (2 to 4 lanes).
 * Supports both Matte Bars and planar Tree views per lane with locked vertical height.
 */
export function RaceViewport({
  laneId,
  laneLabel,
  algorithm,
  onAlgorithmChange,
  viewMode,
  onViewModeChange,
  treeFocus,
  onTreeFocusChange,
  steps,
  clampedIndex,
  dataType,
  badgeLabel,
  badgeTone,
  isFinished,
  finishRank,
  isClient,
  canRemove = false,
  onRemove,
  hideTreeControls = false,
  zoom = 1,
  resetSignal = 0,
}: RaceViewportProps) {
  const st = useStageTheme();
  const totalSteps = Math.max(1, steps.length);
  const safeStepIndex = Math.min(Math.max(0, clampedIndex), Math.max(0, steps.length - 1));
  const step = steps[safeStepIndex];
  const arr = useMemo(() => step?.arraySnapshot ?? [], [step]);
  const ids = useMemo(() => step?.elementIds ?? [], [step]);
  const n = arr.length;
  const pointers = step?.highlights.pointers;
  const supportsTree = algorithmSupportsTree(algorithm);
  const effectiveView: RaceLaneViewMode =
    viewMode === "tree" && supportsTree ? "tree" : "bars";

  const { minNum, maxNum } = useMemo(() => {
    if (dataType === "string" || arr.length === 0) {
      return { minNum: 0, maxNum: 100 };
    }
    let mn = Infinity;
    let mx = -Infinity;
    for (const v of arr) {
      const num = Number(v);
      if (Number.isFinite(num)) {
        if (num < mn) mn = num;
        if (num > mx) mx = num;
      }
    }
    if (!Number.isFinite(mn) || !Number.isFinite(mx)) {
      return { minNum: 0, maxNum: 100 };
    }
    return { minNum: mn, maxNum: mx };
  }, [arr, dataType]);

  const barHeightPct = (val: DataItem): number => {
    if (dataType === "string") {
      const s = String(val).toUpperCase();
      const code = s.length > 0 ? Math.min(90, Math.max(65, s.charCodeAt(0))) : 75;
      return 20 + ((code - 65) / 25) * 66;
    }
    const num = Number(val);
    if (!Number.isFinite(num) || maxNum === minNum) return 58;
    return 14 + ((num - minNum) / (maxNum - minNum)) * 74;
  };

  const barMetrics = getDensityBarMetrics(n, zoom, {
    baseLarge: 22,
    baseSmall: 18,
    dataType,
  });
  const maxIndex = Math.max(0, steps.length - 1);
  const progressPct =
    n === 0 ? 0 : maxIndex === 0 ? 100 : Math.min(100, Math.round((safeStepIndex / maxIndex) * 100));

  return (
    <section
      aria-label={laneLabel}
      className="glass-panel flex min-w-0 flex-col overflow-hidden rounded-xl"
    >
      {/* Lane Header */}
      <div className="stage-header flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
            {laneLabel}
          </span>
          <select
            aria-label={`${laneLabel} algorithm`}
            value={algorithm}
            onChange={(e) => onAlgorithmChange(e.target.value as RaceAlgorithmId)}
            className="h-7 cursor-pointer rounded-md border border-white/12 bg-[#141821] px-2 font-mono text-[11.5px] font-medium text-white outline-none transition-colors hover:border-white/25 focus:border-white/35"
          >
            {RACE_ALGORITHM_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {supportsTree ? (
            <div className="inline-flex rounded border border-white/10 bg-[#0b0d12] p-0.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => onViewModeChange("bars")}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 transition-colors",
                  effectiveView === "bars"
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <BarChart2 className="h-2.5 w-2.5" />
                Bars
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("tree")}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 transition-colors",
                  effectiveView === "tree"
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <GitFork className="h-2.5 w-2.5" />
                Tree
              </button>
            </div>
          ) : (
            <span className="rounded border border-white/8 bg-[#0b0d12] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-500">
              Bars only
            </span>
          )}

          <span
            className={cn(
              "rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-medium",
              badgeToneClasses(badgeTone, st)
            )}
          >
            {badgeLabel}
          </span>

          {isFinished && n > 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold",
                finishRank === 1
                  ? st.sortedBadgeClass
                  : finishRank === 2
                  ? "border-[#e6b333]/45 bg-[#e6b333]/14 text-[#f2dfab]"
                  : "border-white/20 bg-white/8 text-slate-200"
              )}
            >
              <Flag className="h-2.5 w-2.5" />
              {finishBadgeLabel(finishRank)}
            </span>
          )}

          {canRemove && onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${laneLabel}`}
              title={`Remove ${laneLabel}`}
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-white/10 bg-[#141821] text-slate-400 transition-colors hover:border-[#d95f43]/50 hover:text-[#f19b85]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Fixed-Height Lane Stage (Bars or Planar Tree) */}
      <div className="stage-canvas h-[245px] px-3 pt-2.5 pb-1.5 sm:px-4">
        {!step || n === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-center">
            <p className="font-display text-sm font-medium text-white">No keys loaded</p>
            <p className="text-xs text-slate-400">
              Select a scenario above or open Edit / Upload Data to add items.
            </p>
          </div>
        ) : effectiveView === "tree" ? (
          algorithm === "heapsort" ? (
            <BinaryHeapTreeSVG
              step={step}
              treeView={treeFocus}
              onTreeViewChange={onTreeFocusChange}
              compact
              hideInternalControls={hideTreeControls}
              zoom={zoom}
              resetSignal={resetSignal}
            />
          ) : (
            <SplitTreeDiagram
              nodes={step.recursionTree}
              totalN={n}
              title={algorithm === "mergesort" ? "Merge Tree" : "Split Tree"}
              treeMode={treeFocus}
              onTreeModeChange={onTreeFocusChange}
              compact
              hideInternalControls={hideTreeControls}
              zoom={zoom}
              resetSignal={resetSignal}
            />
          )
        ) : (
          <div className="w-full overflow-x-auto overflow-y-hidden pb-1">
            <LayoutGroup id={laneId}>
              <div style={barMetrics.trackStyle}>
                <div
                  className={cn(
                    "relative flex h-[196px] items-end border-b border-white/15 px-1 pt-6",
                    barMetrics.slotPx < 14 ? "gap-[2px]" : "gap-[3px]"
                  )}
                >
                  {arr.map((val, idx0) => {
                    const idx1 = idx0 + 1;
                    const itemId = ids[idx0] ?? `el-${idx0}`;
                    const role = getBarRole(idx1, step, isFinished);
                    const pct = barHeightPct(val);
                    const isI = !isFinished && pointers?.i === idx1;
                    const isJ = !isFinished && pointers?.j === idx1;

                    return (
                      <motion.div
                        key={itemId}
                        layout="position"
                        transition={{ type: "spring", stiffness: 290, damping: 26 }}
                        className="flex h-full min-w-[4px] flex-1 flex-col items-center justify-end"
                      >
                        {(isI || isJ) && (
                          <div className="mb-1 flex flex-col items-center leading-none">
                            <div className="flex items-center gap-0.5 font-mono text-[10px] font-semibold whitespace-nowrap">
                              {isI && <span className={st.pointerPrimaryClass}>i</span>}
                              {isJ && <span className={st.pointerSecondaryClass}>j</span>}
                            </div>
                            <span
                              aria-hidden="true"
                              className={cn(
                                "mt-0.5 h-1.5 w-[1.5px] rounded-full",
                                isI && isJ
                                  ? "bg-[#ebe2be]"
                                  : isI
                                  ? st.pointerPrimaryBgClass
                                  : st.pointerSecondaryBgClass
                              )}
                            />
                          </div>
                        )}

                        <motion.div
                          layout
                          animate={{
                            y: role === "swap" ? -6 : role === "active" ? -3 : 0,
                          }}
                          transition={{ type: "spring", stiffness: 300, damping: 26 }}
                          style={{
                            height: `${pct}%`,
                            backgroundColor: barHex(role, st),
                          }}
                          className="w-full rounded-t-[3px] transition-colors duration-150"
                          title={`A[${idx1}] = ${String(val)}`}
                        />
                      </motion.div>
                    );
                  })}
                </div>

                <div
                  className={cn(
                    "flex px-1",
                    barMetrics.slotPx < 14 ? "gap-[2px]" : "gap-[3px]",
                    barMetrics.verticalLabels ? "min-h-[26px] pt-1.5 pb-0.5" : "min-h-[18px] pt-1.5 pb-0.5"
                  )}
                >
                  {arr.map((val, idx0) => {
                    const idx1 = idx0 + 1;
                    const role = getBarRole(idx1, step, isFinished);
                    return (
                      <div
                        key={idx1}
                        className="flex min-w-[4px] flex-1 items-start justify-center overflow-visible"
                        title={`Position ${idx1}: ${String(val)}`}
                      >
                        <span
                          style={{ fontSize: `${barMetrics.labelFontPx}px` }}
                          className={cn(
                            "block text-center font-mono leading-none tracking-[-0.03em] tabular-nums whitespace-nowrap",
                            barMetrics.verticalLabels && "[writing-mode:vertical-rl] rotate-180",
                            labelColorClass(role, st)
                          )}
                        >
                          {String(val).slice(0, 5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </LayoutGroup>
          </div>
        )}
      </div>

      {/* Thin Progress Bar */}
      <div
        className="h-1 w-full bg-white/[0.06]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progressPct}
        aria-label={`${laneLabel} sort progress`}
      >
        <div
          className="h-full transition-[width,background-color] duration-150"
          style={{
            width: `${progressPct}%`,
            backgroundColor: isFinished && n > 0 ? st.bars.sorted : st.bars.active,
          }}
        />
      </div>

      {/* Live Metric Strip */}
      <div className="grid grid-cols-2 gap-2 border-t border-white/8 bg-[#121419] px-3.5 py-2 font-mono sm:grid-cols-4">
        <div>
          <div className="text-[10px] text-slate-500">Step</div>
          <div className="text-xs font-semibold text-white tabular-nums">
            {n === 0 ? "0 / 0" : `${safeStepIndex + 1} / ${totalSteps}`}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Comparisons</div>
          <div className="text-xs font-semibold text-[#ebe2be] tabular-nums">
            {step?.metrics.comparisons ?? 0}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Swaps</div>
          <div className="text-xs font-semibold text-[#bfa2d6] tabular-nums">
            {step?.metrics.swaps ?? 0}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500">Real Time (µs)</div>
          <div className={cn("text-xs font-semibold tabular-nums", st.sortedTextClass)}>
            {isClient && step ? `${step.metrics.cumulativeRealUs.toFixed(1)} µs` : "—"}
          </div>
        </div>
      </div>

      {/* Locked 1-line description footer so 2x2 grid rows stay flush */}
      <div className="flex h-9 items-center border-t border-white/8 bg-[#0e1117] px-3.5">
        <p
          className="w-full truncate text-xs text-slate-300"
          title={step?.description ?? "Ready to race."}
        >
          {step?.description ?? "Ready to race."}
        </p>
      </div>
    </section>
  );
}
