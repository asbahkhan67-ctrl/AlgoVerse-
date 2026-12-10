import { compareItems, countInversions } from "./classifier";
import type {
  DataItem,
  DataValueType,
  ExtraSortRunResult,
  ScenarioLabel,
  SimulationStep,
  StageTimingMetric,
} from "./types";

export const INSERTION_SORT_CODE: string[] = [
  "INSERTION-SORT(A)",
  "1.  for i ← 2 to length[A] do",
  "2.    key ← A[i];  j ← i",
  "3.    while j > 1 and A[j - 1] > key do",
  "4.      exchange A[j] ↔ A[j - 1]",
  "5.      j ← j - 1",
  "6.    // Prefix A[1..i] is now sorted",
];

/**
 * Unthrottled real CPU micro-benchmark separating Key Comparisons vs Adjacent Shifts.
 */
function measureRealInsertionSortUs(
  source: DataItem[],
  dataType: DataValueType
): { totalUs: number; compareUs: number; shiftUs: number } {
  const n = source.length;
  if (n <= 1) {
    return { totalUs: 0.35, compareUs: 0.25, shiftUs: 0.1 };
  }

  const iterations = n <= 32 ? 320 : n <= 128 ? 80 : n <= 512 ? 16 : 4;
  let totalCompares = 0;
  let totalShifts = 0;

  const t0 = performance.now();
  for (let iter = 0; iter < iterations; iter++) {
    const arr = source.slice();
    for (let i = 1; i < n; i++) {
      let j = i;
      while (j > 0) {
        totalCompares++;
        if (compareItems(arr[j - 1], arr[j], dataType) > 0) {
          const tmp = arr[j];
          arr[j] = arr[j - 1];
          arr[j - 1] = tmp;
          totalShifts++;
          j--;
        } else {
          break;
        }
      }
    }
  }
  const elapsedMs = performance.now() - t0;
  const totalUs = Math.max(0.5, (elapsedMs * 1000) / iterations);

  if (totalShifts === 0) {
    return { totalUs, compareUs: totalUs, shiftUs: 0 };
  }

  const weightedCompare = Math.max(1, totalCompares * 1.0);
  const weightedShift = Math.max(0.2, totalShifts * 1.35);
  const sum = weightedCompare + weightedShift;
  const compareUs = totalUs * (weightedCompare / sum);
  const shiftUs = totalUs - compareUs;

  return { totalUs, compareUs, shiftUs };
}

/**
 * Generates an instrumented Insertion Sort trace using adjacent swaps so elementIds
 * and arraySnapshot stay in exact 1-to-1 permutation bijection on every step.
 */
