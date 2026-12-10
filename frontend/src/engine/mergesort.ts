import { compareItems } from "./classifier";
import type {
  DataItem,
  DataValueType,
  ExtraSortRunResult,
  RecursionNode,
  SimulationStep,
  StageTimingMetric,
} from "./types";

export const MERGE_SORT_CODE: string[] = [
  "MERGE-SORT(A, p, r)",
  "1.  if p < r then",
  "2.    q ← ⌊(p + r) / 2⌋         // Divide window",
  "3.    MERGE-SORT(A, p, q)       // Sort left half",
  "4.    MERGE-SORT(A, q + 1, r)   // Sort right half",
  "5.    MERGE(A, p, q, r)         // Combine halves:",
  "6.      compare L[i] ≤ R[j]",
  "7.      place smaller key into A[k]",
];

/**
 * Computes exact total merge placements across all recursive windows in O(n)
 * so progressPercent advances smoothly and monotonically from 0 to 100.
 */
function countTotalMergeWrites(lo: number, hi: number): number {
  if (lo >= hi) return 0;
  const mid = (lo + hi) >> 1;
  return countTotalMergeWrites(lo, mid) + countTotalMergeWrites(mid + 1, hi) + (hi - lo + 1);
}

/**
 * Unthrottled real CPU micro-benchmark separating Divide Splits vs Merge Comparisons & Writes.
 */
function measureRealMergeSortUs(
  source: DataItem[],
  dataType: DataValueType
): { totalUs: number; divideUs: number; mergeUs: number } {
  const n = source.length;
  if (n <= 1) {
    return { totalUs: 0.4, divideUs: 0.15, mergeUs: 0.25 };
  }

  const iterations = n <= 32 ? 320 : n <= 128 ? 80 : n <= 512 ? 24 : 8;
  let divideSplits = 0;
  let mergeOps = 0;

  const countSplits = (lo: number, hi: number): number => {
    if (lo >= hi) return 0;
    const mid = (lo + hi) >> 1;
    return 1 + countSplits(lo, mid) + countSplits(mid + 1, hi);
  };

  const tDiv0 = performance.now();
  for (let iter = 0; iter < iterations; iter++) {
    divideSplits += countSplits(0, n - 1);
  }
  const divMs = performance.now() - tDiv0;

  const aux = new Array<DataItem>(n);
  const sortRun = (arr: DataItem[], lo: number, hi: number) => {
    if (lo >= hi) return;
    const mid = (lo + hi) >> 1;
    sortRun(arr, lo, mid);
    sortRun(arr, mid + 1, hi);

    let i = lo;
    let j = mid + 1;
    let k = lo;
    while (i <= mid && j <= hi) {
      mergeOps++;
      if (compareItems(arr[i], arr[j], dataType) <= 0) {
        aux[k++] = arr[i++];
      } else {
        aux[k++] = arr[j++];
      }
    }
    while (i <= mid) {
      aux[k++] = arr[i++];
      mergeOps++;
    }
    while (j <= hi) {
      aux[k++] = arr[j++];
      mergeOps++;
    }
    for (let idx = lo; idx <= hi; idx++) {
      arr[idx] = aux[idx];
    }
  };

  const tFull0 = performance.now();
  for (let iter = 0; iter < iterations; iter++) {
    const arr = source.slice();
    sortRun(arr, 0, n - 1);
  }
  const fullMs = performance.now() - tFull0;

  const totalUs = Math.max(0.5, (fullMs * 1000) / iterations);
  let divideRatio: number;
  if (fullMs > 0 && divMs > 0 && divMs < fullMs * 0.55) {
    divideRatio = Math.max(0.05, Math.min(0.45, divMs / fullMs));
  } else {
    const weightedDiv = Math.max(0.5, divideSplits * 0.7);
    const weightedMerge = Math.max(1, mergeOps * 1.4);
    divideRatio = weightedDiv / (weightedDiv + weightedMerge);
  }

  const divideUs = totalUs * divideRatio;
  const mergeUs = totalUs - divideUs;
  return { totalUs, divideUs, mergeUs };
}

