"use client";

import { useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { Flag } from "lucide-react";
import type { DataItem, DataValueType, RaceAlgorithmId, SimulationStep } from "@/engine/types";
import { cn } from "@/lib/utils";

export const RACE_ALGORITHM_OPTIONS: Array<{
  id: RaceAlgorithmId;
  label: string;
  shortLabel: string;
}> = [
  { id: "quicksort-hoare", label: "Quick Sort (Hoare)", shortLabel: "Quick Sort" },
  { id: "heapsort", label: "Binary Heap Sort", shortLabel: "Heap Sort" },
  { id: "mergesort", label: "Merge Sort", shortLabel: "Merge Sort" },
  { id: "insertion-sort", label: "Insertion Sort", shortLabel: "Insertion Sort" },
];

export type RaceBadgeTone = "worst" | "best" | "guaranteed" | "average";
export type RaceFinishRank = 1 | 2 | "tie" | null;

interface RaceViewportProps {
  laneId: "race-left" | "race-right";
  laneLabel: string;
  algorithm: RaceAlgorithmId;
  onAlgorithmChange: (algorithm: RaceAlgorithmId) => void;
  steps: SimulationStep[];
  clampedIndex: number;
  dataType: DataValueType;
  badgeLabel: string;
  badgeTone: RaceBadgeTone;
  isFinished: boolean;
  finishRank: RaceFinishRank;
  isClient: boolean;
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

function barHex(role: BarRole): string {
  switch (role) {
    case "active":
      return "#e6b333";
    case "swap":
      return "#9c7ab8";
    case "compare":
      return "#d95f43";
    case "sorted":
      return "#38b2ac";
    default:
      return "#ebe2be";
  }
}

function labelColorClass(role: BarRole): string {
  switch (role) {
    case "active":
      return "text-[#e6b333] font-semibold";
    case "swap":
      return "text-[#bfa2d6] font-semibold";
    case "compare":
      return "text-[#f19b85] font-semibold";
    case "sorted":
      return "text-[#4fd1c5]";
    default:
      return "text-slate-300";
  }
}

function badgeToneClasses(tone: RaceBadgeTone): string {
  switch (tone) {
    case "worst":
      return "border-[#d95f43]/40 bg-[#d95f43]/12 text-[#f19b85]";
    case "best":
    case "guaranteed":
      return "border-[#4fd1c5]/35 bg-[#4fd1c5]/10 text-[#8ae6dc]";
    default:
      return "border-white/12 bg-white/5 text-slate-200";
  }
}

function finishBadgeLabel(rank: RaceFinishRank): string {
  if (rank === 1) return "FINISHED #1";
  if (rank === 2) return "FINISHED #2";
  return "FINISHED";
}

/**
 * Single contender lane for the Side-by-Side Algorithm Race Arena.
 * Renders matte bars on #17191e with physically gliding swap transitions via LayoutGroup.
 */
export function RaceViewport({
  laneId,
  laneLabel,
  algorithm,
  onAlgorithmChange,
  steps,
  clampedIndex,
  dataType,
  badgeLabel,
  badgeTone,
  isFinished,
  finishRank,
  isClient,
}: RaceViewportProps) {
  const totalSteps = Math.max(1, steps.length);
  const safeStepIndex = Math.min(Math.max(0, clampedIndex), Math.max(0, steps.length - 1));
  const step = steps[safeStepIndex];
  const arr = useMemo(() => step?.arraySnapshot ?? [], [step]);
  const ids = useMemo(() => step?.elementIds ?? [], [step]);
  const n = arr.length;
  const pointers = step?.highlights.pointers;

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

  const rotatedBarLabels = n > 18;
  const needsHorizontalScroll = n > 36;
  const maxIndex = Math.max(0, steps.length - 1);
  const progressPct =
    n === 0 ? 0 : maxIndex === 0 ? 100 : Math.min(100, Math.round((safeStepIndex / maxIndex) * 100));

  return (
    <section
      aria-label={laneLabel}
      className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-white/10 bg-[#17191e]"
    >
      {/* Lane Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/8 bg-[#121419] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
            {laneLabel}
          </span>
          <select
            aria-label={`${laneLabel} algorithm`}
            value={algorithm}
            onChange={(e) => onAlgorithmChange(e.target.value as RaceAlgorithmId)}
            className="h-8 cursor-pointer rounded-md border border-white/12 bg-[#141821] px-2.5 font-mono text-xs font-medium text-white outline-none transition-colors hover:border-white/25 focus:border-white/35"
          >
            {RACE_ALGORITHM_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium",
              badgeToneClasses(badgeTone)
            )}
          >
            {badgeLabel}
          </span>

          {isFinished && n > 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold",
                finishRank === 1
                  ? "border-[#4fd1c5]/50 bg-[#4fd1c5]/16 text-[#8ae6dc]"
                  : finishRank === 2
                  ? "border-[#e6b333]/45 bg-[#e6b333]/14 text-[#f2dfab]"
                  : "border-[#4fd1c5]/40 bg-[#4fd1c5]/12 text-[#8ae6dc]"
              )}
            >
              <Flag className="h-3 w-3" />
              {finishBadgeLabel(finishRank)}
            </span>
          )}
        </div>
      </div>

      {/* Matte Bar Stage */}
      <div className="flex-1 bg-[#17191e] px-3 pt-3 pb-2 sm:px-4">
        {!step || n === 0 ? (
          <div className="flex h-[240px] flex-col items-center justify-center gap-1.5 text-center sm:h-[265px]">
            <p className="font-display text-sm font-medium text-white">No keys loaded</p>
            <p className="text-xs text-slate-400">
              Select a scenario above or open Edit / Upload Data to add items.
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto overflow-y-hidden pb-1">
            <LayoutGroup id={laneId}>
              <div
                className="relative flex h-[215px] items-end gap-[3px] border-b border-white/15 px-1 pt-7 sm:h-[240px]"
                style={{
                  minWidth: needsHorizontalScroll ? `${n * 22}px` : "100%",
                }}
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
                      className="flex h-full min-w-[8px] flex-1 flex-col items-center justify-end"
                    >
                      {(isI || isJ) && (
                        <div className="mb-1 flex flex-col items-center leading-none">
                          <div className="flex items-center gap-0.5 font-mono text-[10px] font-semibold whitespace-nowrap">
                            {isI && <span className="text-[#4fd1c5]">i</span>}
                            {isJ && <span className="text-[#d95f43]">j</span>}
                          </div>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "mt-0.5 h-1.5 w-[1.5px] rounded-full",
                              isI && isJ ? "bg-[#ebe2be]" : isI ? "bg-[#4fd1c5]" : "bg-[#d95f43]"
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
                          backgroundColor: barHex(role),
                        }}
                        className="w-full rounded-t-[3px] transition-colors duration-150"
                        title={`A[${idx1}] = ${String(val)}`}
                      />
                    </motion.div>
                  );
                })}
              </div>

              {/* Always-visible array values below baseline */}
              <div
                className={cn("flex gap-[3px] px-1", rotatedBarLabels ? "pt-2 pb-6" : "pt-1.5 pb-1")}
                style={{
                  minWidth: needsHorizontalScroll ? `${n * 22}px` : "100%",
                }}
              >
                {arr.map((val, idx0) => {
                  const idx1 = idx0 + 1;
                  const role = getBarRole(idx1, step, isFinished);
                  return (
                    <div
                      key={idx1}
                      className="flex min-w-[8px] flex-1 justify-center overflow-visible"
                      title={`Position ${idx1}: ${String(val)}`}
                    >
                      <span
                        className={cn(
                          "inline-block font-mono tabular-nums whitespace-nowrap",
                          rotatedBarLabels
                            ? "origin-top-left translate-x-1 rotate-45 text-[9px]"
                            : "text-[10px]",
                          labelColorClass(role)
                        )}
                      >
                        {String(val).slice(0, 5)}
                      </span>
                    </div>
                  );
                })}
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
          className={cn(
            "h-full transition-[width,background-color] duration-150",
            isFinished && n > 0 ? "bg-[#38b2ac]" : "bg-[#e6b333]"
          )}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Live Metric Strip */}
      <div className="grid grid-cols-2 gap-2 border-t border-white/8 bg-[#121419] px-4 py-2.5 font-mono sm:grid-cols-4">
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
          <div className="text-xs font-semibold text-[#4fd1c5] tabular-nums">
            {isClient && step ? `${step.metrics.cumulativeRealUs.toFixed(1)} µs` : "—"}
          </div>
        </div>
      </div>

      {/* Concise 1-line step description */}
      <div className="border-t border-white/8 bg-[#0e1117] px-4 py-2.5">
        <p
          className="truncate text-xs text-slate-300"
          title={step?.description ?? "Ready to race."}
        >
          {step?.description ?? "Ready to race."}
        </p>
      </div>
    </section>
  );
}
