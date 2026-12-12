"use client";

import { useState } from "react";
import { BarChart3, ShieldCheck } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BreakdownStatCard } from "@/components/ui/breakdown-stat-card";
import { runHeapSortScalingSweep } from "@/engine/heapsort";
import type { HeapRunResult, HeapScalingPoint, SimulationStep } from "@/engine/types";
import { useStageTheme } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

interface HeapTimingHUDProps {
  run: HeapRunResult;
  step: SimulationStep;
}

interface HeapSweepSnapshot {
  points: HeapScalingPoint[];
  presorted: boolean;
  order: HeapRunResult["order"];
}

export function HeapTimingHUD({ run, step }: HeapTimingHUDProps) {
  const st = useStageTheme();
  const [sweep, setSweep] = useState<HeapSweepSnapshot | null>(null);

  const handleRunSweep = (presorted: boolean) => {
    const points = runHeapSortScalingSweep(run.order, presorted);
    setSweep({ points, presorted, order: run.order });
  };

  const sweepStale = sweep !== null && sweep.order !== run.order;

  return (
    <div className="space-y-4">
      {/* Plain-English Worst-Case Guarantee Card */}
      <div className="glass-subtle rounded-lg p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded border px-2 py-0.5 font-mono text-[11px] font-semibold",
              st.sortedBadgeClass
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Worst-Case Guarantee
          </span>
          <span className="font-mono text-xs font-semibold text-white">Always O(n log n)</span>
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
          Unlike Quick Sort, Binary Heap Sort never slows down to <strong className="text-white">O(n²)</strong> — even if the list is already sorted or reversed. Phase 1 builds the heap in linear <strong className={st.sortedTextClass}>O(n)</strong> time, and Phase 2 sorts in guaranteed <strong className="text-white">O(n log n)</strong>.
        </p>

        <div className="mt-3 space-y-1 border-t border-white/8 pt-2.5 font-mono text-[11px]">
          <div className={cn("flex justify-between", st.sortedTextClass)}>
            <span>Phase 1 Build · 2(n − lg(n+1))</span>
            <span className="tabular-nums">≤ {run.closedFormBuildOps} ops</span>
          </div>
          <div className="flex justify-between text-[#e6b333]">
            <span>Single Heapify · 2(lg(n+1) − 1)</span>
            <span className="tabular-nums">≤ {run.closedFormFixMaxOps} ops</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Total Worst-Case Limit</span>
            <span className="tabular-nums">≤ {run.closedFormTotalWorstOps} ops</span>
          </div>
        </div>
      </div>

      {/* Live Step Counters */}
      <div className="grid grid-cols-2 gap-2 font-mono">
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">This Step Time</div>
          <div className="mt-0.5 text-sm font-semibold text-white tabular-nums">
            +{step.metrics.stepCostUs.toFixed(2)} µs
          </div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">Time So Far</div>
          <div className="mt-0.5 text-sm font-semibold text-white tabular-nums">
            {step.metrics.cumulativeRealUs.toFixed(1)} µs
          </div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">Comparisons</div>
          <div className="mt-0.5 text-sm font-semibold text-[#ebe2be] tabular-nums">
            {step.metrics.comparisons}
          </div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">Swaps · Tree Level</div>
          <div className="mt-0.5 text-sm font-semibold text-[#9c7ab8] tabular-nums">
            {step.metrics.swaps}{" "}
            <span className="text-xs text-slate-500">/ L{step.metrics.recursionDepth}</span>
          </div>
        </div>
      </div>

      {/* Phase 1 (BUILD-HEAP) vs Phase 2 (Extract & Heapify) Real Stage Timing */}
      <BreakdownStatCard
        label="Total Compute Time"
        period={`${run.size} items`}
        value={run.totalRealComputeUs}
        format={(val) => `${val.toFixed(1)} µs`}
        defaultExpanded
        segments={run.stageTimings.map((st) => ({
          id: st.stageId,
          label: st.stageName,
          value: st.realComputeUs,
          color: st.tone,
        }))}
      />

      {/* Empirical Scaling Curve: Prove BUILD-HEAP is O(n) while HEAPSORT holds O(n log n) */}
      <div className="rounded-lg border border-white/8 bg-[#14161b] p-3.5">
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-200">
          <BarChart3 className="h-3.5 w-3.5 text-slate-400" />
          Compare Build O(n) vs Sort O(n log n)
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          Benchmark 16 → 1,024 items to see Phase 1 stay linear and total work hold O(n log n).
        </p>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleRunSweep(false)}
            className={cn(
              "h-8 cursor-pointer rounded-md border px-2.5 text-[11px] font-semibold transition-colors",
              sweep && !sweep.presorted
                ? "border-[#ebe2be] bg-[#ebe2be] text-[#14161b]"
                : "border-white/14 bg-[#1a1e26] text-slate-200 hover:border-white/30"
            )}
          >
            Test Random Data
          </button>
          <button
            type="button"
            onClick={() => handleRunSweep(true)}
            data-keep-white={sweep && sweep.presorted ? "true" : undefined}
            className={cn(
              "h-8 cursor-pointer rounded-md border px-2.5 text-[11px] font-semibold transition-colors",
              sweep && sweep.presorted
                ? st.isLight
                  ? "border-[#2563eb] bg-[#2563eb] text-white"
                  : "border-[#5ea4ff] bg-[#5ea4ff] text-[#090b0f]"
                : st.isLight
                ? "border-[#2563eb]/35 bg-[#dbeafe]/80 text-[#1d4ed8] hover:border-[#2563eb]"
                : "border-[#5ea4ff]/40 bg-[#162238] text-[#93c5fd] hover:border-[#5ea4ff]"
            )}
          >
            Test Already Sorted
          </button>
        </div>

        {sweep && (
          <div className="mt-3 space-y-2">
            {sweepStale && (
              <p className="font-mono text-[10px] text-[#e6b333]">
                Showing {sweep.order === "max" ? "Max-Heap" : "Min-Heap"} — click above to re-test current mode.
              </p>
            )}
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={sweep.points} margin={{ top: 8, right: 8, left: -12, bottom: 2 }}>
                  <CartesianGrid stroke={st.chart.gridStroke} strokeDasharray="3 3" />
                  <XAxis dataKey="n" stroke={st.chart.axisStroke} fontSize={10} />
                  <YAxis stroke={st.chart.axisStroke} fontSize={10} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: st.chart.tooltipBg,
                      borderColor: st.chart.tooltipBorder,
                      color: st.chart.tooltipText,
                      borderRadius: "8px",
                      fontSize: "11px",
                      fontFamily: "monospace",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "10px", fontFamily: "monospace" }} />
                  <Line
                    type="monotone"
                    dataKey="measuredComparisons"
                    name="Total Measured"
                    stroke={st.chart.seriesPrimary}
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="buildComparisons"
                    name="Phase 1 Build O(n)"
                    stroke={st.chart.seriesBlue}
                    strokeWidth={1.8}
                    dot={{ r: 2 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="theoreticalWorstNLogN"
                    name="2 n lg n Ceiling"
                    stroke={st.chart.seriesGold}
                    strokeWidth={1.4}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
