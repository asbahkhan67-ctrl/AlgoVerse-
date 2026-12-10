"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Cpu, Layers } from "lucide-react";

const OrthogonalLattice3D = dynamic(
  () => import("@/components/scene3d/OrthogonalLattice3D").then((m) => m.OrthogonalLattice3D),
  { ssr: false }
);

interface SimulatorRouteShellProps {
  badge: string;
  title: string;
  description: string;
  phaseLabel: string;
  highlights: string[];
  accentHex: string;
}

/**
 * Clean interactive workspace shell for Phase 1B/1C/1D simulator routes,
 * featuring the crisp orthogonal 3D lattice inspired by Live Hero_2.mp4.
 */
export function SimulatorRouteShell({
  badge,
  title,
  description,
  phaseLabel,
  highlights,
  accentHex,
}: SimulatorRouteShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#07090d] pt-28 pb-20">
      <div className="pointer-events-none absolute inset-0 opacity-45">
        <OrthogonalLattice3D className="h-full w-full" />
      </div>

      <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
        <Link
          href="/"
          className="mb-6 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#0d1016] px-3.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>

        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0d1016]/95 p-7 sm:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-md border border-white/12 bg-[#141821] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-slate-200">
              <Cpu className="h-3.5 w-3.5" style={{ color: accentHex }} />
              {badge}
            </span>
            <span className="rounded-md border border-white/10 bg-[#141821] px-3 py-1 font-mono text-[11px] text-slate-400">
              {phaseLabel}
            </span>
          </div>

          <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            {title}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
            {description}
          </p>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {highlights.map((item) => (
              <div
                key={item}
                className="flex items-start gap-2.5 rounded-xl border border-white/8 bg-[#12161e] p-4"
              >
                <Layers className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accentHex }} />
                <span className="text-xs leading-relaxed text-slate-300">{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/8 pt-5 font-mono text-xs text-slate-500">
            <span>This simulator will be built next using our clean matte Tree &amp; Tile design.</span>
            <Link href="/simulator/quicksort" className="text-slate-200 hover:text-white hover:underline">
              Open Quick Sort Studio →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
