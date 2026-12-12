"use client";

import Link from "next/link";
import { ArrowDownWideNarrow, ArrowUpRight, GitFork, Layers, Shuffle, Split, Swords } from "lucide-react";
import { FiberTreeBanner } from "@/components/landing/FiberTreeBanner";

const SIMULATORS = [
  {
    id: "quicksort",
    href: "/simulator/quicksort",
    tag: "QUICK SORT & PARTITIONING",
    title: "Quick Sort Studio",
    subtitle:
      "Watch a list split around a pivot using clean array tiles and a live split tree. Test Best Case, Average Case, and Worst-Case Scenarios in one click.",
    complexity: "Best / Avg: O(n log n) · Worst Case: O(n²)",
    status: "Ready",
    icon: Layers,
    highlights: ["Tree + Array Tiles", "Best vs Worst-Case Demos", "Upload CSV / JSON"],
  },
  {
    id: "heapsort",
    href: "/simulator/heapsort",
    tag: "BINARY HEAP SORT",
    title: "Binary Heap Sort Studio",
    subtitle:
      "See a complete binary tree stay locked in sync with its 1-indexed array row as Phase 1 builds the heap and Phase 2 extracts sorted values.",
    complexity: "Build: O(n) · Worst-Case Guarantee: O(n log n)",
    status: "Ready",
    icon: GitFork,
    highlights: ["Synchronized Tree & Array", "Bar Linkage Arrows", "Never Hits O(n²)"],
  },
  {
    id: "mergesort",
    href: "/simulator/mergesort",
    tag: "DIVIDE & MERGE SORT",
    title: "Merge Sort Studio",
    subtitle:
      "Follow symmetric halving down to single elements and watch sorted runs weave back together smoothly in guaranteed O(n log n).",
    complexity: "Best / Avg / Worst: O(n log n) · Stable",
    status: "Ready",
    icon: Split,
    highlights: ["Divide & Merge Tree", "Stable Equal Keys", "Upload CSV / JSON"],
  },
  {
    id: "insertionsort",
    href: "/simulator/insertionsort",
    tag: "PREFIX INSERTION SORT",
    title: "Insertion Sort Studio",
    subtitle:
      "See each incoming key lift and shift left into the growing sorted prefix—blazingly fast O(n) on nearly sorted lists, O(n²) on reversed data.",
    complexity: "Best: O(n) · Avg / Worst: O(n²)",
    status: "Ready",
    icon: ArrowDownWideNarrow,
    highlights: ["Sorted Prefix Divider", "O(n) Nearly Sorted Demo", "In-Place O(1) Space"],
  },
  {
    id: "shuffle",
    href: "/simulator/quicksort?mode=shuffle",
    tag: "SHUFFLING & FILE INPUT",
    title: "Shuffle & Rescue Lab",
    subtitle:
      "Already-sorted lists trigger Quick Sort's Worst-Case Scenario. Watch Fisher-Yates shuffling scramble the data fairly in O(n) to restore fast sorting.",
    complexity: "Fair Shuffle: O(n)",
    status: "Ready",
    icon: Shuffle,
    highlights: ["Breaks Sorted Traps", "Step-by-Step Swaps", "Feeds Straight Into Sort"],
  },
  {
    id: "arena",
    href: "/arena",
    tag: "MULTI-WAY COMPARISON",
    title: "Algorithm Race Arena",
    subtitle:
      "Race 2 to 4 sorting algorithms simultaneously on the exact same dataset with per-lane Tree or Bar views, live scoreboards, and 100k benchmarks.",
    complexity: "Up to 4 Lanes · Tree & Bar Diff",
    status: "Ready",
    icon: Swords,
    highlights: ["2–4 Simultaneous Sorts", "Per-Lane Tree Views", "1k–100k Benchmark"],
  },
];

/**
 * Calm, matte simulator hub paired with the optical fiber tree banner (design2.jpg).
 * Zero shiny WebGL glare, zero neon glow borders, crisp 1px architectural cards.
 */
export function SimulatorBentoSection() {
  return (
    <section
      id="simulators"
      className="relative scroll-mt-20 border-t border-white/8 bg-transparent pt-24 pb-24 sm:pt-28 sm:pb-28"
    >
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-slate-500">
              Interactive Simulators
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Choose an Algorithm to Explore
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-400">
            Every workspace uses the same clean Tree + Array Tile layout, plain-English explanations, and real stage-by-stage timing.
          </p>
        </div>

        {/* Crisp optical fiber tree visual branching into the lab modules (design2.jpg) */}
        <FiberTreeBanner />

        {/* Quiet, matte flat-bordered simulator cards (no shine, no glare, no neon) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SIMULATORS.map((sim) => {
            const Icon = sim.icon;
            return (
              <Link
                key={sim.id}
                href={sim.href}
                className="glass-panel group flex flex-col justify-between rounded-xl p-6 transition-all duration-200 hover:border-[#5ea4ff]/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                      <Icon className="h-3.5 w-3.5 text-slate-300" />
                      {sim.tag}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-white/10 bg-[#141821] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                        {sim.status}
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-slate-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-xl font-semibold tracking-tight text-white">
                    {sim.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{sim.subtitle}</p>
                </div>

                <div className="mt-6 space-y-3 border-t border-white/8 pt-4">
                  <div className="flex flex-wrap gap-1.5">
                    {sim.highlights.map((item) => (
                      <span
                        key={item}
                        className="rounded border border-white/8 bg-[#131720] px-2 py-0.5 font-mono text-[11px] text-slate-300"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                  <div className="font-mono text-xs text-slate-400">{sim.complexity}</div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
