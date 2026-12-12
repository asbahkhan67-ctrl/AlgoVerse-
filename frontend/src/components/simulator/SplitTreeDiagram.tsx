"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Focus, Maximize2 } from "lucide-react";
import { computePlanarSplitTreeLayout } from "@/engine/treeLayout";
import type { RecursionNode } from "@/engine/types";
import { useStageTheme } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

export type TreeFocusMode = "auto" | "focus" | "full";

export interface SplitTreeDiagramProps {
  nodes: RecursionNode[];
  totalN: number;
  title?: string;
  treeMode?: TreeFocusMode;
  onTreeModeChange?: (mode: "focus" | "full") => void;
  compact?: boolean;
  hideInternalControls?: boolean;
  zoom?: number;
  resetSignal?: number;
}

/**
 * Shared mathematically planar Split Tree used by Quick Sort, Merge Sort, and Race Arena.
 * Zooming adjusts the internal SVG viewBox camera in-place while keeping the frame 100% full-width.
 */
export function SplitTreeDiagram({
  nodes,
  totalN,
  title = "Split Tree",
  treeMode: controlledTreeMode,
  onTreeModeChange,
  compact = false,
  hideInternalControls = false,
  zoom = 1,
  resetSignal = 0,
}: SplitTreeDiagramProps) {
  const st = useStageTheme();
  const [internalMode, setInternalMode] = useState<TreeFocusMode>("auto");
  const activeTreeMode = controlledTreeMode ?? internalMode;

  const isLargeTree = nodes.length > 12 || totalN > 16;
  const effectiveFocus =
    activeTreeMode === "focus" || (activeTreeMode === "auto" && isLargeTree);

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

  const setMode = (next: "focus" | "full") => {
    setPan({ x: 0, y: 0 });
    if (onTreeModeChange) onTreeModeChange(next);
    else setInternalMode(next);
  };

  const { visibleNodes, positioned, edges, viewBox, nodeRadius } = useMemo(
    () => computePlanarSplitTreeLayout(nodes, effectiveFocus),
    [nodes, effectiveFocus]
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

  if (nodes.length === 0) return null;

  return (
    <div className={cn("w-full border-b border-white/6", compact ? "pb-2" : "pb-3")}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
        <span>
          {title}{" "}
          {effectiveFocus && nodes.length > visibleNodes.length && (
            <span className={st.sortedTextClass}>
              · Focused ({visibleNodes.length}/{nodes.length})
            </span>
          )}
        </span>

        <div className="flex items-center gap-2">
          <span>
            {nodes.filter((n) => n.status === "sorted").length}/{nodes.length} done
          </span>

          {!hideInternalControls && isLargeTree && (
            <div className="inline-flex items-center gap-0.5 rounded border border-white/10 bg-[#101217] p-0.5">
              <button
                type="button"
                onClick={() => setMode("focus")}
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
                onClick={() => setMode("full")}
                className={cn(
                  "inline-flex h-5 cursor-pointer items-center gap-1 rounded px-1.5 text-[9.5px] transition-colors",
                  !effectiveFocus
                    ? "bg-[#ebe2be] font-semibold text-[#14161b]"
                    : "text-slate-400 hover:text-white"
                )}
              >
                <Maximize2 className="h-2.5 w-2.5" />
                All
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
          aria-label={`${title} showing active partitions and recursive groups`}
        >
          {edges.map((e) => (
            <motion.line
              key={e.id}
              initial={false}
              animate={{ opacity: 1, x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 }}
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              stroke={e.active ? st.tree.edgeActive : st.tree.edgeNormal}
              strokeWidth={e.active ? 1.8 : 1.3}
            />
          ))}

          {positioned.map(({ x, y, node }) => {
            const isActive = node.status === "active";
            const isSorted = node.status === "sorted";
            const isPartitioned = node.status === "partitioned";

            const styleSpec = isActive
              ? st.tree.node.active
              : isPartitioned
              ? st.tree.node.partitioned
              : isSorted
              ? st.tree.node.sorted
              : st.tree.node.pending;

            const fill = styleSpec.fill;
            const stroke = styleSpec.stroke;
            const textColor = styleSpec.text;

            const displayLabel =
              node.pivotValue !== undefined
                ? String(node.pivotValue).slice(0, 5)
                : node.values.length === 1
                ? String(node.values[0]).slice(0, 5)
                : `${node.p}..${node.r}`;

            return (
              <motion.g
                key={node.id}
                initial={{ opacity: 0, scale: 0.72, x, y }}
                animate={{ opacity: 1, scale: 1, x, y }}
                transition={{ type: "spring", stiffness: 280, damping: 26 }}
              >
                {isActive && (
                  <circle
                    r={nodeRadius + 5.5}
                    fill="none"
                    stroke={st.tree.haloActive}
                    strokeWidth="2.1"
                  />
                )}

                {!isActive && !isSorted && (
                  <circle
                    r={nodeRadius + 3.5}
                    fill="none"
                    stroke={st.tree.haloDashed}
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
                    fill={isActive ? st.tree.haloActive : st.tree.rangeLabel}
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
