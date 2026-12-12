"use client";

import { useMemo } from "react";
import { LayoutGroup, motion } from "framer-motion";
import {
  getDensityBarMetrics,
  getDensityTileMetrics,
} from "@/components/simulator/SimulatorViewportShell";
import type { DataValueType, SimulationStep } from "@/engine/types";
import { useStageTheme, type StageThemePalette } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

export type InsertionVisualMode = "tiles" | "bars";

interface InsertionSortStageProps {
  step: SimulationStep;
  dataType: DataValueType;
  visualMode: InsertionVisualMode;
  zoom?: number;
}

type InsertRole = "key" | "swap" | "compare" | "sorted" | "unsorted";

function getInsertRole(index1: number, step: SimulationStep): InsertRole {
  const h = step.highlights;
  if (h.swapIndices.includes(index1)) return "swap";
  if (h.activeIndices.includes(index1)) return "key";
  if (h.compareIndices.includes(index1)) return "compare";
  if (h.sortedIndices.includes(index1)) return "sorted";
  return "unsorted";
}

function tilePalette(
  role: InsertRole,
  st: StageThemePalette
): { bg: string; text: string; border: string; ring?: string } {
  switch (role) {
    case "key":
      return st.tiles.active;
    case "swap":
      return st.tiles.swap;
    case "compare":
      return st.tiles.compare;
    case "sorted":
      return st.tiles.sorted;
    default:
      return st.tiles.unsorted;
  }
}

