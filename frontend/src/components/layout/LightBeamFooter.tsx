import Link from "next/link";
import { BrandCubeLogo } from "@/components/ui/BrandCubeLogo";

/**
 * Midnight architectural footer with crisp diagonal optical light shaft & giant wordmark
 * inspired by 21st.dev Light Beam Footer (id: 35251).
 */
export function LightBeamFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-transparent pt-16 pb-14">
      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 border-b border-white/10 pb-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-2.5">
              <BrandCubeLogo className="h-7 w-7" />
              <span className="font-display text-lg font-semibold tracking-tight text-white">
                AlgoVerse
              </span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">
              Interactive Algorithm Visualizer &amp; Complexity Lab for Quick Sort, Binary Heap Sort, Merge Sort, and Insertion Sort.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="font-mono text-xs uppercase tracking-widest text-slate-500">Simulators</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li>
                <Link href="/simulator/quicksort" className="transition-colors hover:text-white">
                  Quick Sort &amp; Partitioning
                </Link>
              </li>
              <li>
                <Link href="/simulator/heapsort" className="transition-colors hover:text-white">
                  Binary Heap Sort
                </Link>
              </li>
              <li>
                <Link href="/arena" className="transition-colors hover:text-white">
                  Algorithm Race Arena
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="font-mono text-xs uppercase tracking-widest text-slate-500">Sections</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-400">
              <li>
                <a href="#how-it-works" className="transition-colors hover:text-white">
                  How Sorting Unpacks Data
                </a>
              </li>
              <li>
                <a href="#complexity" className="transition-colors hover:text-white">
                  Best vs Worst-Case Time
                </a>
              </li>
              <li>
                <Link href="/auth/signup" className="transition-colors hover:text-white">
                  Create Account
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Crisp quiet architectural wordmark */}
        <div className="relative mt-8 overflow-hidden select-none">
          <p
            aria-hidden="true"
            className="footer-wordmark bg-gradient-to-b from-white/18 via-white/8 to-transparent bg-clip-text text-center font-display text-[13vw] font-bold leading-none tracking-[-0.05em] text-transparent sm:text-[104px] lg:text-[140px]"
          >
            ALGOVERSE
          </p>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-500">
          <span>© 2026 AlgoVerse · Analysis of Algorithms Lab</span>
          <span>Quick Sort · Heap Sort · Time Complexity</span>
        </div>
      </div>
    </footer>
  );
}
