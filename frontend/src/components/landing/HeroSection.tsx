"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, GitFork, Layers, Play } from "lucide-react";
import { HeroFiberCanopy3D } from "@/components/scene3d/HeroFiberCanopy3D";

export function HeroSection() {
  return (
    <section
      id="hero"
      data-preserve-dark="true"
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#020408] pt-24 pb-24"
    >
      {/* Razor-sharp fiber-optic canopy backdrop (Live hero_1.mp4 inspired) */}
      <div className="absolute inset-0">
        <HeroFiberCanopy3D />
      </div>

      {/* Clean subtle top-to-bottom contrast scrim strictly behind typography so text stays ultra-crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_62%_48%_at_50%_42%,rgba(2,4,8,0.72)_0%,rgba(2,4,8,0.18)_65%,transparent_100%)]"
      />

      {/* Main Hero Copy — clean, restrained studio typography over the fiber canopy */}
      <div className="relative z-10 mx-auto flex max-w-4xl flex-1 flex-col items-center justify-center px-4 text-center sm:px-6">
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mb-5 font-mono text-[11px] uppercase tracking-[0.22em] text-slate-400"
        >
          Visual Algorithm &amp; Time Complexity Lab
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.06, ease: "easeOut" }}
          className="font-display text-4xl font-semibold leading-[1.06] tracking-[-0.03em] text-white sm:text-6xl lg:text-7xl"
        >
          See How Algorithms Sort,
          <br />
          <span className="text-slate-300">Shuffle &amp; Take Time</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.14, ease: "easeOut" }}
          className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg"
        >
          Type your own numbers or upload a file, watch Quick Sort and Binary Heap Sort step by step, and see the difference between Best Case, Average Case, and Worst-Case Scenarios.
        </motion.p>

        {/* Primary Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
        >
          <Link
            href="/simulator/quicksort"
            className="inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-white px-6 text-sm font-semibold text-[#07090d] transition-colors hover:bg-slate-200 active:scale-[0.98]"
          >
            <Layers className="h-4 w-4" />
            Open Quick Sort
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/simulator/heapsort"
            className="inline-flex h-12 cursor-pointer items-center gap-2.5 rounded-full border border-white/15 bg-[#090d14]/90 px-6 text-sm font-medium text-white transition-colors hover:border-white/35 hover:bg-[#111722] active:scale-[0.98]"
          >
            <GitFork className="h-4 w-4 text-slate-300" />
            Open Heap Sort
          </Link>

          <a
            href="#how-it-works"
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-transparent px-5 text-xs font-medium uppercase tracking-wider text-slate-400 transition-colors hover:border-white/25 hover:text-white"
          >
            <Play className="h-3.5 w-3.5" />
            How It Works
          </a>
        </motion.div>
      </div>

      {/* Plain-English + Exact Math Reference Strip */}
      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-2 divide-x divide-white/8 rounded-xl border border-white/10 bg-[#070a10]/92 md:grid-cols-4">
          <div className="px-4 py-3.5 sm:px-5">
            <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
              Quick Sort · Best / Avg Case
            </div>
            <div className="mt-1 font-mono text-sm font-medium text-slate-100 tabular-nums">
              Fast · O(n log n)
            </div>
          </div>
          <div className="px-4 py-3.5 sm:px-5">
            <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
              Quick Sort · Worst-Case Scenario
            </div>
            <div className="mt-1 font-mono text-sm font-medium text-[#d95f43] tabular-nums">
              Slow · O(n²) if sorted
            </div>
          </div>
          <div className="px-4 py-3.5 sm:px-5">
            <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
              Heap Sort · Build Heap Stage
            </div>
            <div className="mt-1 font-mono text-sm font-medium text-slate-100 tabular-nums">
              Linear · O(n)
            </div>
          </div>
          <div className="px-4 py-3.5 sm:px-5">
            <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
              Heap Sort · Worst-Case Guarantee
            </div>
            <div className="mt-1 font-mono text-sm font-medium text-[#5ea4ff] tabular-nums">
              Always O(n log n)
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
