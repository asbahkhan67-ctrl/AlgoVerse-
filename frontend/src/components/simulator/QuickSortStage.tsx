"use client";

import { useMemo, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { Focus, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import type { DataValueType, QuickSortMode, RecursionNode, SimulationStep } from "@/engine/types";
import { cn } from "@/lib/utils";

export type StageVisualMode = "tiles" | "bars";

interface QuickSortStageProps {
  step: SimulationStep;
  dataType: DataValueType;
  mode: QuickSortMode;
  visualMode: StageVisualMode;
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

function tilePalette(role: TileRole): {
  bg: string;
  text: string;
  border: string;
  ring?: string;
} {
  switch (role) {
    case "pivot":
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
    case "sorted":
      return {
        bg: "bg-[#22262e]",
        text: "text-[#718096]",
        border: "border-[#4fd1c5]/45",
      };
    case "left":
      return {
        bg: "bg-[#dce7dc]",
        text: "text-[#14161b]",
        border: "border-[#4fd1c5]/50",
      };
    case "right":
      return {
        bg: "bg-[#eed8c9]",
        text: "text-[#14161b]",
        border: "border-[#d95f43]/45",
      };
    case "outside":
      return {
        bg: "bg-[#252830]",
        text: "text-[#585e6c]",
        border: "border-white/6",
      };
    default:
      return {
        bg: "bg-[#ebe2be]",
        text: "text-[#14161b]",
        border: "border-[#d8cda0]",
      };
  }
}

function barHex(role: TileRole): string {
  switch (role) {
    case "pivot":
      return "#e6b333";
    case "swap":
      return "#9c7ab8";
    case "compare":
      return "#d95f43";
    case "sorted":
      return "#38b2ac";
    case "left":
      return "#cfdcd2";
    case "right":
      return "#e6ccba";
    case "outside":
      return "#2c303a";
    default:
      return "#ebe2be";
  }
}

function labelColorForRole(role: TileRole): string {
  switch (role) {
    case "pivot":
      return "text-[#e6b333] font-semibold";
    case "swap":
      return "text-[#bfa2d6] font-semibold";
    case "compare":
      return "text-[#f19b85] font-semibold";
    case "sorted":
      return "text-[#4fd1c5]";
    case "outside":
      return "text-slate-500";
    default:
      return "text-slate-300";
  }
}

/**
 * Scalable, smoothly animated Split Tree supporting ANY array size (10 -> 120+ items):
 * - Smooth Framer Motion spring entrances/transitions for every node & edge
 * - Automatic `Focus Active` subtree mode when tree grows large (>16 nodes) + 1-click `Fit All`
 * - Interactive Zoom & horizontal pan so no node ever crushes or overlaps
 */
function SplitTreeDiagram({
  nodes,
  totalN,
}: {
  nodes: RecursionNode[];
  totalN: number;
}) {
  const [treeMode, setTreeMode] = useState<"auto" | "all" | "focus">("auto");
  const [zoom, setZoom] = useState(1);

  const isLargeTree = nodes.length > 16 || totalN > 20;
  const effectiveFocus = treeMode === "focus" || (treeMode === "auto" && isLargeTree);

  const { visibleNodes, positioned, edges, viewW, viewH, nodeRadius } = useMemo(() => {
    let subset = nodes;

    if (effectiveFocus && nodes.length > 1) {
      const byId = new Map(nodes.map((nd) => [nd.id, nd]));
      const activeNode =
        nodes.find((nd) => nd.status === "active") ??
        nodes[nodes.length - 1];

      const keep = new Set<string>();
      if (activeNode) {
        // Keep active node, all ancestors up to root, immediate siblings, and children
        let cur: RecursionNode | undefined = activeNode;
        while (cur) {
          keep.add(cur.id);
          // Add direct children of each ancestor so the branch context is clear
          for (const candidate of nodes) {
            if (candidate.parentId === cur.id) keep.add(candidate.id);
          }
          cur = cur.parentId ? byId.get(cur.parentId) : undefined;
        }
        // Keep children & grandchildren of active node
        for (const candidate of nodes) {
          if (candidate.parentId === activeNode.id) keep.add(candidate.id);
        }
      }
      subset = nodes.filter((nd) => keep.has(nd.id));
    }

    const maxDepth = subset.reduce((m, nd) => Math.max(m, nd.depth), 0);
    const minDepth = subset.reduce((m, nd) => Math.min(m, nd.depth), maxDepth);
    const depthSpan = Math.max(0, maxDepth - minDepth);

    // Count widest level to size canvas dynamically without crushing circles
    const levelCounts = new Map<number, number>();
    for (const nd of subset) {
      levelCounts.set(nd.depth, (levelCounts.get(nd.depth) ?? 0) + 1);
    }
    const maxAtOneLevel = Math.max(1, ...Array.from(levelCounts.values()));
    const r = subset.length > 26 ? 15 : subset.length > 14 ? 17 : 20;
    const minColW = r * 2 + 24;
    const w = Math.max(760, effectiveFocus ? 760 : maxAtOneLevel * minColW + 96);
    const levelGap = depthSpan >= 5 ? 52 : depthSpan >= 4 ? 58 : 66;
    const topPad = 32;
    const bottomPad = 28;
    const h = Math.max(150, topPad + depthSpan * levelGap + bottomPad);

    // Group per depth sorted by p so large trees never overlap horizontally
    const byDepth = new Map<number, RecursionNode[]>();
    for (const nd of subset) {
      const list = byDepth.get(nd.depth) ?? [];
      list.push(nd);
      byDepth.set(nd.depth, list);
    }

    const map = new Map<string, { x: number; y: number; node: RecursionNode }>();
    for (const [d, list] of byDepth.entries()) {
      list.sort((a, b) => a.p - b.p);
      const y = topPad + (d - minDepth) * levelGap;
      const padX = 46;
      const usableW = w - padX * 2;

      // Compute natural proportional x, then enforce minimum horizontal gap between neighbors
      const xs = list.map((nd) => padX + ((nd.p + nd.r) * 0.5 / (totalN + 1)) * usableW);
      const minGap = r * 2 + 16;
      for (let i = 1; i < xs.length; i++) {
        if (xs[i] - xs[i - 1] < minGap) {
          xs[i] = xs[i - 1] + minGap;
        }
      }
      const overflow = xs.length > 0 ? xs[xs.length - 1] - (w - padX) : 0;
      if (overflow > 0) {
        for (let i = 0; i < xs.length; i++) {
          xs[i] = Math.max(padX + i * (r * 2 + 8), xs[i] - overflow * 0.5);
        }
      }

      list.forEach((nd, i) => {
        map.set(nd.id, { x: xs[i], y, node: nd });
      });
    }

    const edgeList: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      active: boolean;
    }> = [];
    for (const item of map.values()) {
      if (!item.node.parentId) continue;
      const parent = map.get(item.node.parentId);
      if (!parent) continue;
      edgeList.push({
        id: `${parent.node.id}->${item.node.id}`,
        x1: parent.x,
        y1: parent.y,
        x2: item.x,
        y2: item.y,
        active: item.node.status === "active" || parent.node.status === "active",
      });
    }

    return {
      visibleNodes: subset,
      positioned: Array.from(map.values()),
      edges: edgeList,
      viewW: w,
      viewH: h,
      nodeRadius: r,
    };
  }, [nodes, totalN, effectiveFocus]);

  if (nodes.length === 0) return null;

  return (
    <div className="w-full border-b border-white/6 pb-3">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
        <span>
          Split Tree{" "}
          {effectiveFocus && nodes.length > visibleNodes.length && (
            <span className="text-[#4fd1c5]">
              · Active Path ({visibleNodes.length}/{nodes.length})
            </span>
          )}
        </span>

        <div className="flex items-center gap-2">
          <span>
            {nodes.filter((n) => n.status === "sorted").length}/{nodes.length} done
          </span>

          {isLargeTree && (
            <div className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#101217] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setTreeMode("focus");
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
                onClick={() => setTreeMode("all")}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[9.5px] transition-colors",
                  !effectiveFocus ? "bg-[#ebe2be] font-semibold text-[#14161b]" : "text-slate-400 hover:text-white"
                )}
              >
                <Maximize2 className="h-2.5 w-2.5" />
                All
              </button>
            </div>
          )}

          {!effectiveFocus && viewW > 760 && (
            <div className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#101217] p-0.5">
              <button
                type="button"
                aria-label="Zoom out tree"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                className="flex h-5 w-5 cursor-pointer items-center justify-center rounded text-slate-400 hover:text-white"
              >
                <ZoomOut className="h-3 w-3" />
              </button>
              <button
                type="button"
                aria-label="Zoom in tree"
                onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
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
            width: viewW > 760 && !effectiveFocus ? `${Math.round(viewW * zoom)}px` : "100%",
            minWidth: "100%",
          }}
          className="mx-auto max-h-[245px] overflow-visible"
          role="img"
          aria-label="Quick Sort split tree showing how partitions divide into left and right groups"
        >
          {/* Animated crisp edges unfolding smoothly */}
          {edges.map((e) => (
            <motion.line
              key={e.id}
              initial={{ opacity: 0, x1: e.x1, y1: e.y1, x2: e.x1, y2: e.y1 }}
              animate={{ opacity: 1, x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              stroke={e.active ? "#ebe2be" : "rgba(235, 226, 190, 0.28)"}
              strokeWidth={e.active ? 1.8 : 1.3}
            />
          ))}

          {/* Smoothly transitioning circular tree nodes */}
          {positioned.map(({ x, y, node }) => {
            const isActive = node.status === "active";
            const isSorted = node.status === "sorted";
            const isPartitioned = node.status === "partitioned";

            const fill = isActive
              ? "#242116"
              : isPartitioned
              ? "#9c7ab8"
              : isSorted
              ? "#22252c"
              : "#d95f43";

            const stroke = isActive
              ? "#e6b333"
              : isPartitioned
              ? "#bfa2d6"
              : isSorted
              ? "#444956"
              : "#eb846c";

            const textColor = isActive
              ? "#ebe2be"
              : isPartitioned
              ? "#14161b"
              : isSorted
              ? "#6d7484"
              : "#f8f5ec";

            const displayLabel =
              node.pivotValue !== undefined
                ? String(node.pivotValue).slice(0, 5)
                : node.values.length === 1
                ? String(node.values[0]).slice(0, 5)
                : `${node.p}..${node.r}`;

            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0, scale: 0.65, x, y: y - 14 }}
                animate={{ opacity: 1, scale: 1, x, y }}
                transition={{ type: "spring", stiffness: 280, damping: 26 }}
              >
                {isActive && (
                  <circle r={nodeRadius + 5.5} fill="none" stroke="#e6b333" strokeWidth="2.1" />
                )}

                {!isActive && !isSorted && (
                  <circle
                    r={nodeRadius + 3.5}
                    fill="none"
                    stroke="rgba(235, 226, 190, 0.32)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                )}

                <circle
                  r={nodeRadius}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isActive ? 2 : 1.5}
                />

                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={textColor}
                  fontSize={nodeRadius <= 15 ? 9 : 11}
                  fontWeight={600}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {displayLabel}
                </text>

                {node.p !== node.r && (
                  <text
                    y={nodeRadius + 11.5}
                    textAnchor="middle"
                    fill={isActive ? "#e6b333" : "#64748b"}
                    fontSize="8.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    [{node.p}..{node.r}]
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
 * Clean Matte Studio Quick Sort Stage:
 * - True physical swap gliding via stable `elementIds` + Framer Motion `<LayoutGroup>`
 * - Visually breaks the array into separated subarray segments at every Quick Sort partition cut!
 * - Scalable Split Tree supporting 10 to 120+ items via Focus Active / Fit All / Zoom
 * - Always-visible crisp numerals in Matte Bars mode regardless of array length
 */
export function QuickSortStage({
  step,
  dataType,
  mode,
  visualMode,
}: QuickSortStageProps) {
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

  // Break array into physically separated subarray segments at every active partition cut q!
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

  const compactTiles = n > 14;
  const rotatedBarLabels = n > 20;

  return (
    <div className="flex h-full flex-col justify-between bg-[#17191e] p-4 sm:p-6">
      <div className="flex flex-1 flex-col justify-center gap-4">
        {showTree && <SplitTreeDiagram nodes={step.recursionTree} totalN={n} />}

        {showBars ? (
          /* CLEAN MATTE BARS MODE — Always shows numbers + physical swap gliding + partition break gaps! */
          <div className="flex flex-col gap-3">
            <div className="w-full overflow-x-auto pb-2">
              <LayoutGroup id="qs-bars">
                <div
                  className="relative flex h-[280px] items-end border-b border-white/15 px-1 pt-7 sm:h-[325px]"
                  style={{
                    minWidth: n > 42 ? `${n * 22}px` : "100%",
                  }}
                >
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
                          "flex h-full items-end gap-[3px]",
                          segIdx > 0 && "ml-2.5 border-l border-dashed border-white/18 pl-2.5",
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
                              className="flex h-full flex-1 flex-col items-center justify-end"
                            >
                              {(isI || isJ) && (
                                <div className="mb-1 flex items-center gap-0.5 font-mono text-[10px] font-semibold leading-none">
                                  {isI && <span className="text-[#4fd1c5]">i</span>}
                                  {isJ && <span className="text-[#d95f43]">j</span>}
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
                                  backgroundColor: barHex(role),
                                }}
                                className="w-full min-w-[10px] rounded-t-[3px] transition-colors duration-150"
                                title={`A[${idx1}] = ${String(val)}`}
                              />
                            </motion.div>
                          );
                        })}
                      </motion.div>
                    );
                  })}
                </div>

                {/* ALWAYS-VISIBLE BAR VALUES STRIP DIRECTLY BELOW BASELINE */}
                <div
                  className={cn("flex px-1", rotatedBarLabels ? "pt-2 pb-4" : "pt-1.5")}
                  style={{
                    minWidth: n > 42 ? `${n * 22}px` : "100%",
                  }}
                >
                  {segments.map((seg, segIdx) => (
                    <div
                      key={`lbl-seg-${seg.startIdx1}-${seg.endIdx1}`}
                      className={cn(
                        "flex gap-[3px]",
                        segIdx > 0 && "ml-2.5 border-l border-transparent pl-2.5"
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
                            className="flex flex-1 justify-center overflow-visible"
                            title={`Position ${idx1}: ${String(val)}`}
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
                  ))}
                </div>
              </LayoutGroup>
            </div>

            {range && n > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
                <span>
                  Active section: <strong className="text-[#ebe2be]">A[{range[0]}..{range[1]}]</strong>
                  {segments.length > 1 && (
                    <span className="ml-2 text-slate-500">· Broken into {segments.length} groups</span>
                  )}
                </span>
                {pointers?.pivotValue !== undefined && (
                  <span>
                    Pivot: <strong className="text-[#e6b333]">{String(pointers.pivotValue)}</strong>
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          /* PRIMARY MATTE CREAM ARRAY TILES — Physically breaks into subarrays + glides smoothly on swap! */
          <div className="mx-auto flex w-full flex-col items-center justify-center py-1">
            {swapPair.length === 2 && swapPair[0] !== swapPair[1] && (
              <div className="mb-1 font-mono text-[11px] text-[#bfa2d6]">
                Swapping A[{swapPair[0]}] ↔ A[{swapPair[1]}]
              </div>
            )}

            <div className="w-full overflow-x-auto py-3">
              <LayoutGroup id="qs-tiles">
                <div
                  className={cn(
                    "mx-auto flex items-end",
                    compactTiles ? "w-max gap-3 px-2" : "w-full max-w-4xl justify-center gap-3.5 px-1"
                  )}
                >
                  {segments.map((seg, segIdx) => {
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
                        className={cn(
                          "relative flex items-end rounded-xl border px-2 pt-1 pb-2.5 transition-colors duration-200",
                          compactTiles ? "gap-1.5" : "gap-1.5 sm:gap-2",
                          segments.length === 1
                            ? "border-transparent bg-transparent px-0"
                            : segIsActive
                            ? "border-[#e6b333]/35 bg-[#1e2128]"
                            : segIsSorted
                            ? "border-[#4fd1c5]/20 bg-[#14181d]"
                            : "border-white/8 bg-[#121419]/80"
                        )}
                      >
                        {/* Segment partition range badge when array is broken into multiple subarrays */}
                        {segments.length > 1 && (
                          <span
                            className={cn(
                              "absolute -bottom-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[8.5px]",
                              segIsActive
                                ? "border-[#e6b333]/40 bg-[#17191e] text-[#e6b333]"
                                : "border-white/10 bg-[#17191e] text-slate-500"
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
                          const palette = tilePalette(role);
                          const isI = pointers?.i === idx1;
                          const isJ = pointers?.j === idx1;
                          const isPivot = role === "pivot";
                          const isSwapping = role === "swap";
                          const swapArcLift = isSwapping ? (swapPair[0] === idx1 ? -16 : -10) : isPivot ? -8 : role === "compare" ? -4 : 0;

                          return (
                            <motion.div
                              key={itemId}
                              layout="position"
                              transition={{
                                layout: { type: "spring", stiffness: 280, damping: 26 },
                              }}
                              className="flex flex-col items-center"
                            >
                              {/* Pointer arrows above tile */}
                              <div className="mb-1 flex h-8 flex-col items-center justify-end font-mono text-[10px]">
                                {isI || isJ || isPivot ? (
                                  <div className="flex flex-col items-center leading-tight">
                                    <div className="flex items-center gap-1 font-semibold">
                                      {isPivot && !isI && !isJ && (
                                        <span className="text-[#e6b333]">pivot</span>
                                      )}
                                      {isI && <span className="text-[#4fd1c5]">i</span>}
                                      {isJ && <span className="text-[#d95f43]">j</span>}
                                    </div>
                                    <svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
                                      <line
                                        x1="5"
                                        y1="0"
                                        x2="5"
                                        y2="9"
                                        stroke={isI ? "#4fd1c5" : isJ ? "#d95f43" : "#e6b333"}
                                        strokeWidth="1.5"
                                      />
                                      <polygon
                                        points="2,7.5 8,7.5 5,11.5"
                                        fill={isI ? "#4fd1c5" : isJ ? "#d95f43" : "#e6b333"}
                                      />
                                    </svg>
                                  </div>
                                ) : null}
                              </div>

                              {/* Physically gliding warm cream matte tile */}
                              <motion.div
                                animate={{
                                  y: swapArcLift,
                                  scale: isSwapping ? 1.06 : 1,
                                }}
                                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                                className={cn(
                                  "flex items-center justify-center rounded-md border px-1 font-mono font-semibold transition-colors duration-150 select-none",
                                  compactTiles
                                    ? "h-11 w-11 text-xs"
                                    : n > 10
                                    ? "h-12 w-12 text-xs sm:h-13 sm:w-13 sm:text-sm"
                                    : "h-13 w-13 text-sm sm:h-15 sm:w-15 sm:text-base",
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
                                  "mt-1 font-mono text-[10px] tabular-nums",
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

                        {/* Subtle visual cut mark between broken subarrays */}
                        {segIdx < segments.length - 1 && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-2.5 top-1/2 h-8 w-px -translate-y-1/2 bg-white/15"
                          />
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              </LayoutGroup>
            </div>

            {range && n > 1 && (
              <div className="mt-2 text-center font-mono text-[11px] text-slate-400">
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
              </div>
            )}
          </div>
        )}
      </div>

      {/* Plain-English Step Narration & Calm Legend */}
      <div className="mt-4 space-y-2.5 border-t border-white/8 pt-3.5">
        <p className="text-sm leading-relaxed text-[#ebe2be]">{step.description}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#ebe2be]" /> Unsorted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#e6b333]" /> Pivot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#d95f43]" /> Comparing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#9c7ab8]" /> Swapping
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] border border-[#4fd1c5]/70 bg-[#22262e]" /> Done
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
