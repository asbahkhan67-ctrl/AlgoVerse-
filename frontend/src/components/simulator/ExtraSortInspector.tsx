"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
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
import { useIsClient } from "@/components/simulator/SimulatorViewportShell";
import { BreakdownStatCard } from "@/components/ui/breakdown-stat-card";
import { generateInsertionSortTrace, INSERTION_SORT_CODE } from "@/engine/insertionsort";
import { generateMergeSortTrace, MERGE_SORT_CODE } from "@/engine/mergesort";
import { generateSyntheticDataset } from "@/engine/presets";
import type { ExtraSortRunResult, SimulationStep } from "@/engine/types";
import { useStageTheme } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

interface ExtraSortInspectorProps {
  mode: "code" | "complexity";
  run: ExtraSortRunResult;
  step: SimulationStep;
}

interface ScalingPoint {
  n: number;
  measuredOps: number;
  theoreticalPrimary: number;
  theoreticalSecondary?: number;
}

export function ExtraSortInspector({ mode, run, step }: ExtraSortInspectorProps) {
  const isClient = useIsClient();
  const st = useStageTheme();
  const [sweepKind, setSweepKind] = useState<"random" | "presorted" | "reverse" | null>(null);
  const [sweepPoints, setSweepPoints] = useState<ScalingPoint[] | null>(null);

  const isMerge = run.algorithm === "mergesort";
  const codeLines = isMerge ? MERGE_SORT_CODE : INSERTION_SORT_CODE;
  const pointers = step.highlights.pointers;

  const handleRunSweep = (kind: "random" | "presorted" | "reverse") => {
    const sizes = [16, 32, 64, 128, 256, 512];
    const pts: ScalingPoint[] = sizes.map((n) => {
      const data = generateSyntheticDataset(n, kind, "integer");
      if (isMerge) {
        const res = generateMergeSortTrace({ input: data, dataType: "integer" });
        const last = res.steps[res.steps.length - 1];
        return {
          n,
          measuredOps: last?.metrics.comparisons ?? 0,
          theoreticalPrimary: Math.round(n * Math.log2(n)),
        };
      }
      const res = generateInsertionSortTrace({ input: data, dataType: "integer" });
      const last = res.steps[res.steps.length - 1];
      return {
        n,
        measuredOps: (last?.metrics.comparisons ?? 0) + (last?.metrics.swaps ?? 0),
        theoreticalPrimary: n - 1,
        theoreticalSecondary: Math.round((n * (n - 1)) / 2),
      };
    });
    setSweepKind(kind);
    setSweepPoints(pts);
  };

  if (mode === "code") {
    return (
      <div className="flex flex-col gap-3.5">
        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
            <div className="text-[10px] text-slate-500">
              {isMerge ? "Left (L)" : "Pass (i)"}
            </div>
            <div className={cn("mt-0.5 font-semibold", st.sortedTextClass)}>
              {pointers?.i ?? "—"}
            </div>
          </div>
          <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
            <div className="text-[10px] text-slate-500">
              {isMerge ? "Right (R)" : "Cursor (j)"}
            </div>
            <div className="mt-0.5 font-semibold text-[#d95f43]">
              {pointers?.j ?? "—"}
            </div>
          </div>
          <div className="rounded-lg border border-white/8 bg-[#14161b] px-2.5 py-2">
            <div className="text-[10px] text-slate-500">
              {isMerge ? "Window" : "Active Key"}
            </div>
            <div className="mt-0.5 truncate font-semibold text-[#e6b333]">
              {isMerge
                ? step.highlights.partitionRange
                  ? `${step.highlights.partitionRange[0]}..${step.highlights.partitionRange[1]}`
                  : "—"
                : pointers?.pivotValue !== undefined
                ? String(pointers.pivotValue)
                : "—"}
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-lg border border-white/8 bg-[#14161b]">
          <div className="flex items-center justify-between border-b border-white/8 bg-[#101217] px-3 py-2 font-mono text-[11px] font-semibold text-slate-200">
            <span>{codeLines[0]}</span>
            <span className="rounded bg-[#e6b333]/18 px-1.5 py-0.5 text-[10px] text-[#e6b333]">
              Line {step.activeLine}
            </span>
          </div>
          <div className="py-1 font-mono text-[11px] leading-relaxed">
            {codeLines.slice(1).map((line, idx) => {
              const lineNumber = idx + 1;
              const active = step.activeLine === lineNumber;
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

        <details className="rounded-lg border border-white/8 bg-[#14161b]">
          <summary className="cursor-pointer px-3 py-2 font-mono text-[11px] text-slate-400 hover:text-white">
            Starting List ({run.initialArray.length} items)
          </summary>
          <div className="max-h-36 overflow-y-auto border-t border-white/8 px-3 py-2 font-mono text-[11px]">
            {run.initialArray.map((val, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between border-b border-white/[0.04] py-0.5"
              >
                <span className="text-slate-500">A[{idx + 1}]</span>
                <span className="text-slate-200">{String(val)}</span>
              </div>
            ))}
          </div>
        </details>
      </div>
    );
  }

  const badgeTone =
    run.scenarioLabel === "Worst-Case Scenario"
      ? "border-[#d95f43]/45 bg-[#d95f43]/15 text-[#f19b85]"
      : run.scenarioLabel === "Best Case"
      ? st.sortedBadgeClass
      : "border-white/14 bg-white/6 text-slate-200";

  return (
    <div className="space-y-4">
      <div className="glass-subtle rounded-lg p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className={cn("rounded border px-2 py-0.5 font-mono text-[11px] font-semibold", badgeTone)}>
            {isMerge ? "Guaranteed Split" : run.scenarioLabel}
          </span>
          <span className="font-mono text-xs font-semibold text-white">
            {run.expectedAsymptotic}
          </span>
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{run.plainExplanation}</p>

        <div className="mt-3 space-y-1 border-t border-white/8 pt-2.5 font-mono text-[11px]">
          <div className="flex justify-between text-slate-300">
            <span>Memory / Extra Space</span>
            <span className="text-[#ebe2be]">{run.spaceComplexity}</span>
          </div>
          <div className="flex justify-between text-slate-400">
            <span>Stability</span>
            <span className={st.sortedTextClass}>Stable (equal keys keep order)</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono">
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">This Step Time</div>
          <div className="mt-0.5 text-sm font-semibold text-white tabular-nums">
            {isClient ? `+${step.metrics.stepCostUs.toFixed(2)} µs` : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">Time So Far</div>
          <div className="mt-0.5 text-sm font-semibold text-white tabular-nums">
            {isClient ? `${step.metrics.cumulativeRealUs.toFixed(1)} µs` : "—"}
          </div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">Comparisons</div>
          <div className="mt-0.5 text-sm font-semibold text-[#ebe2be] tabular-nums">
            {step.metrics.comparisons}
          </div>
        </div>
        <div className="rounded-lg border border-white/8 bg-[#14161b] p-2.5">
          <div className="text-[10px] text-slate-500">
            {isMerge ? "Merge Writes" : "Shifts / Swaps"}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-[#9c7ab8] tabular-nums">
            {step.metrics.swaps}
          </div>
        </div>
      </div>

      {isClient && (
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
      )}

      <div className="rounded-lg border border-white/8 bg-[#14161b] p-3.5">
        <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-200">
          <BarChart3 className="h-3.5 w-3.5 text-slate-400" />
          Compare Speed as Size Grows
        </div>
        <p className="mt-1 text-[11px] text-slate-400">
          Measure operations from 16 up to 512 items.
        </p>

        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleRunSweep("random")}
            className={cn(
              "h-8 cursor-pointer rounded-md border px-2.5 text-[11px] font-semibold transition-colors",
              sweepKind === "random"
                ? "border-[#ebe2be] bg-[#ebe2be] text-[#14161b]"
                : "border-white/14 bg-[#1a1e26] text-slate-200 hover:border-white/30"
            )}
          >
            Test Random Data
          </button>
          <button
            type="button"
            onClick={() => handleRunSweep(isMerge ? "presorted" : "reverse")}
            data-keep-white={sweepKind === "presorted" || sweepKind === "reverse" ? "true" : undefined}
            className={cn(
              "h-8 cursor-pointer rounded-md border px-2.5 text-[11px] font-semibold transition-colors",
              sweepKind === "presorted" || sweepKind === "reverse"
                ? st.isLight
                  ? "border-[#2563eb] bg-[#2563eb] text-white"
                  : "border-[#5ea4ff] bg-[#5ea4ff] text-[#090b0f]"
                : "border-white/14 bg-[#1a1e26] text-slate-200 hover:border-white/30"
            )}
          >
            {isMerge ? "Test Sorted Data" : "Test Reversed O(n²)"}
          </button>
        </div>

        {sweepPoints && (
          <div className="mt-3 h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sweepPoints} margin={{ top: 8, right: 8, left: -10, bottom: 2 }}>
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
                  dataKey="measuredOps"
                  name="Measured Ops"
                  stroke={st.chart.seriesPrimary}
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="theoreticalPrimary"
                  name={isMerge ? "n log₂ n" : "Best O(n)"}
                  stroke={st.chart.seriesBlue}
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                />
                {!isMerge && (
                  <Line
                    type="monotone"
                    dataKey="theoreticalSecondary"
                    name="Worst O(n²)"
                    stroke={st.chart.seriesCoral}
                    strokeWidth={1.5}
                    strokeDasharray="5 3"
                    dot={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