/**
 * Generates an instrumented top-down Merge Sort trace with strict 1-to-1 elementIds
 * permutation bijection on every step (moving parallel value & ID slices together).
 */
export function generateMergeSortTrace(options: {
  input: DataItem[];
  dataType: DataValueType;
}): ExtraSortRunResult {
  const { input, dataType } = options;
  const initialArray = input.slice();
  const arr = input.slice();
  const ids = input.map((_, idx) => `el-${idx}`);
  const n = arr.length;

  const bench = measureRealMergeSortUs(initialArray, dataType);
  const totalExpectedWrites = countTotalMergeWrites(0, n - 1);

  const steps: SimulationStep[] = [];
  const treeNodes: RecursionNode[] = [];
  const sortedSet = new Set<number>();
  const activeCuts = new Set<number>();

  let comparisons = 0;
  let writes = 0;
  let arrayAccesses = 0;
  let maxDepth = 0;
  let divideStepCount = 0;
  let mergeStepCount = 0;

  const cloneTree = (): RecursionNode[] =>
    treeNodes.map((node) => ({
      ...node,
      values: n <= 24 ? node.values.slice() : node.values.slice(0, 2),
    }));

  const buildRangeIndices = (start0: number, end0: number): number[] => {
    const out: number[] = [];
    for (let idx = start0; idx <= end0; idx++) out.push(idx + 1);
    return out;
  };

  const calcProgress = (): number => {
    if (n <= 1) return 0;
    if (totalExpectedWrites <= 0) return 0;
    return Math.min(99, Math.round((writes / totalExpectedWrites) * 99));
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
      recursionDepth: number;
      progressPercent: number;
      bucket: "divide" | "merge";
    }
  ) => {
    if (partial.bucket === "divide") divideStepCount++;
    else mergeStepCount++;

    steps.push({
      stepIndex: steps.length,
      stageId: partial.stageId,
      stageLabel: partial.stageLabel,
      operation: partial.operation,
      pseudocodeBlock: "MERGE-SORT",
      activeLine: partial.activeLine,
      arraySnapshot: arr.slice(),
      elementIds: ids.slice(),
      partitionCuts: partial.operation === "complete" ? [] : Array.from(activeCuts).sort((a, b) => a - b),
      highlights: partial.highlights,
      metrics: {
        comparisons,
        swaps: writes,
        arrayAccesses,
        recursionDepth: partial.recursionDepth,
        progressPercent: Math.min(100, Math.max(0, Math.round(partial.progressPercent))),
        stepCostUs: 0,
        cumulativeRealUs: 0,
      },
      recursionTree: cloneTree(),
      description: partial.description,
    });
  };

  const rootId = "node-root";
  if (n > 0) {
    treeNodes.push({
      id: rootId,
      parentId: null,
      side: "root",
      depth: 0,
      p: 1,
      r: n,
      values: arr.slice(),
      status: n === 1 ? "sorted" : "active",
    });
  }

  recordStep({
    stageId: "init",
    stageLabel:
      n === 0
        ? "MERGE SORT: Empty list — add keys to trace divide-and-conquer"
        : `MERGE SORT: 0% completed (${n} ${dataType} keys loaded)`,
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
    recursionDepth: 0,
    progressPercent: 0,
    bucket: "divide",
    description:
      n === 0
        ? "Loaded an empty list. Add elements to observe Merge Sort's guaranteed O(n log n) divide-and-merge passes."
        : `Loaded ${n} ${dataType} keys. Merge Sort always splits down the middle and merges in O(n log n) regardless of initial order.`,
  });

  function mergeWindow(lo0: number, mid0: number, hi0: number, depth: number, nodeId: string) {
    const p1 = lo0 + 1;
    const q1 = mid0 + 1;
    const r1 = hi0 + 1;
    const isFinalTopMerge = lo0 === 0 && hi0 === n - 1;

    // Parallel cursor tracking keeps [lo0..k-1] merged, [k..midEnd] left remainder, [rCursor..hi0] right remainder.
    // Rotating an element from rCursor into k shifts both arr and ids in lockstep, guaranteeing zero duplicates.
    let k0 = lo0;
    let midEnd0 = mid0;
    let rCursor0 = mid0 + 1;

    while (k0 <= midEnd0 && rCursor0 <= hi0) {
      comparisons++;
      arrayAccesses += 2;
      const cmp = compareItems(arr[k0], arr[rCursor0], dataType);
      const takeLeft = cmp <= 0;

      recordStep({
        stageId: "merge-combine",
        stageLabel: `MERGE [${p1}..${r1}]: Comparing left A[${k0 + 1}] (${arr[k0]}) vs right A[${rCursor0 + 1}] (${arr[rCursor0]})`,
        operation: "compare",
        activeLine: 6,
        highlights: {
          activeIndices: [],
          swapIndices: [],
          compareIndices: [k0 + 1, rCursor0 + 1],
          leftPartitionIndices: buildRangeIndices(k0, midEnd0),
          rightPartitionIndices: buildRangeIndices(rCursor0, hi0),
          partitionRange: [p1, r1],
          sortedIndices: Array.from(sortedSet),
          pointers: { p: p1, q: q1, r: r1, i: k0 + 1, j: rCursor0 + 1 },
        },
        recursionDepth: depth,
        progressPercent: calcProgress(),
        bucket: "merge",
        description: takeLeft
          ? `Left key "${arr[k0]}" ≤ right key "${arr[rCursor0]}" — keeping "${arr[k0]}" at A[${k0 + 1}].`
          : `Right key "${arr[rCursor0]}" < left key "${arr[k0]}" — placing "${arr[rCursor0]}" into A[${k0 + 1}].`,
      });

      const placedPos1 = k0 + 1;

      if (takeLeft) {
        writes++;
        arrayAccesses += 2;
        if (isFinalTopMerge) sortedSet.add(placedPos1);
        const placedVal = arr[k0];
        k0++;

        recordStep({
          stageId: "merge-combine",
          stageLabel: `MERGE WRITE: Placed "${placedVal}" into A[${placedPos1}]`,
          operation: "merge_write",
          activeLine: 7,
          highlights: {
            activeIndices: [placedPos1],
            swapIndices: [],
            compareIndices: [],
            leftPartitionIndices: buildRangeIndices(k0, midEnd0),
            rightPartitionIndices: buildRangeIndices(rCursor0, hi0),
            partitionRange: [p1, r1],
            sortedIndices: Array.from(sortedSet),
            pointers: { p: p1, q: q1, r: r1, i: placedPos1, j: rCursor0 + 1 },
          },
          recursionDepth: depth,
          progressPercent: calcProgress(),
          bucket: "merge",
          description: `Locked left element "${placedVal}" into sorted window position A[${placedPos1}].`,
        });
      } else {
        const pickedVal = arr[rCursor0];
        const pickedId = ids[rCursor0];
        const fromPos1 = rCursor0 + 1;

        for (let s = rCursor0; s > k0; s--) {
          arr[s] = arr[s - 1];
          ids[s] = ids[s - 1];
        }
        arr[k0] = pickedVal;
        ids[k0] = pickedId;

        writes++;
        arrayAccesses += 2 + (rCursor0 - k0) * 2;
        if (isFinalTopMerge) sortedSet.add(placedPos1);

        k0++;
        midEnd0++;
        rCursor0++;

        recordStep({
          stageId: "merge-combine",
          stageLabel: `MERGE WRITE: Moved "${pickedVal}" from A[${fromPos1}] → A[${placedPos1}]`,
          operation: "merge_write",
          activeLine: 7,
          highlights: {
            activeIndices: [placedPos1],
            swapIndices: [placedPos1],
            compareIndices: [],
            leftPartitionIndices: buildRangeIndices(k0, midEnd0),
            rightPartitionIndices: buildRangeIndices(rCursor0, hi0),
            partitionRange: [p1, r1],
            sortedIndices: Array.from(sortedSet),
            pointers: { p: p1, q: q1, r: r1, i: placedPos1, j: rCursor0 <= hi0 ? rCursor0 + 1 : hi0 + 1 },
          },
          recursionDepth: depth,
          progressPercent: calcProgress(),
          bucket: "merge",
          description: `Inserted right-half key "${pickedVal}" at A[${placedPos1}] and shifted remaining left keys right in lockstep.`,
        });
      }
    }

    // Drain whichever half still has remaining elements (already contiguous & ordered at [k0..hi0])
    while (k0 <= hi0) {
      const placedPos1 = k0 + 1;
      const fromLeft = k0 <= midEnd0;
      writes++;
      arrayAccesses += 2;
      if (isFinalTopMerge) sortedSet.add(placedPos1);
      const val = arr[k0];
      k0++;

      recordStep({
        stageId: "merge-combine",
        stageLabel: `MERGE TAIL: Placed remaining ${fromLeft ? "left" : "right"} key "${val}" at A[${placedPos1}]`,
        operation: "merge_write",
        activeLine: 7,
        highlights: {
          activeIndices: [placedPos1],
          swapIndices: [],
          compareIndices: [],
          leftPartitionIndices: fromLeft ? buildRangeIndices(k0, midEnd0) : [],
          rightPartitionIndices: !fromLeft ? buildRangeIndices(k0, hi0) : [],
          partitionRange: [p1, r1],
          sortedIndices: Array.from(sortedSet),
          pointers: { p: p1, q: q1, r: r1, i: placedPos1 },
        },
        recursionDepth: depth,
        progressPercent: calcProgress(),
        bucket: "merge",
        description: `Copied remaining ${fromLeft ? "left" : "right"}-half element "${val}" into merged slot A[${placedPos1}].`,
      });
    }

    // Reunite the two halves visually once this window merge completes
    activeCuts.delete(q1);

    const node = treeNodes.find((nd) => nd.id === nodeId);
    if (node) {
      node.status = "sorted";
      node.values = arr.slice(lo0, hi0 + 1);
    }
  }

  function runMergeSortRecursive(lo0: number, hi0: number, depth: number, nodeId: string) {
    maxDepth = Math.max(maxDepth, depth);
    if (lo0 >= hi0) {
      if (lo0 === hi0 && lo0 >= 0 && lo0 < n) {
        const leaf = treeNodes.find((nd) => nd.id === nodeId);
        if (leaf) {
          leaf.status = "sorted";
          leaf.values = [arr[lo0]];
        }
      }
      return;
    }

    const mid0 = (lo0 + hi0) >> 1;
    const p1 = lo0 + 1;
    const q1 = mid0 + 1;
    const r1 = hi0 + 1;

    if (q1 < n) activeCuts.add(q1);

    const node = treeNodes.find((nd) => nd.id === nodeId);
    if (node) {
      node.splitIndex = q1;
      node.status = "partitioned";
      node.values = arr.slice(lo0, hi0 + 1);
    }

    recordStep({
      stageId: "divide-splits",
      stageLabel: `DIVIDE [${p1}..${r1}] → [${p1}..${q1}] + [${q1 + 1}..${r1}] (Depth ${depth})`,
      operation: "recursive_call",
      activeLine: 2,
      highlights: {
        activeIndices: [q1],
        swapIndices: [],
        compareIndices: [],
        leftPartitionIndices: buildRangeIndices(lo0, mid0),
        rightPartitionIndices: buildRangeIndices(mid0 + 1, hi0),
        partitionRange: [p1, r1],
        sortedIndices: Array.from(sortedSet),
        pointers: { p: p1, q: q1, r: r1 },
      },
      recursionDepth: depth,
      progressPercent: calcProgress(),
      bucket: "divide",
      description: `Split subarray A[${p1}..${r1}] at midpoint q = ${q1} into left [${p1}..${q1}] and right [${q1 + 1}..${r1}].`,
    });

    const leftId = `${nodeId}-L`;
    const rightId = `${nodeId}-R`;
    treeNodes.push(
      {
        id: leftId,
        parentId: nodeId,
        side: "left",
        depth: depth + 1,
        p: p1,
        r: q1,
        values: arr.slice(lo0, mid0 + 1),
        status: lo0 === mid0 ? "sorted" : "pending",
      },
      {
        id: rightId,
        parentId: nodeId,
        side: "right",
        depth: depth + 1,
        p: q1 + 1,
        r: r1,
        values: arr.slice(mid0 + 1, hi0 + 1),
        status: mid0 + 1 === hi0 ? "sorted" : "pending",
      }
    );

    runMergeSortRecursive(lo0, mid0, depth + 1, leftId);
    runMergeSortRecursive(mid0 + 1, hi0, depth + 1, rightId);
    mergeWindow(lo0, mid0, hi0, depth, nodeId);
  }

  if (n > 1) {
    runMergeSortRecursive(0, n - 1, 0, rootId);
    activeCuts.clear();
    for (let i = 1; i <= n; i++) sortedSet.add(i);

    recordStep({
      stageId: "complete",
      stageLabel: `100% SORTING COMPLETED: ${n} keys merged in ${bench.totalUs.toFixed(1)} µs`,
      operation: "complete",
      activeLine: 1,
      highlights: {
        activeIndices: [],
        swapIndices: [],
        compareIndices: [],
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: Array.from(sortedSet),
      },
      recursionDepth: 0,
      progressPercent: 100,
      bucket: "divide",
      description: `Merge Sort finished with ${comparisons} comparisons, ${writes} merge placements, and max recursion depth ${maxDepth}.`,
    });
  } else {
    if (n === 1) sortedSet.add(1);
    recordStep({
      stageId: "complete",
      stageLabel:
        n === 1
          ? "100% SORTING COMPLETED: Single element is trivially sorted"
          : "100% SORTING COMPLETED: Empty array is trivially sorted",
      operation: "complete",
      activeLine: 1,
      highlights: {
        activeIndices: [],
        swapIndices: [],
        compareIndices: [],
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: n === 1 ? [1] : [],
      },
      recursionDepth: 0,
      progressPercent: 100,
      bucket: "divide",
      description:
        n === 1
          ? "Single-element array requires 0 splits and 0 merge operations."
          : "Empty array requires 0 splits and 0 merge operations.",
    });
  }

  const perDivideStepUs = divideStepCount > 0 ? bench.divideUs / divideStepCount : 0;
  const perMergeStepUs = mergeStepCount > 0 ? bench.mergeUs / mergeStepCount : 0;

  let runningUs = 0;
  for (const step of steps) {
    const cost =
      step.operation === "compare" || step.operation === "merge_write"
        ? perMergeStepUs
        : perDivideStepUs;
    runningUs += cost;
    step.metrics.stepCostUs = Number(cost.toFixed(3));
    step.metrics.cumulativeRealUs = Number(runningUs.toFixed(2));
  }

  const dividePct = Math.round((bench.divideUs / bench.totalUs) * 100);
  const mergePct = Math.max(0, 100 - dividePct);

  const stageTimings: StageTimingMetric[] = [
    {
      stageId: "divide-splits",
      stageName: "Divide Splits",
      theoreticalComplexity: "O(log n) depth",
      realComputeUs: Number(bench.divideUs.toFixed(2)),
      percentOfTotalTime: dividePct,
      comparisons: 0,
      swaps: 0,
      stepCount: divideStepCount,
      tone: "chart-1",
    },
    {
      stageId: "merge-combine",
      stageName: "Merge Comparisons & Writes",
      theoreticalComplexity: "O(n log n)",
      realComputeUs: Number(bench.mergeUs.toFixed(2)),
      percentOfTotalTime: mergePct,
      comparisons,
      swaps: writes,
      stepCount: mergeStepCount,
      tone: "chart-2",
    },
  ];

  return {
    algorithm: "mergesort",
    dataType,
    initialArray,
    finalArray: arr.slice(),
    size: n,
    scenarioLabel: "Best Case",
    expectedAsymptotic: "O(n log n)",
    plainExplanation:
      "Merge Sort always splits the list down the middle and merges sorted halves — guaranteeing O(n log n) performance across sorted, reversed, and random inputs alike.",
    spaceComplexity: "O(n) extra buffer",
    totalRealComputeUs: Number(bench.totalUs.toFixed(2)),
    stageTimings,
    steps,
  };
}
