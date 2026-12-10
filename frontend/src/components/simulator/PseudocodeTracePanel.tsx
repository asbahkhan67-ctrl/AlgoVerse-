"use client";

import {
  HOARE_PARTITION_CODE,
  LOMUTO_PARTITION_CODE,
  QUICKSORT_CODE,
  QUICKSORT_LOMUTO_CODE,
} from "@/engine/quicksort";
import { FISHER_YATES_CODE } from "@/engine/shuffle";
import type { DataItem, PartitionScheme, QuickSortMode, SimulationStep } from "@/engine/types";
import { cn } from "@/lib/utils";

interface PseudocodeTracePanelProps {
  mode: QuickSortMode;
  scheme: PartitionScheme;
  step: SimulationStep;
  initialArray: DataItem[];
}

export function PseudocodeTracePanel({
  mode,
  scheme,
  step,
  initialArray,
}: PseudocodeTracePanelProps) {
  const showQuickSortBlock = mode === "quicksort-hoare";
  const primaryBlock =
    mode === "fisher-yates-shuffle"
      ? { id: "FISHER-YATES" as const, lines: FISHER_YATES_CODE }
      : scheme === "lomuto"
      ? { id: "LOMUTO-PARTITION" as const, lines: LOMUTO_PARTITION_CODE }
      : { id: "HOARE-PARTITION" as const, lines: HOARE_PARTITION_CODE };

  const pointers = step.highlights.pointers;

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
      {/* Live Plain-English Variable Values */}
      <div className="grid grid-cols-3 gap-2 font-mono text-xs">
        <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
          <div className="text-[10px] text-slate-500">Left (i)</div>
          <div className="mt-0.5 font-semibold text-[#4fd1c5]">{pointers?.i ?? "—"}</div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
          <div className="text-[10px] text-slate-500">Right (j)</div>
          <div className="mt-0.5 font-semibold text-[#d95f43]">{pointers?.j ?? "—"}</div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
          <div className="text-[10px] text-slate-500">Pivot (x)</div>
          <div className="mt-0.5 truncate font-semibold text-[#e6b333]">
            {pointers?.pivotValue !== undefined ? String(pointers.pivotValue) : "—"}
          </div>
        </div>
      </div>

      {/* Pseudocode Blocks */}
      <div className="space-y-2.5">
        {renderBlock(primaryBlock.id, primaryBlock.lines)}
        {showQuickSortBlock &&
          renderBlock("QUICKSORT", scheme === "lomuto" ? QUICKSORT_LOMUTO_CODE : QUICKSORT_CODE)}
      </div>

      {/* Collapsible Starting List Reference */}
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
