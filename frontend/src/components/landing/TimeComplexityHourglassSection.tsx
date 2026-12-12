"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { AlertTriangle, Gauge } from "lucide-react";
import type { ComplexityMode } from "@/components/scene3d/ComplexityHourglass3D";
import { NumberTicker } from "@/components/ui/NumberTicker";
import { cn } from "@/lib/utils";

const ComplexityHourglass3D = dynamic(
  () => import("@/components/scene3d/ComplexityHourglass3D").then((m) => m.ComplexityHourglass3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center font-mono text-xs text-indigo-300/70">
        Loading Studio Glass Hourglass...
      </div>
    ),
  }
);

const SAMPLE_SIZES = [16, 64, 512, 4096] as const;

/**
 * Pure pitch-black Time Complexity Showcase inspired directly by Time complexity 1.jpg:
 * sharp studio-lit glass hourglass with cobalt-indigo sand grains flanked by thin display copy.
 */
export function TimeComplexityHourglassSection() {
  const [mode, setMode] = useState<ComplexityMode>("nlogn");
  const [n, setN] = useState<number>(64);

  const lgN = Math.log2(n);
  const quickAvgOps = Math.max(1, Math.round(1.386 * n * lgN - 2.846 * n));
  const quickWorstOps = Math.round((n * (n - 1)) / 2);
  const heapBuildOps = Math.round(2 * (n - Math.log2(n + 1)));
  const heapTotalOps = Math.round(heapBuildOps + 2 * n * lgN);

  const displayedOps = mode === "nlogn" ? quickAvgOps : quickWorstOps;

  return (
    <section
      id="complexity"
      className="relative scroll-mt-20 overflow-hidden border-t border-white/10 bg-transparent pt-28 pb-24 sm:pt-32 sm:pb-32"
    >
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-6 text-center">
          <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-indigo-400">
            Time Complexity &amp; Stage Profiler
          </span>
        </div>

        {/* Exact symmetrical flanking layout inspired by Time complexity 1.jpg */}
        <div className="relative grid grid-cols-1 items-center gap-4 md:grid-cols-12">
          <div className="text-center md:col-span-4 md:text-right">
            <h2 className="font-display text-3xl font-light tracking-tight text-white sm:text-5xl">
              Measure Every
            </h2>
            <p className="mt-2 font-mono text-xs text-slate-500">
              {mode === "nlogn"
                ? "Best / Average Case · O(n log n)"
                : "Worst-Case Scenario · O(n²)"}
            </p>
          </div>

          <div
            data-preserve-dark="true"
            className="relative mx-auto h-[380px] w-full max-w-[340px] overflow-hidden rounded-3xl border border-white/10 bg-[#03050a] shadow-[0_18px_48px_rgba(0,0,0,0.45)] sm:h-[440px] md:col-span-4"
          >
            <ComplexityHourglass3D mode={mode} />
          </div>

          <div className="text-center md:col-span-4 md:text-left">
            <h2 className="font-display text-3xl font-light tracking-tight text-white sm:text-5xl">
              Stage &amp; Step
            </h2>
            <p className="mt-2 font-mono text-xs text-slate-500">
              {mode === "nlogn"
                ? "Balanced splits stay fast as data grows"
                : "Already-sorted input slows Quick Sort down"}
            </p>
          </div>
        </div>

        {/* Interactive Complexity Regime + Dataset Size Switcher */}
        <div className="mx-auto mt-8 max-w-3xl space-y-6 text-center">
          <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-400">
            Compare a <strong className="font-medium text-slate-200">Best / Average Case</strong> against a{" "}
            <strong className="font-medium text-slate-200">Worst-Case Scenario</strong>. See how quickly operations grow as your list gets larger.
          </p>

          {/* Controls row */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="glass-subtle inline-flex rounded-full p-1">
              <button
                type="button"
                onClick={() => setMode("nlogn")}
                data-keep-white={mode === "nlogn" ? "true" : undefined}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 font-mono text-xs font-medium transition-colors",
                  mode === "nlogn" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
                )}
              >
                <Gauge className="h-3.5 w-3.5" />
                Best / Average Case (Fast)
              </button>
              <button
                type="button"
                onClick={() => setMode("n2")}
                data-keep-white={mode === "n2" ? "true" : undefined}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 font-mono text-xs font-medium transition-colors",
                  mode === "n2" ? "bg-[#d95f43] text-white" : "text-slate-400 hover:text-white"
                )}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                Worst-Case Scenario (Slow)
              </button>
            </div>

            <div className="glass-subtle inline-flex items-center gap-1 rounded-full p-1 font-mono text-xs">
              <span className="px-2.5 text-slate-500">Items =</span>
              {SAMPLE_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setN(size)}
                  data-keep-white={n === size ? "true" : undefined}
                  className={cn(
                    "h-9 cursor-pointer rounded-full px-3 transition-colors",
                    n === size ? "bg-white text-slate-950 font-semibold" : "text-slate-400 hover:text-white"
                  )}
                >
                  {size.toLocaleString()}
                </button>
              ))}
            </div>
          </div>

          {/* Crisp Telemetry Readout Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="glass-panel rounded-xl p-4 text-left">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                {mode === "nlogn" ? "Quick Sort · Average Case" : "Quick Sort · Worst-Case Scenario"}
              </div>
              <div className="mt-1.5 text-2xl font-bold text-white">
                <NumberTicker value={displayedOps} /> <span className="text-xs font-normal text-slate-500">ops</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                {mode === "nlogn" ? "1.386 n lg n − 2.846 n" : "n(n − 1) / 2"}
              </div>
            </div>

            <div className="glass-panel rounded-xl p-4 text-left">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Heap Sort · Build Heap Stage
              </div>
              <div className="mt-1.5 text-2xl font-bold text-[#5ea4ff]">
                <NumberTicker value={heapBuildOps} /> <span className="text-xs font-normal text-slate-500">ops</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                Linear O(n) · 2c(n − lg(n+1))
              </div>
            </div>

            <div className="glass-panel rounded-xl p-4 text-left">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Heap Sort · Worst-Case Limit
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-200">
                <NumberTicker value={heapTotalOps} /> <span className="text-xs font-normal text-slate-500">ops</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-400">
                Always O(n log n) even if sorted
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
