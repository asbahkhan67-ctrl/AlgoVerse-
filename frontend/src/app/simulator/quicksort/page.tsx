import { Suspense } from "react";
import { QuickSortStudio } from "@/components/simulator/QuickSortStudio";

export default function QuickSortSimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#030508] font-mono text-xs text-cyan-400">
          Loading Quick Sort 3D Studio...
        </div>
      }
    >
      <QuickSortStudio />
    </Suspense>
  );
}
