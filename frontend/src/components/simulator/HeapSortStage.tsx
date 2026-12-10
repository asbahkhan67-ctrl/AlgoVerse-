"use client";

import { useMemo, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { Focus, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import type { DataValueType, SimulationStep } from "@/engine/types";
import { cn } from "@/lib/utils";

export type HeapVisualMode = "tree" | "bars";

interface HeapSortStageProps {
  step: SimulationStep;
  dataType: DataValueType;
  visualMode: HeapVisualMode;
}

type NodeRole = "swap" | "fixing" | "compare" | "just-sorted" | "sorted" | "unsorted";

function getNodeRole(index1: number, step: SimulationStep): NodeRole {
  const h = step.highlights;
  if (h.swapIndices.includes(index1)) return "swap";
  if (h.activeIndices.includes(index1)) return "fixing";
  if (h.compareIndices.includes(index1)) return "compare";
  if (h.sortedIndices.includes(index1)) {
    if (h.pointers?.j === index1 && step.operation === "heap_detach") return "just-sorted";
    return "sorted";
  }
  return "unsorted";
}

function tileClasses(role: NodeRole): { bg: string; text: string; border: string; ring?: string } {
  switch (role) {
    case "fixing":
      return {
        bg: "bg-[#e6b333]",
        text: "text-[#14161b]",
        border: "border-[#f3cf6d]",
        ring: "ring-2 ring-[#e6b333]/55 ring-offset-2 ring-offset-[#17191e]",
      };
    case "swap":
      return {
        bg: "bg-[#9c7ab8]",
        text: "text-[#14161b]",
        border: "border-[#bfa2d6]",
        ring: "ring-2 ring-[#9c7ab8]/50 ring-offset-2 ring-offset-[#17191e]",
      };
    case "compare":
      return {
        bg: "bg-[#d95f43]",
        text: "text-[#f8f5ec]",
        border: "border-[#eb846c]",
      };
    case "just-sorted":
      return {
        bg: "bg-[#22262e]",
        text: "text-[#ebe2be]",
        border: "border-[#4fd1c5]",
        ring: "ring-2 ring-[#4fd1c5]/45 ring-offset-2 ring-offset-[#17191e]",
      };
    case "sorted":
      return {
        bg: "bg-[#22262e]",
        text: "text-[#6b7385]",
        border: "border-[#4fd1c5]/40",
      };
    default:
      return {
        bg: "bg-[#ebe2be]",
        text: "text-[#14161b]",
        border: "border-[#d8cda0]",
      };
  }
}

function barHex(role: NodeRole): string {
  switch (role) {
    case "fixing":
      return "#e6b333";
    case "swap":
      return "#9c7ab8";
    case "compare":
      return "#d95f43";
    case "just-sorted":
    case "sorted":
      return "#38b2ac";
    default:
      return "#ebe2be";
  }
}

function labelColorForRole(role: NodeRole): string {
  switch (role) {
    case "fixing":
      return "text-[#e6b333] font-semibold";
    case "swap":
      return "text-[#bfa2d6] font-semibold";
    case "compare":
      return "text-[#f19b85] font-semibold";
    case "just-sorted":
    case "sorted":
      return "text-[#4fd1c5]";
    default:
      return "text-slate-300";
  }
}

/**
 * Scalable, smoothly animated Binary Heap Tree supporting ANY size (up to 120 items!):
 * - Circular nodes keyed by stable `elementIds` physically fly across edges when swapping!
 * - Automatic `Focus` subtree view for large heaps (n > 31) + 1-click `Full Tree` with horizontal pan & zoom
 * - Dimmed detached sorted leaves with broken dashed links (design3.jpg + PDF Page 33)
 */
function BinaryHeapTreeSVG({ step }: { step: SimulationStep }) {
  const n = step.arraySnapshot.length;
  const [treeView, setTreeView] = useState<"auto" | "full" | "focus">("auto");
  const [zoom, setZoom] = useState(1);

  const isLargeHeap = n > 31;
  const effectiveFocus = treeView === "focus" || (treeView === "auto" && isLargeHeap);

  const { nodes, edges, viewW, viewH, radius, swapArc, visibleCount } = useMemo(() => {
    const { arraySnapshot: arrLocal, elementIds: idsLocal, highlights } = step;
    const nLocal = arrLocal.length;
    const heapSizeLocal = highlights.heapSize ?? nLocal;
    const swapPairLocal = highlights.swapIndices;

    // Decide which 1-indexed nodes are visible (all in Full Tree, or focused active branch in Focus mode)
    let visibleSet: Set<number> | null = null;
    if (effectiveFocus && nLocal > 15) {
      visibleSet = new Set<number>();
      const focusSeeds = new Set<number>([
        1,
        ...highlights.activeIndices,
        ...highlights.swapIndices,
        ...highlights.compareIndices,
      ]);
      if (highlights.pointers?.i) focusSeeds.add(highlights.pointers.i);
      if (highlights.pointers?.j) focusSeeds.add(highlights.pointers.j);
      if (focusSeeds.size <= 1) {
        // Initial frame: show top 4 levels (nodes 1..15) cleanly
        for (let k = 1; k <= Math.min(15, nLocal); k++) visibleSet.add(k);
      } else {
        for (const seed of focusSeeds) {
          if (seed < 1 || seed > nLocal) continue;
          // Walk up to root including siblings for crisp structural context
          let cur = seed;
          while (cur >= 1) {
            visibleSet.add(cur);
            if (cur > 1) {
              const sib = cur % 2 === 0 ? cur + 1 : cur - 1;
              if (sib <= nLocal) visibleSet.add(sib);
            }
            cur = Math.floor(cur / 2);
          }
          // Add direct children and grandchildren of active seed
          const cL = seed * 2;
          const cR = cL + 1;
          if (cL <= nLocal) visibleSet.add(cL);
          if (cR <= nLocal) visibleSet.add(cR);
          if (cL * 2 <= nLocal) visibleSet.add(cL * 2);
          if (cL * 2 + 1 <= nLocal) visibleSet.add(cL * 2 + 1);
          if (cR * 2 <= nLocal) visibleSet.add(cR * 2);
          if (cR * 2 + 1 <= nLocal) visibleSet.add(cR * 2 + 1);
        }
      }
    }

    // Group visible nodes per level
    const levelsMap = new Map<number, number[]>();
    let maxLvl = 0;
    for (let idx1 = 1; idx1 <= nLocal; idx1++) {
      if (visibleSet && !visibleSet.has(idx1)) continue;
      const lvl = Math.floor(Math.log2(idx1));
      maxLvl = Math.max(maxLvl, lvl);
      const list = levelsMap.get(lvl) ?? [];
      list.push(idx1);
      levelsMap.set(lvl, list);
    }

    const totalLevels = maxLvl + 1;
    const maxSlotsBottom = effectiveFocus
      ? Math.max(4, ...Array.from(levelsMap.values()).map((l) => l.length))
      : 1 << maxLvl;

    const r = effectiveFocus
      ? 19
      : totalLevels >= 6
      ? 14
      : totalLevels === 5
      ? 15
      : totalLevels === 4
      ? 19
      : 22;

    const minSlotW = r * 2 + 12;
    const w = effectiveFocus ? 780 : Math.max(780, maxSlotsBottom * minSlotW + 64);
    const levelGap = totalLevels >= 6 ? 54 : totalLevels === 5 ? 56 : totalLevels === 4 ? 64 : 74;
    const topPad = 32;
    const bottomPad = 24;
    const h = Math.max(170, topPad + maxLvl * levelGap + bottomPad);

    const posMap = new Map<number, { x: number; y: number }>();
    const nodeList: Array<{
      idx1: number;
      itemId: string;
      val: number | string;
      x: number;
      y: number;
    }> = [];

    if (effectiveFocus) {
      // Compact evenly-spaced row layout per level for crystal-clear Focus Subtree reading
      for (const [lvl, list] of levelsMap.entries()) {
        list.sort((a, b) => a - b);
        const y = topPad + lvl * levelGap;
        const padX = 56;
        const usableW = w - padX * 2;
        list.forEach((idx1, k) => {
          const x =
            list.length === 1
              ? w * 0.5
              : padX + ((k + 0.5) / list.length) * usableW;
          posMap.set(idx1, { x, y });
          nodeList.push({
            idx1,
            itemId: idsLocal?.[idx1 - 1] ?? `el-${idx1 - 1}`,
            val: arrLocal[idx1 - 1],
            x,
            y,
          });
        });
      }
    } else {
      // Exact complete binary tree geometric layout (horizontally pannable for 47–120 nodes!)
      const padX = totalLevels >= 5 ? 28 : 44;
      for (let idx1 = 1; idx1 <= nLocal; idx1++) {
        const lvl = Math.floor(Math.log2(idx1));
        const slots = 1 << lvl;
        const offsetInLevel = idx1 - slots;
        const x = padX + ((offsetInLevel + 0.5) / slots) * (w - padX * 2);
        const y = topPad + lvl * levelGap;
        posMap.set(idx1, { x, y });
        nodeList.push({
          idx1,
          itemId: idsLocal?.[idx1 - 1] ?? `el-${idx1 - 1}`,
          val: arrLocal[idx1 - 1],
          x,
          y,
        });
      }
    }

    const edgeList: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      detached: boolean;
      highlighted: boolean;
    }> = [];

    for (const nd of nodeList) {
      if (nd.idx1 <= 1) continue;
      const parent1 = Math.floor(nd.idx1 / 2);
      const pPos = posMap.get(parent1);
      if (!pPos) continue;
      const detached = nd.idx1 > heapSizeLocal;
      const highlighted =
        !detached &&
        (highlights.activeIndices.includes(parent1) ||
          highlights.swapIndices.includes(parent1)) &&
        (highlights.compareIndices.includes(nd.idx1) ||
          highlights.swapIndices.includes(nd.idx1));
      edgeList.push({
        id: `e-${parent1}-${nd.idx1}`,
        x1: pPos.x,
        y1: pPos.y,
        x2: nd.x,
        y2: nd.y,
        detached,
        highlighted,
      });
    }

    let arcPath: string | null = null;
    if (swapPairLocal.length === 2 && swapPairLocal[0] !== swapPairLocal[1]) {
      const a = posMap.get(swapPairLocal[0]);
      const b = posMap.get(swapPairLocal[1]);
      if (a && b) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const bendX = mx - dy * 0.22;
        const bendY = my + dx * 0.14 - 16;
        arcPath = `M ${a.x} ${a.y} Q ${bendX} ${bendY} ${b.x} ${b.y}`;
      }
    }

    return {
      nodes: nodeList,
      edges: edgeList,
      viewW: w,
      viewH: h,
      radius: r,
      swapArc: arcPath,
      visibleCount: nodeList.length,
    };
  }, [step, effectiveFocus]);

  const sortedCount = step.highlights.sortedIndices.length;
  const unsortedCount = Math.max(0, n - sortedCount);
  const phaseLabel =
    step.highlights.heapPhase === "build"
      ? "Phase 1 · Build Heap (O(n))"
      : step.highlights.heapPhase === "insert"
      ? "Live Insert · Bubble-Up (O(log n))"
      : step.highlights.heapPhase === "done"
      ? "Complete"
      : "Phase 2 · Extract & Heapify (O(n log n))";

  return (
    <div className="w-full border-b border-white/6 pb-3">
      {/* Header with PDF Page 33 counters + Large Tree Focus / Full / Zoom controls */}
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="text-slate-400">
          {phaseLabel}
          {effectiveFocus && visibleCount < n && (
            <span className="ml-2 text-[#4fd1c5]">
              · Focused ({visibleCount}/{n})
            </span>
          )}
        </span>

        <div className="flex flex-wrap items-center gap-3 text-slate-400">
          <span>
            Unsorted: <strong className="text-[#ebe2be] tabular-nums">{unsortedCount}</strong>
          </span>
          <span>
            Sorted: <strong className="text-[#4fd1c5] tabular-nums">{sortedCount}</strong>
          </span>

          {n > 15 && (
            <div className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#101217] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setTreeView("focus");
                  setZoom(1);
                }}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[9.5px] transition-colors",
                  effectiveFocus ? "bg-[#ebe2be] font-semibold text-[#14161b]" : "text-slate-400 hover:text-white"
                )}
              >
                <Focus className="h-2.5 w-2.5" />
                Focus
              </button>
              <button
                type="button"
                onClick={() => setTreeView("full")}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[9.5px] transition-colors",
                  !effectiveFocus ? "bg-[#ebe2be] font-semibold text-[#14161b]" : "text-slate-400 hover:text-white"
                )}
              >
                <Maximize2 className="h-2.5 w-2.5" />
                Full Tree
              </button>
            </div>
          )}

          {!effectiveFocus && viewW > 780 && (
            <div className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#101217] p-0.5">
              <button
                type="button"
                aria-label="Zoom out heap tree"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:text-white"
              >
                <ZoomOut className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label="Zoom in heap tree"
                onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:text-white"
              >
                <ZoomIn className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          style={{
            width: viewW > 780 && !effectiveFocus ? `${Math.round(viewW * zoom)}px` : "100%",
            minWidth: "100%",
          }}
          className="mx-auto max-h-[285px] overflow-visible"
          role="img"
          aria-label={`Complete binary heap tree with ${unsortedCount} active heap nodes and ${sortedCount} detached sorted nodes`}
        >
          {/* Straight crisp edges */}
          {edges.map((e) => (
            <line
              key={e.id}
              x1={e.x1}
              y1={e.y1}
              x2={e.x2}
              y2={e.y2}
              stroke={
                e.detached
                  ? "rgba(148, 163, 184, 0.16)"
                  : e.highlighted
                  ? "#ebe2be"
                  : "rgba(235, 226, 190, 0.42)"
              }
              strokeWidth={e.highlighted ? 2.1 : e.detached ? 1.1 : 1.5}
              strokeDasharray={e.detached ? "3 4" : undefined}
            />
          ))}

          {/* Curved swap arc showing active exchange path */}
          {swapArc && (
            <motion.path
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              d={swapArc}
              fill="none"
              stroke="#a78bfa"
              strokeWidth="2.2"
              strokeDasharray="5 3"
            />
          )}

          {/* Circular nodes keyed by STABLE elementId so swapped numbers physically fly across the tree! */}
          {nodes.map(({ idx1, itemId, val, x, y }) => {
            const role = getNodeRole(idx1, step);
            const isFixing = role === "fixing";
            const isSwap = role === "swap";
            const isCompare = role === "compare";
            const isJustSorted = role === "just-sorted";
            const isSorted = role === "sorted";

            const fill = isFixing
              ? "#242116"
              : isSwap
              ? "#9c7ab8"
              : isCompare
              ? "#d95f43"
              : isJustSorted || isSorted
              ? "#21242b"
              : "#272b35";

            const stroke = isFixing
              ? "#e6b333"
              : isSwap
              ? "#bfa2d6"
              : isCompare
              ? "#eb846c"
              : isJustSorted
              ? "#4fd1c5"
              : isSorted
              ? "#3c4250"
              : "#d8cda0";

            const textColor = isFixing
              ? "#ebe2be"
              : isSwap
              ? "#14161b"
              : isCompare
              ? "#f8f5ec"
              : isJustSorted
              ? "#ebe2be"
              : isSorted
              ? "#5f6778"
              : "#ebe2be";

            const label = String(val).length > 5 ? `${String(val).slice(0, 4)}…` : String(val);

            return (
              <motion.g
                key={itemId}
                initial={false}
                animate={{ x, y, scale: isSwap ? 1.12 : 1 }}
                transition={{ type: "spring", stiffness: 250, damping: 24 }}
              >
                {isFixing && (
                  <circle r={radius + 5.5} fill="none" stroke="#e6b333" strokeWidth="2.2" />
                )}

                {isJustSorted && (
                  <circle r={radius + 5} fill="none" stroke="#4fd1c5" strokeWidth="2.1" />
                )}

                {!isFixing && !isJustSorted && !isSorted && (
                  <circle
                    r={radius + 3.5}
                    fill="none"
                    stroke={isSwap ? "rgba(191,162,214,0.55)" : "rgba(235, 226, 190, 0.22)"}
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}

                <circle
                  r={radius}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isFixing || isSwap || isJustSorted ? 2 : 1.5}
                />

                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={textColor}
                  fontSize={radius <= 14 ? 9.5 : 11.5}
                  fontWeight={600}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {label}
                </text>

                {(n <= 15 || effectiveFocus) && (
                  <text
                    x={radius + 6}
                    y={-radius + 5}
                    fill={isSorted ? "#474e5e" : "#7c8598"}
                    fontSize="8.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {idx1}
                  </text>
                )}
              </motion.g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/**
 * Clean Matte Binary Heap Sort Stage:
 * - Physical flying node & gliding cream tile swap animations via stable `elementIds`
 * - Scalable Tree view for ANY size (including 31, 47, 63+ node heaps via Focus / Full Tree / Zoom)
 * - Always-visible numerals on Matte Bars across all array sizes
 */
export function HeapSortStage({ step, dataType, visualMode }: HeapSortStageProps) {
  const arr = step.arraySnapshot;
  const ids = step.elementIds;
  const n = arr.length;
  const h = step.highlights;
  const heapSize = h.heapSize ?? n;
  const pointers = h.pointers;
  const swapPair = h.swapIndices;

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

  const compactTiles = n > 14;
  const rotatedBarLabels = n > 20;

  return (
    <div className="flex h-full flex-col justify-between bg-[#17191e] p-4 sm:p-6">
      <div className="flex flex-1 flex-col justify-center gap-4">
        {showBars ? (
          /* CLEAN MATTE BARS MODE — Physical gliding swaps + ALWAYS-VISIBLE values! */
          <div className="flex flex-col gap-3">
            <div className="w-full overflow-x-auto pb-2">
              <LayoutGroup id="heap-bars">
                <div
                  className="relative flex h-[280px] items-end gap-[3px] border-b border-white/15 px-1 pt-7 sm:h-[325px]"
                  style={{
                    minWidth: n > 42 ? `${n * 22}px` : "100%",
                  }}
                >
                  {arr.map((val, idx0) => {
                    const idx1 = idx0 + 1;
                    const itemId = ids?.[idx0] ?? `el-${idx0}`;
                    const role = getNodeRole(idx1, step);
                    const pct = barHeightPct(val);
                    const isI = pointers?.i === idx1;
                    const isL = pointers?.left === idx1;
                    const isR = pointers?.right === idx1;
                    const isBoundary = heapSize > 0 && heapSize < n && idx1 === heapSize;

                    return (
                      <motion.div
                        key={itemId}
                        layout="position"
                        transition={{ type: "spring", stiffness: 280, damping: 26 }}
                        className={cn(
                          "flex h-full flex-1 flex-col items-center justify-end",
                          isBoundary && "mr-2 border-r border-dashed border-[#4fd1c5]/50 pr-2"
                        )}
                      >
                        {(isI || isL || isR) && (
                          <div className="mb-1 flex items-center gap-0.5 font-mono text-[9px] font-semibold leading-none">
                            {isI && <span className="text-[#e6b333]">i</span>}
                            {isL && <span className="text-[#4fd1c5]">2i</span>}
                            {isR && <span className="text-[#4fd1c5]">2i+1</span>}
                          </div>
                        )}

                        <motion.div
                          layout
                          animate={{ y: role === "swap" ? -8 : role === "fixing" ? -3 : 0 }}
                          transition={{ type: "spring", stiffness: 300, damping: 26 }}
                          style={{ height: `${pct}%`, backgroundColor: barHex(role) }}
                          className="w-full min-w-[10px] rounded-t-[3px] transition-colors duration-150"
                          title={`A[${idx1}] = ${String(val)}`}
                        />
                      </motion.div>
                    );
                  })}
                </div>

                {/* ALWAYS-VISIBLE VALUE LABELS BELOW BASELINE */}
                <div
                  className={cn("flex gap-[3px] px-1", rotatedBarLabels ? "pt-2 pb-4" : "pt-1.5")}
                  style={{
                    minWidth: n > 42 ? `${n * 22}px` : "100%",
                  }}
                >
                  {arr.map((val, idx0) => {
                    const idx1 = idx0 + 1;
                    const role = getNodeRole(idx1, step);
                    const isBoundary = heapSize > 0 && heapSize < n && idx1 === heapSize;
                    return (
                      <div
                        key={idx1}
                        className={cn(
                          "flex flex-1 justify-center overflow-visible",
                          isBoundary && "mr-2 pr-2"
                        )}
                        title={`A[${idx1}] = ${String(val)}`}
                      >
                        <span
                          className={cn(
                            "inline-block font-mono tabular-nums whitespace-nowrap",
                            rotatedBarLabels
                              ? "origin-top-left translate-x-1 rotate-45 text-[9px]"
                              : "text-[10px]",
                            labelColorForRole(role)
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

            <div className="flex items-center justify-between font-mono text-[11px] text-slate-400">
              <span>
                Unsorted Heap: <strong className="text-[#ebe2be]">A[1..{heapSize}]</strong>
              </span>
              <span>
                Sorted Detached: <strong className="text-[#4fd1c5]">{h.sortedIndices.length}</strong> / {n}
              </span>
            </div>
          </div>
        ) : (
          /* PRIMARY TREE + SYNCHRONIZED WARM CREAM ARRAY TILES (Physical gliding swaps + scrollable for large n!) */
          <>
            <BinaryHeapTreeSVG step={step} />

            <div className="w-full overflow-x-auto pt-1 pb-2">
              <LayoutGroup id="heap-tiles">
                <div
                  className={cn(
                    "mx-auto flex items-end",
                    compactTiles ? "w-max gap-1.5 px-2" : "w-full max-w-4xl justify-center gap-1.5 sm:gap-2"
                  )}
                >
                  {arr.map((val, idx0) => {
                    const idx1 = idx0 + 1;
                    const itemId = ids?.[idx0] ?? `el-${idx0}`;
                    const role = getNodeRole(idx1, step);
                    const palette = tileClasses(role);
                    const isI = pointers?.i === idx1;
                    const isL = pointers?.left === idx1;
                    const isR = pointers?.right === idx1;
                    const isP = pointers?.parent === idx1;
                    const isSwapping = role === "swap";
                    const isHeapBoundary = heapSize > 0 && heapSize < n && idx1 === heapSize;

                    const arrowLabel = isI
                      ? "i"
                      : isL
                      ? "2i"
                      : isR
                      ? "2i+1"
                      : isP
                      ? "⌊i/2⌋"
                      : null;
                    const arrowColor = isI ? "#e6b333" : "#4fd1c5";
                    const liftY = isSwapping
                      ? swapPair[0] === idx1
                        ? -14
                        : -9
                      : role === "fixing"
                      ? -8
                      : role === "compare"
                      ? -4
                      : 0;

                    return (
                      <motion.div
                        key={itemId}
                        layout="position"
                        transition={{
                          layout: { type: "spring", stiffness: 270, damping: 25 },
                        }}
                        className={cn(
                          "relative flex flex-col items-center",
                          isHeapBoundary && "mr-2 border-r border-dashed border-[#4fd1c5]/50 pr-2.5"
                        )}
                      >
                        <div className="mb-1 flex h-8 flex-col items-center justify-end font-mono text-[9.5px]">
                          {arrowLabel ? (
                            <div className="flex flex-col items-center leading-tight">
                              <span style={{ color: arrowColor }} className="font-semibold">
                                {arrowLabel}
                              </span>
                              <svg width="8" height="12" viewBox="0 0 8 12" aria-hidden="true">
                                <line x1="4" y1="0" x2="4" y2="9" stroke={arrowColor} strokeWidth="1.4" />
                                <polygon points="1.5,7.5 6.5,7.5 4,11.5" fill={arrowColor} />
                              </svg>
                            </div>
                          ) : null}
                        </div>

                        <motion.div
                          animate={{ y: liftY, scale: isSwapping ? 1.07 : 1 }}
                          transition={{ type: "spring", stiffness: 310, damping: 24 }}
                          className={cn(
                            "flex items-center justify-center rounded-md border px-0.5 font-mono font-semibold transition-colors duration-150 select-none",
                            compactTiles
                              ? "h-10 w-10 text-[11px]"
                              : n > 11
                              ? "h-12 w-12 text-xs"
                              : "h-13 w-13 text-sm sm:h-14 sm:w-14 sm:text-base",
                            palette.bg,
                            palette.text,
                            palette.border,
                            palette.ring
                          )}
                          title={`A[${idx1}] = ${String(val)}`}
                        >
                          <span className="truncate">{String(val)}</span>
                        </motion.div>

                        <span
                          className={cn(
                            "mt-1 font-mono text-[9.5px] tabular-nums",
                            idx1 <= heapSize ? "text-slate-400" : "text-[#4fd1c5]/65"
                          )}
                        >
                          {idx1}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </LayoutGroup>

              {swapPair.length === 2 && (
                <p className="mt-2 text-center font-mono text-[11px] text-[#bfa2d6]">
                  Swapping positions A[{swapPair[0]}] ↔ A[{swapPair[1]}]
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Plain-English Step Narration & Legend */}
      <div className="mt-4 space-y-2.5 border-t border-white/8 pt-3.5">
        <p className="text-sm leading-relaxed text-[#ebe2be]">{step.description}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#ebe2be]" /> Unsorted Keys
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#e6b333]" /> Fixing (Parent)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#d95f43]" /> Comparing Children
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#9c7ab8]" /> Swapping
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] border border-[#4fd1c5]/70 bg-[#22262e]" /> Detached Sorted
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
