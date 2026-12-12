"use client";

import { useState } from "react";
import { BarChart3, Shuffle } from "lucide-react";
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
import { runQuickSortScalingSweep } from "@/engine/quicksort";
import type { ScalingBenchmarkPoint, SimulationRunResult, SimulationStep } from "@/engine/types";
import { useStageTheme } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

interface StageTimingHUDProps {
  run: SimulationRunResult;
  step: SimulationStep;
  onTriggerShuffle: () => void;
}

interface SweepSnapshot {
  points: ScalingBenchmarkPoint[];
  presorted: boolean;
  scheme: SimulationRunResult["scheme"];
  pivotStrategy: SimulationRunResult["pivotStrategy"];
}

export function StageTimingHUD({ run, step, onTriggerShuffle }: StageTimingHUDProps) {
  const st = useStageTheme();
  const [sweep, setSweep] = useState<SweepSnapshot | null>(null);
  const cls = run.inputClassification;

  const handleRunSweep = (presorted: boolean) => {
    const points = runQuickSortScalingSweep(run.pivotStrategy, run.scheme, presorted);
    setSweep({
      points,
      presorted,
      scheme: run.scheme,
      pivotStrategy: run.pivotStrategy,
    });
  };

  const sweepStale =
    sweep !== null && (sweep.scheme !== run.scheme || sweep.pivotStrategy !== run.pivotStrategy);

  const badgeTone =
    cls.scenarioLabel === "Worst-Case Scenario"
      ? "border-[#d95f43]/45 bg-[#d95f43]/15 text-[#f19b85]"
      : cls.scenarioLabel === "Best Case"
      ? st.sortedBadgeClass
      : "border-white/14 bg-white/6 text-slate-200";

  return (
    <div className="space-y-4">
      {/* Plain-English Scenario Verdict */}
      <div className="glass-subtle rounded-lg p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("rounded border px-2 py-0.5 font-mono text-[11px] font-semibold", badgeTone)}>
            {cls.scenarioLabel}
          </span>
          <span className="font-mono text-xs font-semibold text-white">{cls.expectedAsymptotic}</span>
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{cls.plainExplanation}</p>

        {cls.isWorstCaseTrap && (
          <button
            type="button"
            onClick={onTriggerShuffle}
            className="mt-3 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-[#d95f43] px-3 text-xs font-semibold text-white hover:bg-[#e17056]"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle Data to Fix
          </button>
        )}

        <div className="mt-3 space-y-1 border-t border-white/8 pt-2.5 font-mono text-[11px]">
          <div className={cn("flex justify-between", st.sortedTextClass)}>
            <span>Best Case (n lg n + 1)</span>
            <span className="tabular-nums">~{cls.closedFormBestOps} ops</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Average Case (1.386 n lg n)</span>
            <span className="tabular-nums">~{cls.closedFormAvgOps} ops</span>
          </div>
          <div className="flex justify-between text-[#d95f43]">
            <span>Worst-Case (n(n−1)/2)</span>
            <span className="tabular-nums">{cls.closedFormWorstOps} ops</span>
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
          <div className="text-[10px] text-slate-500">Swaps · Depth</div>
          <div className="mt-0.5 text-sm font-semibold text-[#9c7ab8] tabular-nums">
            {step.metrics.swaps} <span className="text-xs text-slate-500">/ d={step.metrics.recursionDepth}</span>
          </div>
        </div>
      </div>

      {/* Time Per Stage Breakdown (21st.dev BreakdownStatCard restyled matte) */}
      <BreakdownStatCard
        label="Total Compute Time"
        period={`${cls.size} items`}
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

      {/* Compare Growth Speed Chart (On-Demand) */}
      <div className="rounded-lg border border-white/8 bg-[#14161b] p-3.5">
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-200">
          <BarChart3 className="h-3.5 w-3.5 text-slate-400" />
          Compare Speed as Size Grows
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          Measure real work from 16 up to 1,024 items.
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
            Test Average Case
          </button>
          <button
            type="button"
            onClick={() => handleRunSweep(true)}
            className={cn(
              "h-8 cursor-pointer rounded-md border px-2.5 text-[11px] font-semibold transition-colors",
              sweep && sweep.presorted
                ? "border-[#d95f43] bg-[#d95f43] text-white"
                : "border-[#d95f43]/40 bg-[#231514] text-[#f19b85] hover:border-[#d95f43]"
            )}
          >
            Test Worst-Case
          </button>
        </div>

        {sweep && (
          <div className="mt-3 space-y-2">
            {sweepStale && (
              <p className="font-mono text-[10px] text-[#e6b333]">
                Showing {sweep.scheme} ({sweep.pivotStrategy}) — click above to re-test current options.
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
                    name={sweep.presorted ? "Measured (Worst)" : "Measured (Avg)"}
                    stroke={st.chart.seriesPrimary}
                    strokeWidth={2}
                    dot={{ r: 2.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="theoreticalExpected"
                    name="Average Case"
                    stroke={st.chart.seriesBlue}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                  {sweep.presorted && (
                    <Line
                      type="monotone"
                      dataKey="theoreticalWorst"
                      name="Worst-Case O(n²)"
                      stroke={st.chart.seriesCoral}
                      strokeWidth={1.5}
                      strokeDasharray="5 3"
                      dot={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
