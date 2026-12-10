"use client";

import {
  BUILD_HEAP_CODE,
  HEAPIFY_MAX_CODE,
  HEAPIFY_MIN_CODE,
  HEAPSORT_CODE,
  HEAP_INSERT_MAX_CODE,
  HEAP_INSERT_MIN_CODE,
} from "@/engine/heapsort";
import type { DataItem, HeapOrder, HeapSortMode, SimulationStep } from "@/engine/types";
import { cn } from "@/lib/utils";

interface HeapPseudocodePanelProps {
  mode: HeapSortMode;
  order: HeapOrder;
  step: SimulationStep;
  initialArray: DataItem[];
}

export function HeapPseudocodePanel({
  mode,
  order,
  step,
  initialArray,
}: HeapPseudocodePanelProps) {
  const pointers = step.highlights.pointers;
  const heapifyLines = order === "max" ? HEAPIFY_MAX_CODE : HEAPIFY_MIN_CODE;
  const insertLines = order === "max" ? HEAP_INSERT_MAX_CODE : HEAP_INSERT_MIN_CODE;

  const renderBlock = (blockId: SimulationStep["pseudocodeBlock"], lines: string[]) => (
    <div className="overflow-hidden rounded-lg border border-white/8 bg-[#14161b]">
      <div className="flex items-center justify-between border-b border-white/8 bg-[#101217] px-3 py-2 font-mono text-[11px] font-semibold text-slate-200">
        <span>{lines[0]}</span>
        {step.pseudocodeBlock === blockId && (
          <span className="rounded bg-[#e6b333]/18 px-1.5 py-0.5 text-[10px] text-[#e6b333]">
            Line {step.activeLine}
          </span>
        )}
      </div>
      <div className="py-1 font-mono text-[11px] leading-relaxed">
        {lines.slice(1).map((line, idx) => {
          const lineNumber = idx + 1;
          const active = step.pseudocodeBlock === blockId && step.activeLine === lineNumber;
          return (
            <div
              key={lineNumber}
              className={cn(
                "px-3 py-1 transition-colors",
                active
                  ? "border-l-2 border-[#e6b333] bg-[#e6b333]/14 font-semibold text-white"
                  : "text-slate-400"
              )}
            >
              {line}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Live Tree Index Registers (1-indexed Dr. Sattar formulas) */}
      <div className="grid grid-cols-3 gap-2 font-mono text-xs">
        <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
          <div className="text-[10px] text-slate-500">Node (i)</div>
          <div className="mt-0.5 font-semibold text-[#e6b333]">{pointers?.i ?? "—"}</div>
        </div>
        {mode === "heap-insert" ? (
          <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
            <div className="text-[10px] text-slate-500">Parent (⌊i/2⌋)</div>
            <div className="mt-0.5 font-semibold text-[#4fd1c5]">{pointers?.parent ?? "—"}</div>
          </div>
        ) : (
          <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
            <div className="text-[10px] text-slate-500">Left (2i)</div>
            <div className="mt-0.5 font-semibold text-[#4fd1c5]">{pointers?.left ?? "—"}</div>
          </div>
        )}
        <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
          <div className="text-[10px] text-slate-500">
            {mode === "heap-insert" ? "Heap Size" : "Right (2i+1)"}
          </div>
          <div className="mt-0.5 font-semibold text-[#d95f43]">
            {mode === "heap-insert" ? (step.highlights.heapSize ?? "—") : (pointers?.right ?? "—")}
          </div>
        </div>
      </div>

      {/* Synchronized Pseudocode Blocks */}
      <div className="space-y-2.5">
        {mode === "heap-insert" ? (
          renderBlock("HEAP-INSERT", insertLines)
        ) : (
          <>
            {renderBlock("HEAPIFY", heapifyLines)}
            {mode === "build-heap"
              ? renderBlock("BUILD-HEAP", BUILD_HEAP_CODE)
              : renderBlock("HEAPSORT", HEAPSORT_CODE)}
          </>
        )}
      </div>

      {/* Collapsible Starting List */}
      <details className="rounded-lg border border-white/8 bg-[#14161b]">
        <summary className="cursor-pointer px-3 py-2 font-mono text-[11px] text-slate-400 hover:text-white">
          Starting List ({initialArray.length} items)
        </summary>
        <div className="max-h-36 overflow-y-auto border-t border-white/8 px-3 py-2 font-mono text-[11px]">
          {initialArray.map((val, idx) => (
            <div key={idx} className="flex items-center justify-between border-b border-white/[0.04] py-0.5">
              <span className="text-slate-500">A[{idx + 1}]</span>
              <span className="text-slate-200">{String(val)}</span>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