function barHex(role: InsertRole, st: StageThemePalette): string {
  switch (role) {
    case "key":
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

function labelColorForRole(role: InsertRole, st: StageThemePalette): string {
  switch (role) {
    case "key":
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

export function InsertionSortStage({
  step,
  dataType,
  visualMode,
  zoom = 1,
}: InsertionSortStageProps) {
  const st = useStageTheme();
  const arr = step.arraySnapshot;
  const ids = step.elementIds;
  const n = arr.length;
  const h = step.highlights;
  const pointers = h.pointers;
  const swapPair = h.swapIndices;
  const prefixEnd =
    step.operation === "complete"
      ? n
      : h.partitionRange?.[1] ?? (h.sortedIndices.length > 0 ? Math.max(...h.sortedIndices) : 0);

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
      <div className="flex flex-1 flex-col justify-center gap-4">
        <div className="glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-lg px-3.5 py-2 font-mono text-[11px]">
          <span className="text-slate-400">
            Sorted Prefix:{" "}
            <strong className={st.sortedTextClass}>
              {prefixEnd > 0 ? `A[1..${prefixEnd}]` : "Starting"}
            </strong>
          </span>
          <span className="text-slate-400">
            {pointers?.pivotValue !== undefined ? (
              <>
                Inserting Key: <strong className={st.pointerPivotClass}>{String(pointers.pivotValue)}</strong>
              </>
            ) : step.operation === "complete" ? (
              <strong className={st.sortedTextClass}>All {n} keys sorted</strong>
            ) : (
              "Linear prefix growth"
            )}
          </span>
        </div>

        {showBars ? (
          <div className="flex flex-col gap-2.5">
            <div className="w-full overflow-x-auto pb-2">
              <LayoutGroup id="ins-bars">
                <div style={barMetrics.trackStyle}>
                  <div
                    className={cn(
                      "relative flex h-[245px] items-end border-b border-white/15 px-1 pt-7 sm:h-[275px]",
                      barMetrics.slotPx < 15 ? "gap-[2px]" : "gap-[3px]"
                    )}
                  >
                    {prefixEnd > 0 && prefixEnd < n && (
                      <div
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute top-4 bottom-0 z-10 border-l border-dashed",
                          st.sortedDashBorderClass
                        )}
                        style={{ left: `${(prefixEnd / n) * 100}%` }}
                      />
                    )}
                    {arr.map((val, idx0) => {
                      const idx1 = idx0 + 1;
                      const itemId = ids?.[idx0] ?? `el-${idx0}`;
                      const role = getInsertRole(idx1, step);
                      const pct = barHeightPct(val);
                      const isKey = role === "key" || pointers?.pivotIdx === idx1;
                      const isJ = pointers?.j === idx1;

                      return (
                        <motion.div
                          key={itemId}
                          layout="position"
                          transition={{ type: "spring", stiffness: 290, damping: 26 }}
                          className="flex h-full min-w-[4px] flex-1 flex-col items-center justify-end"
                        >
                          {(isKey || isJ) && (
                            <div className="mb-1 flex items-center gap-0.5 font-mono text-[9.5px] font-semibold leading-none">
                              {isKey && <span className={st.pointerPivotClass}>key</span>}
                              {isJ && !isKey && <span className={st.pointerSecondaryClass}>j</span>}
                            </div>
                          )}
                          <motion.div
                            layout
                            animate={{ y: role === "key" || role === "swap" ? -8 : 0 }}
                            transition={{ type: "spring", stiffness: 300, damping: 26 }}
                            style={{ height: `${pct}%`, backgroundColor: barHex(role, st) }}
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
                      barMetrics.slotPx < 15 ? "gap-[2px]" : "gap-[3px]",
                      barMetrics.verticalLabels ? "min-h-[28px] pt-1.5 pb-1" : "min-h-[18px] pt-1.5 pb-0.5"
                    )}
                  >
                    {arr.map((val, idx0) => {
                      const idx1 = idx0 + 1;
                      const role = getInsertRole(idx1, step);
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
                </div>
              </LayoutGroup>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full flex-col items-center justify-center py-2">
            <div className="mb-1 h-5 font-mono text-[11px] text-[#bfa2d6]">
              {swapPair.length === 2
                ? `Bubbling key left: A[${swapPair[0]}] ↔ A[${swapPair[1]}]`
                : "\u00A0"}
            </div>

            <div className="w-full overflow-x-auto py-4">
              <LayoutGroup id="ins-tiles">
                <div
                  className="mx-auto flex w-max items-end px-2"
                  style={{ gap: `${tileMetrics.tileGapPx}px` }}
                >
                  {arr.map((val, idx0) => {
                    const idx1 = idx0 + 1;
                    const itemId = ids?.[idx0] ?? `el-${idx0}`;
                    const role = getInsertRole(idx1, step);
                    const palette = tilePalette(role, st);
                    const isKey = role === "key" || pointers?.pivotIdx === idx1;
                    const isJ = pointers?.j === idx1;
                    const isBoundary = prefixEnd > 0 && prefixEnd < n && idx1 === prefixEnd;
                    const liftY =
                      role === "swap"
                        ? -14
                        : role === "key"
                        ? -11
                        : role === "compare"
                        ? -4
                        : 0;

                    return (
                      <motion.div
                        key={itemId}
                        layout="position"
                        transition={{ layout: { type: "spring", stiffness: 280, damping: 25 } }}
                        className={cn(
                          "relative flex flex-col items-center",
                          isBoundary && cn("mr-2 border-r border-dashed pr-2.5", st.sortedDashBorderClass)
                        )}
                      >
                        <div className="mb-1 flex h-8 flex-col items-center justify-end font-mono text-[10px]">
                          {isKey || isJ ? (
                            <div className="flex flex-col items-center leading-tight">
                              <span
                                className={cn(
                                  "font-semibold",
                                  isKey ? st.pointerPivotClass : st.pointerSecondaryClass
                                )}
                              >
                                {isKey ? "key" : "j"}
                              </span>
                              <svg width="9" height="11" viewBox="0 0 9 11" aria-hidden="true">
                                <line
                                  x1="4.5"
                                  y1="0"
                                  x2="4.5"
                                  y2="8"
                                  stroke={isKey ? st.pointerPivot : st.pointerSecondary}
                                  strokeWidth="1.5"
                                />
                                <polygon
                                  points="1.5,6.5 7.5,6.5 4.5,10.5"
                                  fill={isKey ? st.pointerPivot : st.pointerSecondary}
                                />
                              </svg>
                            </div>
                          ) : null}
                        </div>

                        <motion.div
                          animate={{ y: liftY, scale: role === "swap" || role === "key" ? 1.07 : 1 }}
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
                            idx1 <= prefixEnd ? cn(st.sortedTextClass, "opacity-80") : "text-slate-500"
                          )}
                        >
                          {idx1}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </LayoutGroup>
            </div>

            <div className="mt-1 h-5 text-center font-mono text-[11px] text-slate-500">
              {prefixEnd > 0 && prefixEnd < n
                ? `Sorted | Unsorted boundary after A[${prefixEnd}]`
                : "\u00A0"}
            </div>
          </div>
        )}
      </div>

      {/* Fixed 2-line Narration & Legend */}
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
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.sortedBoxClass)} /> Sorted Prefix
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.activeBg)} /> Active Key
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.compareBg)} /> Comparing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.swapBg)} /> Shifting Left
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.unsortedBg)} /> Unsorted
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
