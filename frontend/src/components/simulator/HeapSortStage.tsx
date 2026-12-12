"use client";

import { useMemo, useRef, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { Focus, Maximize2 } from "lucide-react";
import {
  getDensityBarMetrics,
  getDensityTileMetrics,
} from "@/components/simulator/SimulatorViewportShell";
import type { TreeFocusMode } from "@/components/simulator/SplitTreeDiagram";
import { computePlanarHeapLayout } from "@/engine/treeLayout";
import type { DataValueType, SimulationStep } from "@/engine/types";
import { useStageTheme, type StageThemePalette } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

export type HeapVisualMode = "tree" | "bars";

interface HeapSortStageProps {
  step: SimulationStep;
  dataType: DataValueType;
  visualMode: HeapVisualMode;
  treeMode?: TreeFocusMode;
  onTreeModeChange?: (mode: "focus" | "full") => void;
  hideTreeControls?: boolean;
  zoom?: number;
  resetSignal?: number;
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

function tileClasses(
  role: NodeRole,
  st: StageThemePalette
): { bg: string; text: string; border: string; ring?: string } {
  switch (role) {
    case "fixing":
      return st.tiles.active;
    case "swap":
      return st.tiles.swap;
    case "compare":
      return st.tiles.compare;
    case "just-sorted":
      return st.tiles.justSorted;
    case "sorted":
      return st.tiles.sorted;
    default:
      return st.tiles.unsorted;
  }
}

function barHex(role: NodeRole, st: StageThemePalette): string {
  switch (role) {
    case "fixing":
      return st.bars.active;
    case "swap":
      return st.bars.swap;
    case "compare":
      return st.bars.compare;
    case "just-sorted":
    case "sorted":
      return st.bars.sorted;
    default:
      return st.bars.unsorted;
  }
}

function labelColorForRole(role: NodeRole, st: StageThemePalette): string {
  switch (role) {
    case "fixing":
      return st.barLabels.active;
    case "swap":
      return st.barLabels.swap;
    case "compare":
      return st.barLabels.compare;
    case "just-sorted":
    case "sorted":
      return st.barLabels.sorted;
    default:
      return st.barLabels.unsorted;
  }
}

export interface BinaryHeapTreeSVGProps {
  step: SimulationStep;
  treeView?: TreeFocusMode;
  onTreeViewChange?: (mode: "focus" | "full") => void;
  compact?: boolean;
  hideInternalControls?: boolean;
  zoom?: number;
  resetSignal?: number;
}

/**
 * Planar Binary Heap Tree supporting any heap size (1..120 items).
 * Focus mode preserves canonical binary tree coordinates and zooms the viewBox camera;
 * interactive zoom scales the camera in-place inside a full-width frame with drag pan.
 */
export function BinaryHeapTreeSVG({
  step,
  treeView: controlledTreeView,
  onTreeViewChange,
  compact = false,
  hideInternalControls = false,
  zoom = 1,
  resetSignal = 0,
}: BinaryHeapTreeSVGProps) {
  const st = useStageTheme();
  const n = step.arraySnapshot.length;
  const [internalTreeView, setInternalTreeView] = useState<TreeFocusMode>("auto");
  const activeTreeView = controlledTreeView ?? internalTreeView;

  const isLargeHeap = n > 15;
  const effectiveFocus =
    activeTreeView === "focus" || (activeTreeView === "auto" && isLargeHeap);

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [prevReset, setPrevReset] = useState(resetSignal);
  const [prevFocus, setPrevFocus] = useState(effectiveFocus);

  if (prevReset !== resetSignal || prevFocus !== effectiveFocus) {
    setPrevReset(resetSignal);
    setPrevFocus(effectiveFocus);
    setPan({ x: 0, y: 0 });
  }

  const svgRef = useRef<SVGSVGElement>(null);
  const dragOriginRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    panX: number;
    panY: number;
  } | null>(null);

  const setView = (next: "focus" | "full") => {
    setPan({ x: 0, y: 0 });
    if (onTreeViewChange) onTreeViewChange(next);
    else setInternalTreeView(next);
  };

  const { nodes, edges, viewBox, radius, swapArc, visibleCount } = useMemo(
    () => computePlanarHeapLayout(step, effectiveFocus),
    [step, effectiveFocus]
  );

  const safeZoom = Math.max(0.45, Math.min(2.0, zoom));
  const zbW = viewBox.width / safeZoom;
  const zbH = viewBox.height / safeZoom;
  const zbX = viewBox.x + (viewBox.width - zbW) * 0.5 - pan.x;
  const zbY = viewBox.y + (viewBox.height - zbH) * 0.5 - pan.y;

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const origin = dragOriginRef.current;
    const svg = svgRef.current;
    if (!origin || !svg || origin.pointerId !== e.pointerId) return;
    const rect = svg.getBoundingClientRect();
    const scaleX = zbW / Math.max(1, rect.width);
    const scaleY = zbH / Math.max(1, rect.height);
    const dx = (e.clientX - origin.startX) * scaleX;
    const dy = (e.clientY - origin.startY) * scaleY;
    setPan({ x: origin.panX + dx, y: origin.panY + dy });
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragOriginRef.current?.pointerId === e.pointerId) {
      dragOriginRef.current = null;
      setIsDragging(false);
    }
  };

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
    <div className={cn("w-full border-b border-white/6", compact ? "pb-2" : "pb-3")}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="text-slate-400">
          {phaseLabel}
          {effectiveFocus && visibleCount < n && (
            <span className={cn("ml-2", st.sortedTextClass)}>
              · Focused ({visibleCount}/{n})
            </span>
          )}
        </span>

        <div className="flex flex-wrap items-center gap-3 text-slate-400">
          <span>
            Unsorted: <strong className="text-[#ebe2be] tabular-nums">{unsortedCount}</strong>
          </span>
          <span>
            Sorted: <strong className={cn(st.sortedTextClass, "tabular-nums")}>{sortedCount}</strong>
          </span>

          {!hideInternalControls && isLargeHeap && (
            <div className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#101217] p-0.5">
              <button
                type="button"
                onClick={() => setView("focus")}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[9.5px] transition-colors",
                  effectiveFocus
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Focus className="h-2.5 w-2.5" />
                Focus
              </button>
              <button
                type="button"
                onClick={() => setView("full")}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[9.5px] transition-colors",
                  !effectiveFocus
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Maximize2 className="h-2.5 w-2.5" />
                Full Tree
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          ref={svgRef}
          viewBox={`${zbX.toFixed(1)} ${zbY.toFixed(1)} ${zbW.toFixed(1)} ${zbH.toFixed(1)}`}
          preserveAspectRatio="xMidYMid meet"
          onPointerDown={handleSvgPointerDown}
          onPointerMove={handleSvgPointerMove}
          onPointerUp={handleSvgPointerUp}
          onPointerCancel={handleSvgPointerUp}
          className={cn(
            "mx-auto w-full select-none",
            compact ? "h-[195px]" : "h-[222px]",
            isDragging ? "cursor-grabbing" : "cursor-grab"
          )}
          role="img"
          aria-label={`Complete binary heap tree with ${unsortedCount} active heap nodes and ${sortedCount} detached sorted nodes`}
        >
          {edges.map((e) => (
            <line
              key={e.id}
              x1={e.x1}
              y1={e.y1}
              x2={e.x2}
              y2={e.y2}
              stroke={
                e.detached
                  ? st.tree.edgeDetached
                  : e.highlighted
                  ? st.tree.edgeActive
                  : st.tree.edgeNormal
              }
              strokeWidth={e.highlighted ? 2.1 : e.detached ? 1.1 : 1.5}
              strokeDasharray={e.detached ? "3 4" : undefined}
            />
          ))}

          {swapArc && (
            <motion.path
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              d={swapArc}
              fill="none"
              stroke={st.tree.swapArc}
              strokeWidth="2"
              strokeDasharray="5 3"
            />
          )}

          {nodes.map(({ idx1, itemId, val, x, y }) => {
            const role = getNodeRole(idx1, step);
            const isFixing = role === "fixing";
            const isSwap = role === "swap";
            const isCompare = role === "compare";
            const isJustSorted = role === "just-sorted";
            const isSorted = role === "sorted";

            const nodeSpec = isFixing
              ? st.tree.node.active
              : isSwap
              ? st.tree.node.swap
              : isCompare
              ? st.tree.node.compare
              : isJustSorted
              ? st.tree.node.justSorted
              : isSorted
              ? st.tree.node.sorted
              : st.tree.node.normal;

            const fill = nodeSpec.fill;
            const stroke = nodeSpec.stroke;
            const textColor = nodeSpec.text;

            const label = String(val).length > 5 ? `${String(val).slice(0, 4)}…` : String(val);

            return (
              <motion.g
                key={itemId}
                initial={false}
                animate={{ x, y, scale: isSwap ? 1.1 : 1 }}
                transition={{ type: "spring", stiffness: 250, damping: 24 }}
              >
                {isFixing && (
                  <circle r={radius + 5.5} fill="none" stroke={st.tree.haloActive} strokeWidth="2.2" />
                )}

                {isJustSorted && (
                  <circle r={radius + 5} fill="none" stroke={st.tree.haloSorted} strokeWidth="2.1" />
                )}

                {!isFixing && !isJustSorted && !isSorted && (
                  <circle
                    r={radius + 3.5}
                    fill="none"
                    stroke={isSwap ? st.tree.haloSwapDashed : st.tree.haloDashed}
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
                    fill={isSorted ? st.tree.indexSortedText : st.tree.indexText}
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

interface HeapBarLink {
  id: string;
  xFrom: number;
  xTo: number;
  label: string;
  active: boolean;
  tone: "gold" | "blue" | "coral";
}

function HeapBarLinkageOverlay({
  n,
  heapSize,
  step,
  linkWidth,
}: {
  n: number;
  heapSize: number;
  step: SimulationStep;
  linkWidth: number;
}) {
  const st = useStageTheme();
  const links = useMemo<HeapBarLink[]>(() => {
    if (n <= 1) return [];
    const pointers = step.highlights.pointers;
    const compare = step.highlights.compareIndices;
    const swaps = step.highlights.swapIndices;
    const xOf = (idx1: number) => ((idx1 - 0.5) / n) * linkWidth;

    const out: HeapBarLink[] = [];
    if (step.operation === "heap_insert" && pointers?.i && pointers?.parent) {
      if (pointers.i >= 1 && pointers.i <= n && pointers.parent >= 1 && pointers.parent <= n) {
        out.push({
          id: `ins-${pointers.i}-${pointers.parent}`,
          xFrom: xOf(pointers.i),
          xTo: xOf(pointers.parent),
          label: "⌊i/2⌋",
          active: true,
          tone: "blue",
        });
      }
      return out;
    }

    const parent1 = pointers?.i;
    if (!parent1 || parent1 < 1 || parent1 > heapSize) return out;

    const px = xOf(parent1);
    const left1 = parent1 * 2;
    const right1 = left1 + 1;

    if (left1 <= heapSize) {
      const active = compare.includes(left1) || swaps.includes(left1) || pointers?.left === left1;
      out.push({
        id: `lnk-${parent1}-${left1}`,
        xFrom: px,
        xTo: xOf(left1),
        label: "2i",
        active,
        tone: compare.includes(left1) ? "coral" : active ? "gold" : "blue",
      });
    }
    if (right1 <= heapSize) {
      const active = compare.includes(right1) || swaps.includes(right1) || pointers?.right === right1;
      out.push({
        id: `lnk-${parent1}-${right1}`,
        xFrom: px,
        xTo: xOf(right1),
        label: "2i+1",
        active,
        tone: compare.includes(right1) ? "coral" : active ? "gold" : "blue",
      });
    }
    return out;
  }, [n, heapSize, step, linkWidth]);

  return (
    <div className="h-[46px] w-full px-1">
      <svg
        viewBox={`0 0 ${linkWidth} 46`}
        preserveAspectRatio="none"
        className="h-[46px] w-full overflow-visible select-none"
        aria-label="Active parent to child heap index links below bars"
      >
        <defs>
          <marker id="heap-arrow-gold" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill={st.links.gold} />
          </marker>
          <marker id="heap-arrow-blue" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill={st.links.blue} />
          </marker>
          <marker id="heap-arrow-coral" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6 Z" fill={st.links.coral} />
          </marker>
        </defs>

        {links.length === 0 ? (
          <text
            x={linkWidth * 0.5}
            y={25}
            textAnchor="middle"
            fill={st.links.emptyText}
            fontSize="10.5"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            Parent (i) → child (2i, 2i+1) links appear during heapify
          </text>
        ) : (
          links.map((lnk) => {
            const isRightLabel = lnk.label === "2i+1";
            const dist = Math.abs(lnk.xTo - lnk.xFrom);
            const curveY = Math.min(41, Math.max(22, 18 + dist * 0.08)) + (isRightLabel ? 4 : 0);
            const midX = (lnk.xFrom + lnk.xTo) * 0.5;
            const badgeX = lnk.xFrom * 0.34 + lnk.xTo * 0.66;
            const badgeY = isRightLabel ? 28 : 13;
            const stroke =
              lnk.tone === "coral"
                ? st.links.coral
                : lnk.tone === "gold"
                ? st.links.gold
                : st.links.blue;
            const markerId =
              lnk.tone === "coral"
                ? "url(#heap-arrow-coral)"
                : lnk.tone === "gold"
                ? "url(#heap-arrow-gold)"
                : "url(#heap-arrow-blue)";

            return (
              <g key={lnk.id} opacity={lnk.active ? 1 : 0.78}>
                <circle cx={lnk.xFrom} cy={4} r={2.5} fill={st.links.gold} />
                <path
                  d={`M ${lnk.xFrom} 5 Q ${midX} ${curveY} ${lnk.xTo} 8`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={lnk.active ? 1.9 : 1.35}
                  markerEnd={markerId}
                />
                <rect
                  x={badgeX - 17}
                  y={badgeY}
                  width={34}
                  height={14}
                  rx={3}
                  fill={st.links.badgeFill}
                  stroke={st.links.badgeStroke}
                  strokeWidth="0.7"
                />
                <text
                  x={badgeX}
                  y={badgeY + 10.2}
                  textAnchor="middle"
                  fill={stroke}
                  fontSize="9.5"
                  fontWeight={600}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {lnk.label}
                </text>
              </g>
            );
          })
        )}
      </svg>
    </div>
  );
}

/**
 * Clean Matte Binary Heap Sort Stage with content-density zoom for tiles, bars, and tree viewBox.
 */
export function HeapSortStage({
  step,
  dataType,
  visualMode,
  treeMode,
  onTreeModeChange,
  hideTreeControls = false,
  zoom = 1,
  resetSignal = 0,
}: HeapSortStageProps) {
  const st = useStageTheme();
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

  const tileMetrics = getDensityTileMetrics(n, zoom);
  const barMetrics = getDensityBarMetrics(n, zoom, { dataType });
  const linkSvgWidth = Math.max(720, n * Math.max(18, barMetrics.slotPx));

  return (
    <div className="stage-canvas flex h-full flex-col justify-between p-4 sm:px-5 sm:py-4">
      <div className="flex flex-1 flex-col justify-center gap-3">
        {showBars ? (
          <div className="flex flex-col gap-2">
            <div className="w-full overflow-x-auto pb-1">
              <LayoutGroup id="heap-bars">
                <div style={barMetrics.trackStyle}>
                  <div
                    className={cn(
                      "relative flex h-[230px] items-end border-b border-white/15 px-1 pt-6 sm:h-[250px]",
                      barMetrics.slotPx < 15 ? "gap-[2px]" : "gap-[3px]"
                    )}
                  >
                    {heapSize > 0 && heapSize < n && (
                      <div
                        aria-hidden="true"
                        className={cn(
                          "pointer-events-none absolute top-4 bottom-0 z-10 border-l border-dashed",
                          st.sortedDashBorderClass
                        )}
                        style={{ left: `${(heapSize / n) * 100}%` }}
                      />
                    )}

                    {arr.map((val, idx0) => {
                      const idx1 = idx0 + 1;
                      const itemId = ids?.[idx0] ?? `el-${idx0}`;
                      const role = getNodeRole(idx1, step);
                      const pct = barHeightPct(val);
                      const isI = pointers?.i === idx1;
                      const isL = pointers?.left === idx1;
                      const isR = pointers?.right === idx1;

                      return (
                        <motion.div
                          key={itemId}
                          layout="position"
                          transition={{ type: "spring", stiffness: 280, damping: 26 }}
                          className="flex h-full min-w-[4px] flex-1 flex-col items-center justify-end"
                        >
                          {(isI || isL || isR) && (
                            <div className="mb-1 flex items-center gap-0.5 font-mono text-[9px] font-semibold leading-none">
                              {isI && <span className={st.pointerPivotClass}>i</span>}
                              {isL && <span className={st.pointerPrimaryClass}>2i</span>}
                              {isR && <span className={st.pointerPrimaryClass}>2i+1</span>}
                            </div>
                          )}

                          <motion.div
                            layout
                            animate={{ y: role === "swap" ? -8 : role === "fixing" ? -3 : 0 }}
                            transition={{ type: "spring", stiffness: 300, damping: 26 }}
                            style={{ height: `${pct}%`, backgroundColor: barHex(role, st) }}
                            className="w-full rounded-t-[3px] transition-colors duration-150"
                            title={`A[${idx1}] = ${String(val)}`}
                          />
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* ALWAYS-VISIBLE VALUE LABELS BELOW BASELINE (UPRIGHT & CENTERED) */}
                  <div
                    className={cn(
                      "flex px-1",
                      barMetrics.slotPx < 15 ? "gap-[2px]" : "gap-[3px]",
                      barMetrics.verticalLabels ? "min-h-[26px] pt-1.5 pb-0.5" : "min-h-[18px] pt-1.5 pb-0.5"
                    )}
                  >
                    {arr.map((val, idx0) => {
                      const idx1 = idx0 + 1;
                      const role = getNodeRole(idx1, step);
                      return (
                        <div
                          key={idx1}
                          className="flex min-w-[4px] flex-1 items-start justify-center overflow-visible"
                          title={`A[${idx1}] = ${String(val)}`}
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

                  {/* ACTIVE PARENT -> CHILDREN CURVED LINKAGE ARROWS */}
                  <HeapBarLinkageOverlay
                    n={n}
                    heapSize={heapSize}
                    step={step}
                    linkWidth={linkSvgWidth}
                  />
                </div>
              </LayoutGroup>
            </div>

            <div className="flex h-5 items-center justify-between font-mono text-[11px] text-slate-400">
              <span>
                Unsorted Heap: <strong className="text-[#ebe2be]">A[1..{heapSize}]</strong>
              </span>
              <span>
                Sorted Detached: <strong className={st.sortedTextClass}>{h.sortedIndices.length}</strong> / {n}
              </span>
            </div>
          </div>
        ) : (
          <>
            <BinaryHeapTreeSVG
              step={step}
              treeView={treeMode}
              onTreeViewChange={onTreeModeChange}
              hideInternalControls={hideTreeControls}
              zoom={zoom}
              resetSignal={resetSignal}
            />

            <div className="w-full overflow-x-auto pt-0.5 pb-1">
              <LayoutGroup id="heap-tiles">
                <div
                  className="mx-auto flex w-max items-end px-2"
                  style={{ gap: `${tileMetrics.tileGapPx}px` }}
                >
                  {arr.map((val, idx0) => {
                    const idx1 = idx0 + 1;
                    const itemId = ids?.[idx0] ?? `el-${idx0}`;
                    const role = getNodeRole(idx1, step);
                    const palette = tileClasses(role, st);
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
                    const arrowColor = isI ? st.pointerPivot : st.pointerPrimary;
                    const liftY = isSwapping
                      ? swapPair[0] === idx1
                        ? -12
                        : -8
                      : role === "fixing"
                      ? -7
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
                          isHeapBoundary && cn("mr-2 border-r border-dashed pr-2.5", st.sortedDashBorderClass)
                        )}
                      >
                        <div className="mb-1 flex h-7 flex-col items-center justify-end font-mono text-[9.5px]">
                          {arrowLabel ? (
                            <div className="flex flex-col items-center leading-tight">
                              <span style={{ color: arrowColor }} className="font-semibold">
                                {arrowLabel}
                              </span>
                              <svg width="8" height="11" viewBox="0 0 8 11" aria-hidden="true">
                                <line x1="4" y1="0" x2="4" y2="8" stroke={arrowColor} strokeWidth="1.4" />
                                <polygon points="1.5,6.5 6.5,6.5 4,10.5" fill={arrowColor} />
                              </svg>
                            </div>
                          ) : null}
                        </div>

                        <motion.div
                          animate={{ y: liftY, scale: isSwapping ? 1.07 : 1 }}
                          transition={{ type: "spring", stiffness: 310, damping: 24 }}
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
                          title={`A[${idx1}] = ${String(val)}`}
                        >
                          <span className="truncate">{String(val)}</span>
                        </motion.div>

                        <span
                          className={cn(
                            "mt-1 font-mono text-[9.5px] tabular-nums",
                            idx1 <= heapSize ? "text-slate-400" : cn(st.sortedTextClass, "opacity-75")
                          )}
                        >
                          {idx1}
                        </span>
                      </motion.div>
                    );
                  })}
                </div>
              </LayoutGroup>

              <p className="mt-1.5 h-5 text-center font-mono text-[11px] text-[#bfa2d6]">
                {swapPair.length === 2
                  ? `Swapping positions A[${swapPair[0]}] ↔ A[${swapPair[1]}]`
                  : "\u00A0"}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Locked 2-line Narration & Legend */}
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
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.unsortedBg)} /> Unsorted Keys
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.activeBg)} /> Fixing (Parent)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.compareBg)} /> Comparing Children
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.swapBg)} /> Swapping
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.sortedBoxClass)} /> Detached Sorted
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
