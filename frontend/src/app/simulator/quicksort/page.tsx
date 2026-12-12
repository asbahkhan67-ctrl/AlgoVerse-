import { Suspense } from "react";
import { QuickSortStudio } from "@/components/simulator/QuickSortStudio";

export default function QuickSortSimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="theme-backdrop flex min-h-screen items-center justify-center font-mono text-xs text-[#5ea4ff]">
          Loading Quick Sort 3D Studio...
        </div>
      }
    >
      <QuickSortStudio />
    </Suspense>
  );
}
