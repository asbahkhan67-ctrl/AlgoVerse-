"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";
import type { UnpackStage } from "@/components/scene3d/CubeUnpack3D";
import { cn } from "@/lib/utils";

const CubeUnpack3D = dynamic(
  () => import("@/components/scene3d/CubeUnpack3D").then((m) => m.CubeUnpack3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center font-mono text-xs text-slate-500">
        Loading 3D Unpack View...
      </div>
    ),
  }
);

const STAGES: Array<{
  id: UnpackStage;
  num: string;
  title: string;
  plainTag: string;
  detail: string;
}> = [
  {
    id: 0,
    num: "01",
    title: "Load or Type Your Data",
    plainTag: "Numbers, names, or a CSV file",
    detail:
      "Start with a one-click Best Case, Average Case, or Worst-Case example — or type your own list and upload a file.",
  },
  {
    id: 1,
    num: "02",
    title: "Split Into Smaller Groups",
    plainTag: "Partitioning or building a heap",
    detail:
      "Watch how Quick Sort unpacks the data into Left and Right partitions around a pivot, or how Heap Sort organizes values into a binary tree.",
  },
  {
    id: 2,
    num: "03",
    title: "Follow Every Step Clearly",
    plainTag: "Pointers, swaps, and plain English",
    detail:
      "Step forward, pause, or rewind at your own pace. Every move highlights the exact line of pseudocode and explains why it happened.",
  },
  {
    id: 3,
    num: "04",
    title: "Measure Real & Worst-Case Time",
    plainTag: "See how long each stage took",
    detail:
      "Inspect exact real compute time per stage alongside Best Case, Average Case, and Worst-Case growth curves.",
  },
];

/**
 * Pure pitch-black "How It Works" showcase featuring the matte CubeUnpack3D sculpture
 * inspired directly by First page Tree unpack example.mp4.
 */
export function HowItWorksPipelineSection() {
  const [stage, setStage] = useState<UnpackStage>(0);
  const [autoPlay, setAutoPlay] = useState(true);

  useEffect(() => {
    if (!autoPlay) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      setStage((prev) => ((prev + 1) % 4) as UnpackStage);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [autoPlay]);

  return (
    <section
      id="how-it-works"
      className="relative scroll-mt-20 border-t border-white/8 bg-transparent pt-24 pb-24 sm:pt-28 sm:pb-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500">
              How It Works
            </p>
            <h2 className="font-display text-3xl font-light tracking-tight text-white sm:text-5xl">
              Unpack Every Step
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/12 bg-[#0a0c10] px-4 font-mono text-xs text-slate-300 transition-colors hover:border-white/30 hover:text-white"
          >
            {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {autoPlay ? "Auto-Playing" : "Paused"}
          </button>
        </div>

        <div className="grid grid-cols-1 items-center gap-10 md:grid-cols-12">
          {/* Left: Clean 4-step list with calm highlight */}
          <div className="space-y-2 md:col-span-5">
            {STAGES.map((item) => {
              const active = item.id === stage;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setStage(item.id);
                  }}
                  className={cn(
                    "w-full cursor-pointer rounded-xl border p-4 text-left transition-colors",
                    active
                      ? "glass-panel border-white/20"
                      : "border-transparent bg-transparent hover:border-white/10 hover:bg-[#080a0f]"
                  )}
                >
                  <div className="flex items-baseline gap-3">
                    <span className={cn("font-mono text-xs", active ? "text-white" : "text-slate-600")}>
                      {item.num}
                    </span>
                    <div>
                      <h3 className={cn("font-display text-base font-medium", active ? "text-white" : "text-slate-400")}>
                        {item.title}
                      </h3>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">{item.plainTag}</p>
                      {active && (
                        <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{item.detail}</p>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Sleek Dark Carbon Showcase Vitrine for 3D Cube Unpack Sculpture */}
          <div
            data-preserve-dark="true"
            className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-white/10 bg-[#03050a] shadow-[0_18px_48px_rgba(0,0,0,0.45)] sm:h-[450px] md:col-span-7"
          >
            <CubeUnpack3D stage={stage} />
          </div>
        </div>
      </div>
    </section>
  );
}