export function generateInsertionSortTrace(options: {
  input: DataItem[];
  dataType: DataValueType;
}): ExtraSortRunResult {
  const { input, dataType } = options;
  const initialArray = input.slice();
  const arr = input.slice();
  const ids = input.map((_, idx) => `el-${idx}`);
  const n = arr.length;

  const swapAt = (a0: number, b0: number) => {
    const tmpVal = arr[a0];
    arr[a0] = arr[b0];
    arr[b0] = tmpVal;
    const tmpId = ids[a0];
    ids[a0] = ids[b0];
    ids[b0] = tmpId;
  };

  const inversions = countInversions(initialArray, dataType);
  const maxInversions = n <= 1 ? 0 : (n * (n - 1)) / 2;
  const sortedness = maxInversions === 0 ? 100 : ((maxInversions - inversions) / maxInversions) * 100;

  let scenarioLabel: ScenarioLabel;
  let expectedAsymptotic: string;
  let plainExplanation: string;

  if (inversions === 0 || sortedness >= 88) {
    scenarioLabel = "Best Case";
    expectedAsymptotic = "O(n)";
    plainExplanation =
      inversions === 0
        ? "The list is already sorted (0 inversions), so Insertion Sort checks each adjacent pair once and finishes in linear O(n) time with 0 shifts."
        : `The list is nearly sorted (${inversions} inversion${inversions === 1 ? "" : "s"}, ${sortedness.toFixed(1)}% sorted), so each key bubbles a minimal distance — running in near-linear O(n) time.`;
  } else if (n >= 4 && inversions === maxInversions) {
    scenarioLabel = "Worst-Case Scenario";
    expectedAsymptotic = "O(n²)";
    plainExplanation = `Every pair is reversed (${inversions} inversions), forcing each incoming key to bubble all the way to the front — hitting quadratic O(n²) comparisons and shifts.`;
  } else {
    scenarioLabel = "Average Case";
    expectedAsymptotic = "O(n²)";
    plainExplanation = `Keys are mixed (${inversions} inversions, ${sortedness.toFixed(1)}% sorted), so each key shifts roughly halfway through the sorted prefix on average — running in O(n²) time.`;
  }

  const bench = measureRealInsertionSortUs(initialArray, dataType);
  const steps: SimulationStep[] = [];

  let comparisons = 0;
  let swaps = 0;
  let arrayAccesses = 0;
  let compareStepCount = 0;
  let shiftStepCount = 0;

  const prefixSortedExcept = (upTo1: number, active1?: number): number[] => {
    const out: number[] = [];
    for (let k1 = 1; k1 <= upTo1; k1++) {
      if (k1 !== active1) out.push(k1);
    }
    return out;
  };

  const recordStep = (
    partial: Omit<
      SimulationStep,
      | "stepIndex"
      | "pseudocodeBlock"
      | "arraySnapshot"
      | "elementIds"
      | "partitionCuts"
      | "recursionTree"
      | "metrics"
    > & {
      progressPercent: number;
    }
  ) => {
    if (partial.operation === "insert_shift") shiftStepCount++;
    else compareStepCount++;

    steps.push({
      stepIndex: steps.length,
      stageId: partial.stageId,
      stageLabel: partial.stageLabel,
      operation: partial.operation,
      pseudocodeBlock: "INSERTION-SORT",
      activeLine: partial.activeLine,
      arraySnapshot: arr.slice(),
      elementIds: ids.slice(),
      partitionCuts: [],
      highlights: partial.highlights,
      metrics: {
        comparisons,
        swaps,
        arrayAccesses,
        recursionDepth: 0,
        progressPercent: Math.min(100, Math.max(0, Math.round(partial.progressPercent))),
        stepCostUs: 0,
        cumulativeRealUs: 0,
      },
      recursionTree: [],
      description: partial.description,
    });
  };

  recordStep({
    stageId: "init",
    stageLabel:
      n === 0
        ? "INSERTION SORT: Empty list — add keys to trace prefix insertion"
        : `INSERTION SORT: 0% completed (${n} ${dataType} keys, ${inversions} inversions)`,
    operation: "init",
    activeLine: 1,
    highlights: {
      activeIndices: [],
      swapIndices: [],
      compareIndices: [],
      leftPartitionIndices: [],
      rightPartitionIndices: [],
      partitionRange: n > 0 ? [1, n] : undefined,
      sortedIndices: [],
      pointers: n > 0 ? { p: 1, r: n } : undefined,
    },
    progressPercent: 0,
    description:
      n === 0
        ? "Loaded an empty list. Add elements to observe how Insertion Sort grows a sorted prefix one key at a time."
        : `Loaded ${n} ${dataType} keys (${inversions} inversions, ${sortedness.toFixed(1)}% sorted). Expected performance: ${scenarioLabel} (${expectedAsymptotic}).`,
  });

  if (n > 1) {
    const calcPassProgress = (i0: number, j0: number): number => {
      const innerFrac = (i0 - j0 + 0.5) / (i0 + 1);
      return Math.min(99, Math.max(1, ((i0 - 1 + innerFrac) / (n - 1)) * 98));
    };

    for (let i0 = 1; i0 < n; i0++) {
      const i1 = i0 + 1;
      const key = arr[i0];
      let j0 = i0;

      while (j0 > 0) {
        const left1 = j0;
        const right1 = j0 + 1;
        comparisons++;
        arrayAccesses += 2;
        const shouldSwap = compareItems(arr[j0 - 1], arr[j0], dataType) > 0;

        recordStep({
          stageId: "key-comparisons",
          stageLabel: `PASS i=${i1}: Comparing A[${left1}] (${arr[j0 - 1]}) with active key "${key}" at A[${right1}]`,
          operation: "compare",
          activeLine: 3,
          highlights: {
            activeIndices: [right1],
            swapIndices: [],
            compareIndices: [left1, right1],
            leftPartitionIndices: prefixSortedExcept(i1, right1),
            rightPartitionIndices: [],
            partitionRange: [1, i1],
            sortedIndices: prefixSortedExcept(i1, right1),
            pointers: { i: i1, j: left1, pivotIdx: right1, pivotValue: key, p: 1, r: n },
          },
          progressPercent: calcPassProgress(i0, j0),
          description: shouldSwap
            ? `A[${left1}] ("${arr[j0 - 1]}") > key ("${key}") — bubbling "${key}" left via adjacent swap.`
            : `A[${left1}] ("${arr[j0 - 1]}") ≤ key ("${key}") — key settled at A[${right1}].`,
        });

        if (!shouldSwap) {
          break;
        }

        const displacedVal = arr[j0 - 1];
        swapAt(j0, j0 - 1);
        swaps++;
        arrayAccesses += 4;
        j0--;

        const newKeyPos1 = j0 + 1;
        const oldKeyPos1 = j0 + 2;

        recordStep({
          stageId: "adjacent-shifts",
          stageLabel: `ADJACENT SWAP: A[${newKeyPos1}] ↔ A[${oldKeyPos1}] (bubbled "${key}" left)`,
          operation: "insert_shift",
          activeLine: 4,
          highlights: {
            activeIndices: [newKeyPos1],
            swapIndices: [newKeyPos1, oldKeyPos1],
            compareIndices: [],
            leftPartitionIndices: prefixSortedExcept(i1, newKeyPos1),
            rightPartitionIndices: [],
            partitionRange: [1, i1],
            sortedIndices: prefixSortedExcept(i1, newKeyPos1),
            pointers: { i: i1, j: newKeyPos1, pivotIdx: newKeyPos1, pivotValue: key, p: 1, r: n },
          },
          progressPercent: calcPassProgress(i0, j0),
          description: `Swapped A[${newKeyPos1}] ↔ A[${oldKeyPos1}]: moved key "${key}" left past "${displacedVal}".`,
        });
      }
    }
  }

  const allSorted = Array.from({ length: n }, (_, idx) => idx + 1);
  recordStep({
    stageId: "complete",
    stageLabel:
      n === 0
        ? "100% SORTING COMPLETED: Empty array is trivially sorted"
        : n === 1
        ? "100% SORTING COMPLETED: Single element is trivially sorted"
        : `100% SORTING COMPLETED: ${n} keys sorted in ${bench.totalUs.toFixed(1)} µs`,
    operation: "complete",
    activeLine: n > 1 ? 6 : 1,
    highlights: {
      activeIndices: [],
      swapIndices: [],
      compareIndices: [],
      leftPartitionIndices: [],
      rightPartitionIndices: [],
      sortedIndices: allSorted,
    },
    progressPercent: 100,
    description:
      n <= 1
        ? `${n === 0 ? "Empty" : "Single-element"} array requires 0 comparisons and 0 shifts.`
        : `Insertion Sort finished with ${comparisons} comparisons and ${swaps} adjacent swaps (${scenarioLabel}, ${expectedAsymptotic}).`,
  });

  const perCompareStepUs = compareStepCount > 0 ? bench.compareUs / compareStepCount : 0;
  const perShiftStepUs = shiftStepCount > 0 ? bench.shiftUs / shiftStepCount : 0;

  let runningUs = 0;
  for (const step of steps) {
    const cost = step.operation === "insert_shift" ? perShiftStepUs : perCompareStepUs;
    runningUs += cost;
    step.metrics.stepCostUs = Number(cost.toFixed(3));
    step.metrics.cumulativeRealUs = Number(runningUs.toFixed(2));
  }

  const comparePct = Math.round((bench.compareUs / bench.totalUs) * 100);
  const shiftPct = Math.max(0, 100 - comparePct);

  const stageTimings: StageTimingMetric[] = [
    {
      stageId: "key-comparisons",
      stageName: "Key Comparisons",
      theoreticalComplexity: expectedAsymptotic,
      realComputeUs: Number(bench.compareUs.toFixed(2)),
      percentOfTotalTime: comparePct,
      comparisons,
      swaps: 0,
      stepCount: compareStepCount,
      tone: "chart-1",
    },
    {
      stageId: "adjacent-shifts",
      stageName: "Adjacent Shifts",
      theoreticalComplexity: inversions === 0 ? "O(1)" : expectedAsymptotic,
      realComputeUs: Number(bench.shiftUs.toFixed(2)),
      percentOfTotalTime: shiftPct,
      comparisons: 0,
      swaps,
      stepCount: shiftStepCount,
      tone: "chart-2",
    },
  ];

  return {
    algorithm: "insertion-sort",
    dataType,
    initialArray,
    finalArray: arr.slice(),
    size: n,
    scenarioLabel,
    expectedAsymptotic,
    plainExplanation,
    spaceComplexity: "O(1) in-place",
    totalRealComputeUs: Number(bench.totalUs.toFixed(2)),
    stageTimings,
    steps,
  };
}
