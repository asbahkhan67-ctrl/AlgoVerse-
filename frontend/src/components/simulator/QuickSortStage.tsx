"use client";

import { useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import {
  getDensityBarMetrics,
  getDensityTileMetrics,
} from "@/components/simulator/SimulatorViewportShell";
import {
  SplitTreeDiagram,
  type TreeFocusMode,
} from "@/components/simulator/SplitTreeDiagram";
import type { DataValueType, QuickSortMode, SimulationStep } from "@/engine/types";
import { useStageTheme, type StageThemePalette } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

export type StageVisualMode = "tiles" | "bars";

interface QuickSortStageProps {
  step: SimulationStep;
  dataType: DataValueType;
  mode: QuickSortMode;
  visualMode: StageVisualMode;
  treeMode?: TreeFocusMode;
  onTreeModeChange?: (mode: "focus" | "full") => void;
  hideTreeControls?: boolean;
  zoom?: number;
  resetSignal?: number;
}

type TileRole = "swap" | "pivot" | "compare" | "sorted" | "left" | "right" | "unsorted" | "outside";

function getTileRole(index1: number, step: SimulationStep): TileRole {
  const h = step.highlights;
  if (h.swapIndices.includes(index1)) return "swap";
  if (h.activeIndices.includes(index1)) return "pivot";
  if (h.compareIndices.includes(index1)) return "compare";
  if (h.sortedIndices.includes(index1)) return "sorted";
  if (h.partitionRange && (index1 < h.partitionRange[0] || index1 > h.partitionRange[1])) {
    return "outside";
  }
  if (h.leftPartitionIndices.includes(index1)) return "left";
  if (h.rightPartitionIndices.includes(index1)) return "right";
  return "unsorted";
}

function tilePalette(role: TileRole, st: StageThemePalette): {
  bg: string;
  text: string;
  border: string;
  ring?: string;
} {
  switch (role) {
    case "pivot":
      return st.tiles.active;
    case "swap":
      return st.tiles.swap;
    case "compare":
      return st.tiles.compare;
    case "sorted":
      return st.tiles.sorted;
    case "left":
      return st.tiles.left;
    case "right":
      return st.tiles.right;
    case "outside":
      return st.tiles.outside;
    default:
      return st.tiles.unsorted;
  }
}

function barHex(role: TileRole, st: StageThemePalette): string {
  switch (role) {
    case "pivot":
      return st.bars.active;
    case "swap":
      return st.bars.swap;
    case "compare":
      return st.bars.compare;
    case "sorted":
      return st.bars.sorted;
    case "left":
      return st.bars.left;
    case "right":
      return st.bars.right;
    case "outside":
      return st.bars.outside;
    default:
      return st.bars.unsorted;
  }
}

function labelColorForRole(role: TileRole, st: StageThemePalette): string {
  switch (role) {
    case "pivot":
      return st.barLabels.active;
    case "swap":
      return st.barLabels.swap;
    case "compare":
      return st.barLabels.compare;
    case "sorted":
      return st.barLabels.sorted;
    case "outside":
      return st.barLabels.outside;
    default:
      return st.barLabels.unsorted;
  }
}

/**
 * Clean Matte Studio Quick Sort Stage with true content-density zoom for tiles, bars, and Split Tree.
 */
export function QuickSortStage({
  step,
  dataType,
  mode,
  visualMode,
  treeMode,
  onTreeModeChange,
  hideTreeControls = false,
  zoom = 1,
  resetSignal = 0,
}: QuickSortStageProps) {
  const st = useStageTheme();
  const arr = step.arraySnapshot;
  const ids = step.elementIds;
  const n = arr.length;
  const h = step.highlights;
  const pointers = h.pointers;
  const swapPair = h.swapIndices;
  const range = h.partitionRange;
  const cuts = useMemo(() => new Set(step.partitionCuts ?? []), [step.partitionCuts]);

  const { minNum, maxNum } = useMemo(() => {
    if (dataType === "string" || n === 0) return { minNum: 0, maxNum: 100 };
    let mn = Infinity;
    let mx = -Infinity;
    for (const v of arr) {
      const num = Number(v);
      if (num < mn) mn = num;
      if (num > mx) mx = num;
    }
    return { minNum: mn, maxNum: mx };
  }, [arr, dataType, n]);

  const segments = useMemo(() => {
    if (n === 0) return [];
    const groups: Array<{ startIdx1: number; endIdx1: number; items0: number[] }> = [];
    let current: number[] = [];
    let startIdx1 = 1;

    for (let idx0 = 0; idx0 < n; idx0++) {
      const idx1 = idx0 + 1;
      current.push(idx0);
      if (cuts.has(idx1) && idx1 < n) {
        groups.push({ startIdx1, endIdx1: idx1, items0: current });
        current = [];
        startIdx1 = idx1 + 1;
      }
    }
    if (current.length > 0) {
      groups.push({ startIdx1, endIdx1: n, items0: current });
    }
    return groups;
  }, [n, cuts]);

  const showTree = mode === "quicksort-hoare" && visualMode === "tiles" && step.recursionTree.length > 0;
  const showBars = visualMode === "bars";

  const barHeightPct = (val: number | string) => {
    if (dataType === "string") {
      const s = String(val).toUpperCase();
      const code = s.length > 0 ? Math.min(90, Math.max(65, s.charCodeAt(0))) : 75;
      return 22 + ((code - 65) / 25) * 72;
    }
    const num = Number(val);
    if (maxNum === minNum) return 60;
    return 14 + ((num - minNum) / (maxNum - minNum)) * 82;
  };

  const tileMetrics = getDensityTileMetrics(n, zoom);
  const barMetrics = getDensityBarMetrics(n, zoom, { dataType });

  return (
    <div className="stage-canvas flex h-full flex-col justify-between p-4 sm:px-5 sm:py-4">
      <div className="flex flex-1 flex-col justify-center gap-3">
        {showTree && (
          <SplitTreeDiagram
            nodes={step.recursionTree}
            totalN={n}
            title="Split Tree"
            treeMode={treeMode}
            onTreeModeChange={onTreeModeChange}
            hideInternalControls={hideTreeControls}
            zoom={zoom}
            resetSignal={resetSignal}
          />
        )}

        {showBars ? (
          <div className="flex flex-col gap-2.5">
            <div className="w-full overflow-x-auto pb-2">
              <LayoutGroup id="qs-bars">
                <div style={barMetrics.trackStyle}>
                  <div className="relative flex h-[265px] items-end border-b border-white/15 px-1 pt-7 sm:h-[295px]">
                    {segments.map((seg, segIdx) => {
                      const segActive =
                        range !== undefined &&
                        seg.startIdx1 >= range[0] &&
                        seg.endIdx1 <= range[1];
                      return (
                        <motion.div
                          key={`bar-seg-${seg.startIdx1}-${seg.endIdx1}`}
                          layout
                          transition={{ type: "spring", stiffness: 280, damping: 28 }}
                          className={cn(
                            "flex h-full items-end",
                            barMetrics.slotPx < 15 ? "gap-[2px]" : "gap-[3px]",
                            segIdx > 0 && "ml-2 border-l border-dashed border-white/18 pl-2",
                            segActive ? "opacity-100" : "opacity-90"
                          )}
                          style={{ flex: seg.items0.length }}
                        >
                          {seg.items0.map((idx0) => {
                            const idx1 = idx0 + 1;
                            const val = arr[idx0];
                            const itemId = ids?.[idx0] ?? `el-${idx0}`;
                            const role = getTileRole(idx1, step);
                            const pct = barHeightPct(val);
                            const isI = pointers?.i === idx1;
                            const isJ = pointers?.j === idx1;

                            return (
                              <motion.div
                                key={itemId}
                                layout="position"
                                transition={{ type: "spring", stiffness: 290, damping: 26 }}
                                className="flex h-full min-w-[4px] flex-1 flex-col items-center justify-end"
                              >
                                {(isI || isJ) && (
                                  <div className="mb-1 flex items-center gap-0.5 font-mono text-[10px] font-semibold leading-none">
                                    {isI && <span className={st.pointerPrimaryClass}>i</span>}
                                    {isJ && <span className={st.pointerSecondaryClass}>j</span>}
                                  </div>
                                )}

                                <motion.div
                                  layout
                                  animate={{
                                    y: role === "swap" ? -8 : role === "pivot" ? -3 : 0,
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
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* ALWAYS-VISIBLE BAR VALUES STRIP DIRECTLY BELOW BASELINE (UPRIGHT & CENTERED) */}
                  <div
                    className={cn(
                      "flex px-1",
                      barMetrics.verticalLabels ? "min-h-[28px] pt-1.5 pb-1" : "min-h-[18px] pt-1.5 pb-0.5"
                    )}
                  >
                    {segments.map((seg, segIdx) => (
                      <div
                        key={`lbl-seg-${seg.startIdx1}-${seg.endIdx1}`}
                        className={cn(
                          "flex",
                          barMetrics.slotPx < 15 ? "gap-[2px]" : "gap-[3px]",
                          segIdx > 0 && "ml-2 border-l border-transparent pl-2"
                        )}
                        style={{ flex: seg.items0.length }}
                      >
                        {seg.items0.map((idx0) => {
                          const idx1 = idx0 + 1;
                          const val = arr[idx0];
                          const role = getTileRole(idx1, step);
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
                                  labelColorForRole(role, st)
                                )}
                              >
                                {String(val).slice(0, 5)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </LayoutGroup>
            </div>

            <div className="flex h-5 flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
              <span>
                {range && n > 1 ? (
                  <>
                    Active section: <strong className="text-[#ebe2be]">A[{range[0]}..{range[1]}]</strong>
                    {segments.length > 1 && (
                      <span className="ml-2 text-slate-500">· Broken into {segments.length} groups</span>
                    )}
                  </>
                ) : (
                  "\u00A0"
                )}
              </span>
              {pointers?.pivotValue !== undefined && (
                <span>
                  Pivot: <strong className="text-[#e6b333]">{String(pointers.pivotValue)}</strong>
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full flex-col items-center justify-center">
            <div className="h-5 font-mono text-[11px] text-[#bfa2d6]">
              {swapPair.length === 2 && swapPair[0] !== swapPair[1]
                ? `Swapping A[${swapPair[0]}] ↔ A[${swapPair[1]}]`
                : "\u00A0"}
            </div>

            <div className="w-full overflow-x-auto py-2">
              <LayoutGroup id="qs-tiles">
                <div
                  className="mx-auto flex w-max items-end px-2"
                  style={{ gap: `${tileMetrics.segmentGapPx}px` }}
                >
                  {segments.map((seg) => {
                    const segIsActive =
                      range !== undefined &&
                      seg.startIdx1 >= range[0] &&
                      seg.endIdx1 <= range[1];
                    const segIsSorted = seg.items0.every((i0) => h.sortedIndices.includes(i0 + 1));

                    return (
                      <motion.div
                        key={`tile-seg-${seg.startIdx1}-${seg.endIdx1}`}
                        layout
                        transition={{ type: "spring", stiffness: 260, damping: 28 }}
                        style={{ gap: `${tileMetrics.tileGapPx}px` }}
                        className={cn(
                          "relative flex items-end rounded-xl border pt-1 pb-2.5 transition-colors duration-200",
                          zoom < 0.8 ? "px-1.5" : "px-2",
                          segments.length === 1
                            ? "border-transparent bg-transparent px-0"
                            : segIsActive
                            ? "border-[#e6b333]/40 bg-[#e6b333]/8"
                            : segIsSorted
                            ? st.isLight
                              ? "border-[#2563eb]/25 bg-[#dbeafe]/45"
                              : "border-[#5ea4ff]/25 bg-[#5ea4ff]/8"
                            : st.isLight
                            ? "border-slate-300/80 bg-slate-100/75"
                            : "border-white/8 bg-[#121419]/80"
                        )}
                      >
                        {segments.length > 1 && (
                          <span
                            className={cn(
                              "stage-canvas absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[8.5px]",
                              segIsActive
                                ? "border-[#e6b333]/45 text-[#e6b333]"
                                : "border-white/10 text-slate-500"
                            )}
                          >
                            {seg.startIdx1 === seg.endIdx1
                              ? `A[${seg.startIdx1}]`
                              : `A[${seg.startIdx1}..${seg.endIdx1}]`}
                          </span>
                        )}

                        {seg.items0.map((idx0) => {
                          const idx1 = idx0 + 1;
                          const val = arr[idx0];
                          const itemId = ids?.[idx0] ?? `el-${idx0}`;
                          const role = getTileRole(idx1, step);
                          const palette = tilePalette(role, st);
                          const isI = pointers?.i === idx1;
                          const isJ = pointers?.j === idx1;
                          const isPivot = role === "pivot";
                          const isSwapping = role === "swap";
                          const swapArcLift = isSwapping
                            ? swapPair[0] === idx1
                              ? -13
                              : -8
                            : isPivot
                            ? -7
                            : role === "compare"
                            ? -4
                            : 0;

                          return (
                            <motion.div
                              key={itemId}
                              layout="position"
                              transition={{
                                layout: { type: "spring", stiffness: 280, damping: 26 },
                              }}
                              className="flex flex-col items-center"
                            >
                              <div className="mb-1 flex h-7 flex-col items-center justify-end font-mono text-[10px]">
                                {isI || isJ || isPivot ? (
                                  <div className="flex flex-col items-center leading-tight">
                                    <div className="flex items-center gap-1 font-semibold">
                                      {isPivot && !isI && !isJ && (
                                        <span className={st.pointerPivotClass}>pivot</span>
                                      )}
                                      {isI && <span className={st.pointerPrimaryClass}>i</span>}
                                      {isJ && <span className={st.pointerSecondaryClass}>j</span>}
                                    </div>
                                    <svg width="10" height="11" viewBox="0 0 10 11" aria-hidden="true">
                                      <line
                                        x1="5"
                                        y1="0"
                                        x2="5"
                                        y2="8"
                                        stroke={isI ? st.pointerPrimary : isJ ? st.pointerSecondary : st.pointerPivot}
                                        strokeWidth="1.5"
                                      />
                                      <polygon
                                        points="2,6.5 8,6.5 5,10.5"
                                        fill={isI ? st.pointerPrimary : isJ ? st.pointerSecondary : st.pointerPivot}
                                      />
                                    </svg>
                                  </div>
                                ) : null}
                              </div>

                              <motion.div
                                animate={{
                                  y: swapArcLift,
                                  scale: isSwapping ? 1.06 : 1,
                                }}
                                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                                style={{
                                  width: `${tileMetrics.tilePx}px`,
                                  height: `${tileMetrics.tilePx}px`,
                                  fontSize: `${tileMetrics.fontPx}px`,
                                }}
                                className={cn(
                                  "flex items-center justify-center rounded-md border px-0.5 font-mono font-semibold transition-colors duration-150 select-none",
                                  palette.bg,
                                  palette.text,
                                  palette.border,
                                  palette.ring
                                )}
                                title={`Position ${idx1}: ${String(val)}`}
                              >
                                <span className="truncate">{String(val)}</span>
                              </motion.div>

                              <span
                                className={cn(
                                  "mt-1 font-mono text-[9.5px] tabular-nums",
                                  range && idx1 >= range[0] && idx1 <= range[1]
                                    ? "text-slate-300"
                                    : "text-slate-600"
                                )}
                              >
                                {idx1}
                              </span>
                            </motion.div>
                          );
                        })}
                      </motion.div>
                    );
                  })}
                </div>
              </LayoutGroup>
            </div>

            <div className="mt-1 h-5 text-center font-mono text-[11px] text-slate-400">
              {range && n > 1 ? (
                <>
                  Active subarray: <span className="text-[#ebe2be]">A[{range[0]}..{range[1]}]</span>
                  {segments.length > 1 && (
                    <span className="text-slate-500"> · Split into {segments.length} broken segments</span>
                  )}
                  {pointers?.pivotValue !== undefined && (
                    <>
                      {" · "}Pivot ={" "}
                      <span className="font-semibold text-[#e6b333]">{String(pointers.pivotValue)}</span>
                    </>
                  )}
                </>
              ) : (
                "\u00A0"
              )}
            </div>
          </div>
        )}
      </div>

      {/* Locked 2-line Narration & Calm Legend */}
      <div className="mt-2.5 space-y-2 border-t border-white/8 pt-3">
        <p
          title={step.description}
          className="h-[40px] line-clamp-2 text-sm leading-[20px] text-[#ebe2be]"
        >
          {step.description}
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.unsortedBg)} /> Unsorted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.activeBg)} /> Pivot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.compareBg)} /> Comparing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.swapBg)} /> Swapping
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.sortedBoxClass)} /> Done
            </span>
          </div>
          <span className="tabular-nums text-slate-500">
            {step.metrics.progressPercent}% complete
          </span>
        </div>
      </div>
    </div>
  );
}
