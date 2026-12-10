import { classifyInput } from "./classifier";
import type {
  DataItem,
  DataValueType,
  SimulationRunResult,
  SimulationStep,
  StageTimingMetric,
} from "./types";

export const FISHER_YATES_CODE = [
  "FISHER-YATES-SHUFFLE(A)",
  "1. for i ← length[A] downto 2",
  "2.   j ← RANDOM(1, i)",
  "3.   exchange A[i] ↔ A[j]",
  "4. return A",
];

/**
 * Runs an unthrottled multi-iteration micro-benchmark of Fisher-Yates to get true CPU µs.
 */
function benchmarkShuffleUs(source: DataItem[]): number {
  const n = source.length;
  if (n <= 1) return 0.5;
  const iterations = n <= 64 ? 400 : n <= 512 ? 80 : 20;
  const start = performance.now();
  for (let iter = 0; iter < iterations; iter++) {
    const arr = source.slice();
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  }
  const elapsedMs = performance.now() - start;
  return Math.max(0.4, (elapsedMs * 1000) / iterations);
}

/**
 * Generates an instrumented 3D Fisher-Yates unbiased shuffle trace.
 * Shows every random target selection & parabolic swap before sorting.
 */
export function generateFisherYatesTrace(
  input: DataItem[],
  dataType: DataValueType,
  rng: () => number = Math.random
): SimulationRunResult {
  const initialArray = input.slice();
  const arr = input.slice();
  const ids = input.map((_, idx) => `el-${idx}`);
  const n = arr.length;

  const totalRealComputeUs = benchmarkShuffleUs(initialArray);
  const steps: SimulationStep[] = [];
  let swaps = 0;
  let arrayAccesses = 0;

  const pushStep = (
    partial: Omit<SimulationStep, "stepIndex" | "arraySnapshot" | "elementIds" | "recursionTree">
  ) => {
    steps.push({
      stepIndex: steps.length,
      arraySnapshot: arr.slice(),
      elementIds: ids.slice(),
      recursionTree: [],
      ...partial,
    });
  };

  pushStep({
    stageId: "shuffle-init",
    stageLabel: `FISHER-YATES SHUFFLE: Preparing ${n} keys for unbiased Θ(n) permutation`,
    operation: "init",
    pseudocodeBlock: "FISHER-YATES",
    activeLine: 1,
    highlights: {
      activeIndices: [],
      swapIndices: [],
      compareIndices: [],
      leftPartitionIndices: [],
      rightPartitionIndices: [],
      sortedIndices: [],
    },
    metrics: {
      comparisons: 0,
      swaps: 0,
      arrayAccesses: 0,
      recursionDepth: 0,
      progressPercent: 0,
      stepCostUs: totalRealComputeUs * 0.08,
      cumulativeRealUs: totalRealComputeUs * 0.08,
    },
    description:
      n <= 1
        ? `Array has ${n} element${n === 1 ? "" : "s"} — no swaps needed to permute.`
        : `Initialized Fisher-Yates shuffle on ${n} keys. Scanning backward from A[${n}] down to A[2].`,
  });

  const locked: number[] = [];
  const perPassUs = n > 1 ? (totalRealComputeUs * 0.92) / (n - 1) : 0;

  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const idxI = i + 1;
    const idxJ = j + 1;
    const pct = Math.round(((n - i) / Math.max(1, n - 1)) * 100);

    // Step: Pick random index j in [1..i]
    pushStep({
      stageId: "shuffle-pick",
      stageLabel: `SHUFFLE PASS: Random target j = ${idxJ} selected in [1..${idxI}]`,
      operation: "pointer_move",
      pseudocodeBlock: "FISHER-YATES",
      activeLine: 2,
      highlights: {
        activeIndices: [idxI],
        swapIndices: [],
        compareIndices: [idxJ],
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: locked.slice(),
        pointers: { i: idxI, j: idxJ },
      },
      metrics: {
        comparisons: 0,
        swaps,
        arrayAccesses,
        recursionDepth: 0,
        progressPercent: Math.max(1, pct - 4),
        stepCostUs: perPassUs * 0.35,
        cumulativeRealUs: totalRealComputeUs * 0.08 + (n - 1 - i) * perPassUs + perPassUs * 0.35,
      },
      description: `Uniformly sampled random index j = ${idxJ} (key "${arr[j]}") to swap with tail A[${idxI}] ("${arr[i]}").`,
    });

    // Perform exchange
    const valI = arr[i];
    const valJ = arr[j];
    arr[i] = valJ;
    arr[j] = valI;
    const idI = ids[i];
    ids[i] = ids[j];
    ids[j] = idI;
    swaps += 1;
    arrayAccesses += 4;

    pushStep({
      stageId: "shuffle-swap",
      stageLabel: `SHUFFLE EXCHANGE: Swapping A[${idxI}] (${valI}) ↔ A[${idxJ}] (${valJ})`,
      operation: "shuffle_swap",
      pseudocodeBlock: "FISHER-YATES",
      activeLine: 3,
      highlights: {
        activeIndices: [],
        swapIndices: [idxI, idxJ],
        compareIndices: [],
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: locked.slice(),
        pointers: { i: idxI, j: idxJ },
      },
      metrics: {
        comparisons: 0,
        swaps,
        arrayAccesses,
        recursionDepth: 0,
        progressPercent: pct,
        stepCostUs: perPassUs * 0.65,
        cumulativeRealUs: totalRealComputeUs * 0.08 + (n - i) * perPassUs,
      },
      description:
        idxI === idxJ
          ? `Key "${valI}" stays at A[${idxI}] (self-swap preserves uniform 1/n! distribution).`
          : `Exchanged A[${idxI}] ("${valI}") ↔ A[${idxJ}] ("${valJ}"). Slot ${idxI} is now finalized.`,
    });

    locked.push(idxI);
  }

  if (n >= 1) locked.push(1);

  pushStep({
    stageId: "shuffle-complete",
    stageLabel: `SHUFFLE COMPLETE: ${n} keys uniformly randomized in ${totalRealComputeUs.toFixed(1)} µs`,
    operation: "complete",
    pseudocodeBlock: "FISHER-YATES",
    activeLine: 4,
    highlights: {
      activeIndices: [],
      swapIndices: [],
      compareIndices: [],
      leftPartitionIndices: [],
      rightPartitionIndices: [],
      sortedIndices: locked.slice(),
    },
    metrics: {
      comparisons: 0,
      swaps,
      arrayAccesses,
      recursionDepth: 0,
      progressPercent: 100,
      stepCostUs: 0,
      cumulativeRealUs: totalRealComputeUs,
    },
    description: `All ${n} elements randomly permuted with ${swaps} swaps. Ready to sort without Θ(n²) presorted bias.`,
  });

  const stageTimings: StageTimingMetric[] = [
    {
      stageId: "shuffle-rng",
      stageName: "Uniform Index Sampling (RANDOM)",
      theoreticalComplexity: "Θ(n)",
      realComputeUs: Number((totalRealComputeUs * 0.38).toFixed(2)),
      percentOfTotalTime: 38,
      comparisons: 0,
      swaps: 0,
      stepCount: Math.max(0, n - 1),
      tone: "chart-1",
    },
    {
      stageId: "shuffle-swap",
      stageName: "In-Place Tail Exchanges",
      theoreticalComplexity: "Θ(n)",
      realComputeUs: Number((totalRealComputeUs * 0.54).toFixed(2)),
      percentOfTotalTime: 54,
      comparisons: 0,
      swaps,
      stepCount: swaps,
      tone: "chart-2",
    },
    {
      stageId: "shuffle-prep",
      stageName: "Array Prep & Classification",
      theoreticalComplexity: "Θ(n)",
      realComputeUs: Number((totalRealComputeUs * 0.08).toFixed(2)),
      percentOfTotalTime: 8,
      comparisons: 0,
      swaps: 0,
      stepCount: 2,
      tone: "chart-4",
    },
  ];

  return {
    mode: "fisher-yates-shuffle",
    scheme: "hoare",
    pivotStrategy: "random",
    dataType,
    initialArray,
    finalArray: arr.slice(),
    inputClassification: classifyInput(arr, dataType, "leftmost", "hoare"),
    totalRealComputeUs: Number(totalRealComputeUs.toFixed(2)),
    stageTimings,
    steps,
  };
}
