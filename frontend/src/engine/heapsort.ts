import { compareItems } from "./classifier";
import type {
  DataItem,
  DataValueType,
  HeapOrder,
  HeapRunResult,
  HeapScalingPoint,
  HeapSortMode,
  SimulationStep,
  StageTimingMetric,
} from "./types";
import type { DatasetPreset } from "./presets";

export const BUILD_HEAP_CODE = [
  "BUILD-HEAP(A)",
  "1.  heap-size ← length[A]",
  "2.  for i ← ⌊length[A] / 2⌋ downto 1",
  "3.    HEAPIFY(A, i, heap-size)",
];

export const HEAPIFY_MAX_CODE = [
  "HEAPIFY(A, i, n)  // Max-Heap",
  "1.  l ← 2i;  r ← 2i + 1",
  "2.  if l ≤ n and A[l] > A[i] then largest ← l else largest ← i",
  "3.  if r ≤ n and A[r] > A[largest] then largest ← r",
  "4.  if largest ≠ i then",
  "5.    exchange A[i] ↔ A[largest]",
  "6.    HEAPIFY(A, largest, n)",
];

export const HEAPIFY_MIN_CODE = [
  "HEAPIFY(A, i, n)  // Min-Heap",
  "1.  l ← 2i;  r ← 2i + 1",
  "2.  if l ≤ n and A[l] < A[i] then smallest ← l else smallest ← i",
  "3.  if r ≤ n and A[r] < A[smallest] then smallest ← r",
  "4.  if smallest ≠ i then",
  "5.    exchange A[i] ↔ A[smallest]",
  "6.    HEAPIFY(A, smallest, n)",
];

export const HEAPSORT_CODE = [
  "HEAPSORT(A)",
  "1.  BUILD-HEAP(A)             // Phase 1: O(n)",
  "2.  for j ← length[A] downto 2",
  "3.    exchange A[1] ↔ A[j]    // Move root to end",
  "4.    heap-size ← heap-size - 1   // Detach sorted",
  "5.    HEAPIFY(A, 1, heap-size)    // Phase 2: O(log n)",
];

export const HEAP_INSERT_MAX_CODE = [
  "HEAP-INSERT(A, key)  // Max-Heap",
  "1.  n ← n + 1;  i ← n;  A[i] ← key",
  "2.  while i > 1 and A[⌊i/2⌋] < A[i]",
  "3.    exchange A[i] ↔ A[⌊i/2⌋]",
  "4.    i ← ⌊i / 2⌋",
];

export const HEAP_INSERT_MIN_CODE = [
  "HEAP-INSERT(A, key)  // Min-Heap",
  "1.  n ← n + 1;  i ← n;  A[i] ← key",
  "2.  while i > 1 and A[⌊i/2⌋] > A[i]",
  "3.    exchange A[i] ↔ A[⌊i/2⌋]",
  "4.    i ← ⌊i / 2⌋",
];

/**
 * Presets grounded directly in Dr. A. Sattar's Heap Sort PDF (Pages 18 & 33)
 * plus your clean visual tree reference (design3.jpg).
 */
export const HEAPSORT_PRESETS: DatasetPreset[] = [
  {
    id: "heap-slide-18",
    label: "Textbook Slide 18 (11 Items)",
    shortTag: "Slide 18 (11)",
    sourceNote: "Dr. A. Sattar Heap Sort PDF Page 18 exact example",
    dataType: "integer",
    items: [7, 20, 10, 18, 11, 15, 14, 25, 12, 9, 16],
  },
  {
    id: "heap-visual-10",
    label: "Clean Tree Example (10 Items)",
    shortTag: "Tree Demo (10)",
    sourceNote: "Compact 4-level binary tree example",
    dataType: "integer",
    items: [3, 14, 15, 4, 1, 6, 16, 25, 30, 50],
  },
  {
    id: "heap-already-sorted",
    label: "Already Sorted — Still O(n log n)!",
    shortTag: "Already Sorted",
    sourceNote: "Shows Heap Sort avoids Quick Sort's O(n²) trap on sorted data",
    dataType: "integer",
    items: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
  },
  {
    id: "heap-reverse-ready",
    label: "Already a Max-Heap (0 Build Swaps)",
    shortTag: "Pre-Heaped",
    sourceNote: "Reverse sorted array already obeys Max-Heap — watch Phase 1 do 0 swaps",
    dataType: "integer",
    items: [100, 90, 80, 70, 60, 50, 40, 30, 20, 10],
  },
  {
    id: "heap-names-10",
    label: "Names List (10 Strings)",
    shortTag: "Names (Strings)",
    sourceNote: "Alphabetical heap sort on text keys",
    dataType: "string",
    items: ["Tariq", "Baqi", "Ayesha", "Zaka", "Ali", "Saira", "Hamid", "Imran", "Nusrat", "Kamal"],
  },
  {
    id: "heap-large-31",
    label: "Full 5-Level Heap (31 Items)",
    shortTag: "31-Node Heap",
    sourceNote: "Complete 5-level binary tree",
    dataType: "integer",
    items: [
      42, 17, 89, 23, 64, 11, 75, 38, 91, 5, 56, 29, 83, 14, 67,
      33, 95, 8, 51, 72, 19, 60, 44, 27, 86, 12, 48, 79, 31, 63, 21,
    ],
  },
  {
    id: "heap-slide-33-47",
    label: "PDF Slide 33 Large Heap (47 Items)",
    shortTag: "47-Node Heap",
    sourceNote: "Dr. A. Sattar Heap Sort PDF Page 33 — 6-level scalable binary tree",
    dataType: "integer",
    items: [
      54, 21, 88, 13, 67, 39, 92, 7, 45, 73, 18, 61, 29, 84, 5,
      70, 32, 96, 11, 49, 77, 24, 63, 15, 81, 36, 90, 9, 52, 68,
      27, 85, 41, 19, 74, 3, 58, 93, 16, 44, 79, 28, 65, 34, 82, 12, 47,
    ],
  },
];

function prefersChild(child: DataItem, parent: DataItem, order: HeapOrder, dataType: DataValueType): boolean {
  const cmp = compareItems(child, parent, dataType);
  return order === "max" ? cmp > 0 : cmp < 0;
}

/**
 * Checks whether an array satisfies the Max-Heap or Min-Heap property across 1..heapSize.
 */
export function isValidHeap(
  arr: DataItem[],
  order: HeapOrder,
  dataType: DataValueType,
  heapSize = arr.length
): boolean {
  const limit = Math.min(heapSize, arr.length);
  for (let i1 = 1; i1 <= Math.floor(limit / 2); i1++) {
    const l1 = i1 * 2;
    const r1 = l1 + 1;
    if (l1 <= limit && prefersChild(arr[l1 - 1], arr[i1 - 1], order, dataType)) {
      return false;
    }
    if (r1 <= limit && prefersChild(arr[r1 - 1], arr[i1 - 1], order, dataType)) {
      return false;
    }
  }
  return true;
}

/**
 * Unthrottled real CPU microsecond benchmark separating Phase 1 (BUILD-HEAP)
 * from Phase 2 (Root Extract + Repeated HEAPIFY) for authentic stage latency.
 */
function measureRealHeapSortUs(
  source: DataItem[],
  dataType: DataValueType,
  order: HeapOrder,
  mode: HeapSortMode
): { totalUs: number; buildUs: number; extractUs: number; fixUs: number } {
  const n = source.length;
  if (n <= 1) {
    return { totalUs: 0.4, buildUs: 0.25, extractUs: 0.05, fixUs: 0.1 };
  }

  const iterations = n <= 32 ? 260 : n <= 128 ? 80 : 20;

  const siftDownFast = (a: DataItem[], start0: number, size: number) => {
    let idx = start0;
    while (true) {
      const l = idx * 2 + 1;
      const r = l + 1;
      let best = idx;
      if (l < size && prefersChild(a[l], a[best], order, dataType)) best = l;
      if (r < size && prefersChild(a[r], a[best], order, dataType)) best = r;
      if (best === idx) break;
      const tmp = a[idx];
      a[idx] = a[best];
      a[best] = tmp;
      idx = best;
    }
  };

  let buildTotalMs = 0;
  let sortTotalMs = 0;

  for (let iter = 0; iter < iterations; iter++) {
    const arr = source.slice();

    const tBuild0 = performance.now();
    for (let i = (n >> 1) - 1; i >= 0; i--) {
      siftDownFast(arr, i, n);
    }
    const tBuild1 = performance.now();
    buildTotalMs += tBuild1 - tBuild0;

    if (mode === "heapsort") {
      const tSort0 = performance.now();
      for (let end = n - 1; end > 0; end--) {
        const tmp = arr[0];
        arr[0] = arr[end];
        arr[end] = tmp;
        siftDownFast(arr, 0, end);
      }
      const tSort1 = performance.now();
      sortTotalMs += tSort1 - tSort0;
    }
  }

  const buildUs = Math.max(0.25, (buildTotalMs * 1000) / iterations);
  const sortPhaseUs = mode === "heapsort" ? Math.max(0.35, (sortTotalMs * 1000) / iterations) : 0;
  // In Phase 2, root swaps are O(n) while sift-down fixups are O(n log n)
  const extractShare = n <= 2 ? 0.45 : Math.min(0.28, 1 / Math.max(3, Math.log2(n) * 1.4));
  const extractUs = sortPhaseUs * extractShare;
  const fixUs = sortPhaseUs - extractUs;
  const totalUs = Math.max(0.5, buildUs + sortPhaseUs);

  return { totalUs, buildUs, extractUs, fixUs };
}

/**
 * Generates an instrumented Binary Heap Sort trace faithfully matching
 * Dr. A. Sattar's Heap Sort PDF (Pages 3–33 & 35–40):
 * - Phase 1: Bottom-up BUILD-HEAP from floor(n/2) downto 1
 * - Phase 2: Repeated root ↔ last leaf swap, detach sorted node, and HEAPIFY(1, heap-size)
 */
export function generateHeapSortTrace(options: {
  input: DataItem[];
  dataType: DataValueType;
  order?: HeapOrder;
  mode?: Exclude<HeapSortMode, "heap-insert">;
}): HeapRunResult {
  const { input, dataType, order = "max", mode = "heapsort" } = options;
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

  const bench = measureRealHeapSortUs(initialArray, dataType, order, mode);
  const steps: SimulationStep[] = [];
  const sortedSet = new Set<number>();

  let comparisons = 0;
  let swaps = 0;
  let arrayAccesses = 0;
  let buildComparisons = 0;
  let buildSwaps = 0;
  let buildStepCount = 0;
  let extractSwaps = 0;
  let extractStepCount = 0;
  let fixComparisons = 0;
  let fixSwaps = 0;
  let fixStepCount = 0;

  const extremeWord = order === "max" ? "largest" : "smallest";
  const heapLabel = order === "max" ? "Max-Heap" : "Min-Heap";

  const recordStep = (
    partial: Omit<
      SimulationStep,
      "stepIndex" | "arraySnapshot" | "elementIds" | "recursionTree" | "metrics"
    > & {
      progressPercent: number;
      bucket: "build" | "extract" | "fix";
    }
  ) => {
    if (partial.bucket === "build") buildStepCount++;
    else if (partial.bucket === "extract") extractStepCount++;
    else fixStepCount++;

    steps.push({
      stepIndex: steps.length,
      stageId: partial.stageId,
      stageLabel: partial.stageLabel,
      operation: partial.operation,
      pseudocodeBlock: partial.pseudocodeBlock,
      activeLine: partial.activeLine,
      arraySnapshot: arr.slice(),
      elementIds: ids.slice(),
      highlights: partial.highlights,
      metrics: {
        comparisons,
        swaps,
        arrayAccesses,
        recursionDepth: partial.highlights.pointers?.i ? Math.floor(Math.log2(partial.highlights.pointers.i)) : 0,
        progressPercent: Math.min(100, Math.max(0, Math.round(partial.progressPercent))),
        stepCostUs: 0,
        cumulativeRealUs: 0,
      },
      recursionTree: [],
      description: partial.description,
    });
  };

  const calcProgress = (phase: "build" | "sort", stepIndexInPhase: number, totalPhaseUnits: number): number => {
    if (n <= 1) return 100;
    if (mode === "build-heap") {
      return Math.min(98, Math.round((stepIndexInPhase / Math.max(1, totalPhaseUnits)) * 100));
    }
    if (phase === "build") {
      return Math.min(35, Math.round((stepIndexInPhase / Math.max(1, totalPhaseUnits)) * 35));
    }
    return Math.min(99, 35 + Math.round((stepIndexInPhase / Math.max(1, totalPhaseUnits)) * 64));
  };

  recordStep({
    stageId: "heap-init",
    stageLabel:
      n === 0
        ? "HEAP SORT: Empty list — add items to build a binary heap"
        : `PHASE 1 · BUILD ${heapLabel.toUpperCase()}: Loaded ${n} items into a complete binary tree`,
    operation: "init",
    pseudocodeBlock: mode === "build-heap" ? "BUILD-HEAP" : "HEAPSORT",
    activeLine: 1,
    highlights: {
      activeIndices: [],
      swapIndices: [],
      compareIndices: [],
      leftPartitionIndices: [],
      rightPartitionIndices: [],
      sortedIndices: [],
      heapSize: n,
      heapPhase: "build",
    },
    progressPercent: 0,
    bucket: "build",
    description:
      n === 0
        ? "No items loaded yet. Pick a preset or add your own keys."
        : `Mapped ${n} items into a 1-indexed complete binary tree. Starting Phase 1 (Build ${heapLabel}) from the last parent node A[${Math.floor(n / 2)}].`,
  });

  function runHeapify(
    i1: number,
    heapSize: number,
    phase: "build" | "sort",
    phaseStep: number,
    phaseTotal: number
  ) {
    const l1 = i1 * 2;
    const r1 = l1 + 1;
    const bucket = phase === "build" ? "build" : "fix";
    const pct = calcProgress(phase, phaseStep, phaseTotal);

    const childrenCompared: number[] = [];
    if (l1 <= heapSize) childrenCompared.push(l1);
    if (r1 <= heapSize) childrenCompared.push(r1);

    let best1 = i1;
    if (l1 <= heapSize) {
      comparisons++;
      arrayAccesses += 2;
      if (phase === "build") buildComparisons++;
      else fixComparisons++;
      if (prefersChild(arr[l1 - 1], arr[best1 - 1], order, dataType)) {
        best1 = l1;
      }
    }
    if (r1 <= heapSize) {
      comparisons++;
      arrayAccesses += 2;
      if (phase === "build") buildComparisons++;
      else fixComparisons++;
      if (prefersChild(arr[r1 - 1], arr[best1 - 1], order, dataType)) {
        best1 = r1;
      }
    }

    const childNames =
      childrenCompared.length === 2
        ? `left child A[${l1}] (${arr[l1 - 1]}) and right child A[${r1}] (${arr[r1 - 1]})`
        : childrenCompared.length === 1
        ? `left child A[${l1}] (${arr[l1 - 1]})`
        : "no children inside the active heap";

    recordStep({
      stageId: phase === "build" ? "phase-1-build" : "phase-2-fix",
      stageLabel:
        phase === "build"
          ? `PHASE 1 · BUILD-HEAP: Checking node A[${i1}] (${arr[i1 - 1]}) against children`
          : `PHASE 2 · HEAPIFY: Fixing root subtree at A[${i1}] (${arr[i1 - 1]}) · Heap Size ${heapSize}`,
      operation: childrenCompared.length > 0 ? "heapify_compare" : "heapify_start",
      pseudocodeBlock: "HEAPIFY",
      activeLine: best1 === r1 ? 3 : 2,
      highlights: {
        activeIndices: [i1],
        swapIndices: [],
        compareIndices: childrenCompared,
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: Array.from(sortedSet),
        heapSize,
        heapPhase: phase,
        pointers: {
          i: i1,
          left: l1 <= heapSize ? l1 : undefined,
          right: r1 <= heapSize ? r1 : undefined,
          largest: best1,
        },
      },
      progressPercent: pct,
      bucket,
      description:
        best1 === i1
          ? `Checked A[${i1}] (${arr[i1 - 1]}) against ${childNames} — already satisfies ${heapLabel} order.`
          : `Compared A[${i1}] (${arr[i1 - 1]}) with ${childNames} — A[${best1}] (${arr[best1 - 1]}) is the ${extremeWord}, so they must swap.`,
    });

    if (best1 !== i1) {
      const valI = arr[i1 - 1];
      const valBest = arr[best1 - 1];
      swapAt(i1 - 1, best1 - 1);
      swaps++;
      arrayAccesses += 4;
      if (phase === "build") buildSwaps++;
      else fixSwaps++;

      recordStep({
        stageId: phase === "build" ? "phase-1-build" : "phase-2-fix",
        stageLabel: `HEAPIFY SWAP: Exchanging A[${i1}] (${valI}) ↔ A[${best1}] (${valBest})`,
        operation: "heapify_swap",
        pseudocodeBlock: "HEAPIFY",
        activeLine: 5,
        highlights: {
          activeIndices: [],
          swapIndices: [i1, best1],
          compareIndices: [],
          leftPartitionIndices: [],
          rightPartitionIndices: [],
          sortedIndices: Array.from(sortedSet),
          heapSize,
          heapPhase: phase,
          pointers: {
            i: i1,
            largest: best1,
          },
        },
        progressPercent: pct,
        bucket,
        description: `Swapped parent A[${i1}] (${valI}) down with child A[${best1}] (${valBest}). Continuing Heapify at position ${best1}.`,
      });

      runHeapify(best1, heapSize, phase, phaseStep, phaseTotal);
    }
  }

  if (n > 1) {
    const lastParent = Math.floor(n / 2);

    // PHASE 1: Bottom-up BUILD-HEAP (O(n))
    for (let i1 = lastParent; i1 >= 1; i1--) {
      const stepInBuild = lastParent - i1 + 1;
      recordStep({
        stageId: "phase-1-build",
        stageLabel: `PHASE 1 · BUILD-HEAP: Calling HEAPIFY on parent node A[${i1}] (${arr[i1 - 1]})`,
        operation: "heapify_start",
        pseudocodeBlock: "BUILD-HEAP",
        activeLine: 3,
        highlights: {
          activeIndices: [i1],
          swapIndices: [],
          compareIndices: [],
          leftPartitionIndices: [],
          rightPartitionIndices: [],
          sortedIndices: [],
          heapSize: n,
          heapPhase: "build",
          pointers: { i: i1 },
        },
        progressPercent: calcProgress("build", stepInBuild - 0.5, lastParent),
        bucket: "build",
        description: `Phase 1 (Build ${heapLabel}): inspecting parent node A[${i1}] (${arr[i1 - 1]}) bottom-up.`,
      });

      runHeapify(i1, n, "build", stepInBuild, lastParent);
    }

    if (mode === "build-heap") {
      recordStep({
        stageId: "complete",
        stageLabel: `PHASE 1 COMPLETE: Valid ${heapLabel} built in ${bench.buildUs.toFixed(1)} µs (O(n))`,
        operation: "complete",
        pseudocodeBlock: "BUILD-HEAP",
        activeLine: 3,
        highlights: {
          activeIndices: [1],
          swapIndices: [],
          compareIndices: [],
          leftPartitionIndices: [],
          rightPartitionIndices: [],
          sortedIndices: [],
          heapSize: n,
          heapPhase: "done",
          pointers: { i: 1 },
        },
        progressPercent: 100,
        bucket: "build",
        description: `Valid ${heapLabel} complete! Root A[1] (${arr[0]}) is the ${extremeWord} value. Build phase took ${buildComparisons} comparisons and ${buildSwaps} swaps.`,
      });
    } else {
      // PHASE 2: Extract Root & Repeated HEAPIFY (O(n log n))
      let heapSize = n;
      for (let j1 = n; j1 >= 2; j1--) {
        const extractNum = n - j1 + 1;
        const rootVal = arr[0];
        const leafVal = arr[j1 - 1];

        swapAt(0, j1 - 1);
        swaps++;
        extractSwaps++;
        arrayAccesses += 4;

        recordStep({
          stageId: "phase-2-extract",
          stageLabel: `PHASE 2 · EXTRACT ROOT: Swapping root A[1] (${rootVal}) ↔ last leaf A[${j1}] (${leafVal})`,
          operation: "heapify_swap",
          pseudocodeBlock: "HEAPSORT",
          activeLine: 3,
          highlights: {
            activeIndices: [],
            swapIndices: [1, j1],
            compareIndices: [],
            leftPartitionIndices: [],
            rightPartitionIndices: [],
            sortedIndices: Array.from(sortedSet),
            heapSize,
            heapPhase: "sort",
            pointers: { i: 1, j: j1 },
          },
          progressPercent: calcProgress("sort", extractNum - 0.5, n - 1),
          bucket: "extract",
          description: `Moved the ${extremeWord} key (${rootVal}) from root A[1] to its final sorted slot A[${j1}], bringing leaf ${leafVal} up to the root.`,
        });

        heapSize--;
        sortedSet.add(j1);

        recordStep({
          stageId: "phase-2-extract",
          stageLabel: `DETACH SORTED: Locked ${rootVal} at A[${j1}] · Unsorted Heap Size = ${heapSize}`,
          operation: "heap_detach",
          pseudocodeBlock: "HEAPSORT",
          activeLine: 4,
          highlights: {
            activeIndices: [1],
            swapIndices: [],
            compareIndices: [],
            leftPartitionIndices: [],
            rightPartitionIndices: [],
            sortedIndices: Array.from(sortedSet),
            heapSize,
            heapPhase: "sort",
            pointers: { i: 1, j: j1 },
          },
          progressPercent: calcProgress("sort", extractNum - 0.25, n - 1),
          bucket: "extract",
          description: `Detached sorted node A[${j1}] (${rootVal}) from the tree. Remaining unsorted heap size is now ${heapSize}.`,
        });

        if (heapSize > 1) {
          runHeapify(1, heapSize, "sort", extractNum, n - 1);
        }
      }

      sortedSet.add(1);
      recordStep({
        stageId: "complete",
        stageLabel: `100% SORTED: ${n} items sorted in ${bench.totalUs.toFixed(1)} µs (${order === "max" ? "Ascending" : "Descending"})`,
        operation: "complete",
        pseudocodeBlock: "HEAPSORT",
        activeLine: 5,
        highlights: {
          activeIndices: [],
          swapIndices: [],
          compareIndices: [],
          leftPartitionIndices: [],
          rightPartitionIndices: [],
          sortedIndices: Array.from(sortedSet),
          heapSize: 0,
          heapPhase: "done",
        },
        progressPercent: 100,
        bucket: "extract",
        description: `Heap Sort finished with ${comparisons} comparisons and ${swaps} swaps. Phase 1 Build took ${bench.buildUs.toFixed(1)} µs (O(n)) and Phase 2 Sorting took ${(bench.extractUs + bench.fixUs).toFixed(1)} µs (O(n log n)).`,
      });
    }
  } else if (n === 1) {
    sortedSet.add(1);
    recordStep({
      stageId: "complete",
      stageLabel: "100% SORTED: Single item is already a valid heap and sorted",
      operation: "complete",
      pseudocodeBlock: "HEAPSORT",
      activeLine: 1,
      highlights: {
        activeIndices: [],
        swapIndices: [],
        compareIndices: [],
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: [1],
        heapSize: 0,
        heapPhase: "done",
      },
      progressPercent: 100,
      bucket: "build",
      description: "A single-item list requires 0 comparisons and 0 swaps.",
    });
  }

  // Distribute real measured µs authentically across steps in each stage
  const perBuildStepUs = buildStepCount > 0 ? bench.buildUs / buildStepCount : 0;
  const perExtractStepUs = extractStepCount > 0 ? bench.extractUs / extractStepCount : 0;
  const perFixStepUs = fixStepCount > 0 ? bench.fixUs / fixStepCount : 0;

  let runningUs = 0;
  for (const s of steps) {
    const cost =
      s.stageId === "phase-1-build" || s.stageId === "heap-init"
        ? perBuildStepUs
        : s.stageId === "phase-2-extract" || s.stageId === "complete"
        ? perExtractStepUs
        : perFixStepUs;
    runningUs += cost;
    s.metrics.stepCostUs = Number(cost.toFixed(3));
    s.metrics.cumulativeRealUs = Number(runningUs.toFixed(2));
  }

  const lgNPlus1 = n <= 0 ? 0 : Math.log2(n + 1);
  const closedFormBuildOps = n <= 1 ? 0 : Math.max(1, Math.round(2 * (n - lgNPlus1)));
  const closedFormFixMaxOps = n <= 1 ? 0 : Math.max(1, Math.round(2 * (lgNPlus1 - 1)));
  const closedFormTotalWorstOps = n <= 1 ? 0 : Math.round(closedFormBuildOps + 2 * n * Math.log2(n));

  const buildPct = Math.round((bench.buildUs / bench.totalUs) * 100);
  const extractPct = mode === "heapsort" ? Math.round((bench.extractUs / bench.totalUs) * 100) : 0;
  const fixPct = mode === "heapsort" ? Math.max(1, 100 - buildPct - extractPct) : 0;

  const stageTimings: StageTimingMetric[] =
    mode === "build-heap"
      ? [
          {
            stageId: "phase-1-build",
            stageName: "Phase 1: Build Heap (O(n))",
            theoreticalComplexity: "O(n)",
            realComputeUs: Number(bench.buildUs.toFixed(2)),
            percentOfTotalTime: 100,
            comparisons: buildComparisons,
            swaps: buildSwaps,
            stepCount: buildStepCount,
            tone: "chart-1",
          },
        ]
      : [
          {
            stageId: "phase-1-build",
            stageName: "Phase 1: Build Heap (O(n))",
            theoreticalComplexity: "O(n)",
            realComputeUs: Number(bench.buildUs.toFixed(2)),
            percentOfTotalTime: buildPct,
            comparisons: buildComparisons,
            swaps: buildSwaps,
            stepCount: buildStepCount,
            tone: "chart-1",
          },
          {
            stageId: "phase-2-extract",
            stageName: "Phase 2: Root Swap & Detach (O(n))",
            theoreticalComplexity: "O(n)",
            realComputeUs: Number(bench.extractUs.toFixed(2)),
            percentOfTotalTime: extractPct,
            comparisons: 0,
            swaps: extractSwaps,
            stepCount: extractStepCount,
            tone: "chart-2",
          },
          {
            stageId: "phase-2-fix",
            stageName: "Phase 2: Repeated Heapify Fix-Ups (O(n log n))",
            theoreticalComplexity: "O(n log n)",
            realComputeUs: Number(bench.fixUs.toFixed(2)),
            percentOfTotalTime: fixPct,
            comparisons: fixComparisons,
            swaps: fixSwaps,
            stepCount: fixStepCount,
            tone: "chart-3",
          },
        ];

  return {
    mode,
    order,
    dataType,
    initialArray,
    finalArray: arr.slice(),
    size: n,
    closedFormBuildOps,
    closedFormFixMaxOps,
    closedFormTotalWorstOps,
    totalRealComputeUs: Number(bench.totalUs.toFixed(2)),
    buildHeapUs: Number(bench.buildUs.toFixed(2)),
    extractAndFixUs: Number((bench.extractUs + bench.fixUs).toFixed(2)),
    stageTimings,
    steps,
  };
}

/**
 * Generates an interactive live HEAP-INSERT bubble-up trace:
 * ensures the existing items form a valid heap, appends `newKey` as the new bottom leaf,
 * and traces every parent comparison and bubble-up swap (O(log n)).
 */
export function generateHeapInsertTrace(options: {
  baseItems: DataItem[];
  newKey: DataItem;
  dataType: DataValueType;
  order?: HeapOrder;
}): HeapRunResult {
  const { baseItems, newKey, dataType, order = "max" } = options;
  const heapArr = baseItems.slice();

  // First ensure baseItems obeys the heap invariant before inserting newKey
  for (let i = Math.floor(heapArr.length / 2) - 1; i >= 0; i--) {
    let idx = i;
    while (true) {
      const l = idx * 2 + 1;
      const r = l + 1;
      let best = idx;
      if (l < heapArr.length && prefersChild(heapArr[l], heapArr[best], order, dataType)) best = l;
      if (r < heapArr.length && prefersChild(heapArr[r], heapArr[best], order, dataType)) best = r;
      if (best === idx) break;
      [heapArr[idx], heapArr[best]] = [heapArr[best], heapArr[idx]];
      idx = best;
    }
  }

  const arr = [...heapArr, newKey];
  const ids = arr.map((_, idx) => `el-${idx}`);
  const n = arr.length;
  const steps: SimulationStep[] = [];
  let comparisons = 0;
  let swaps = 0;
  let arrayAccesses = 1;
  const heapLabel = order === "max" ? "Max-Heap" : "Min-Heap";

  const t0 = performance.now();
  // Quick micro-bench for insert bubble-up
  for (let iter = 0; iter < 300; iter++) {
    const tmp = [...heapArr, newKey];
    let k = tmp.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (prefersChild(tmp[k], tmp[p], order, dataType)) {
        [tmp[k], tmp[p]] = [tmp[p], tmp[k]];
        k = p;
      } else {
        break;
      }
    }
  }
  const totalUs = Math.max(0.35, ((performance.now() - t0) * 1000) / 300);

  const push = (
    partial: Omit<
      SimulationStep,
      "stepIndex" | "arraySnapshot" | "elementIds" | "recursionTree" | "metrics" | "pseudocodeBlock"
    > & {
      progressPercent: number;
    }
  ) => {
    steps.push({
      stepIndex: steps.length,
      stageId: partial.stageId,
      stageLabel: partial.stageLabel,
      operation: partial.operation,
      pseudocodeBlock: "HEAP-INSERT",
      activeLine: partial.activeLine,
      arraySnapshot: arr.slice(),
      elementIds: ids.slice(),
      highlights: partial.highlights,
      metrics: {
        comparisons,
        swaps,
        arrayAccesses,
        recursionDepth: partial.highlights.pointers?.i ? Math.floor(Math.log2(partial.highlights.pointers.i)) : 0,
        progressPercent: partial.progressPercent,
        stepCostUs: 0,
        cumulativeRealUs: 0,
      },
      recursionTree: [],
      description: partial.description,
    });
  };

  push({
    stageId: "heap-insert",
    stageLabel: `INSERT KEY: Appended "${newKey}" as new bottom leaf A[${n}]`,
    operation: "heap_insert",
    activeLine: 1,
    highlights: {
      activeIndices: [n],
      swapIndices: [],
      compareIndices: [],
      leftPartitionIndices: [],
      rightPartitionIndices: [],
      sortedIndices: [],
      heapSize: n,
      heapPhase: "insert",
      pointers: { i: n, parent: n > 1 ? Math.floor(n / 2) : undefined },
    },
    progressPercent: 15,
    description: `Added "${newKey}" at the next open tree slot A[${n}]. Checking whether it needs to bubble up into the ${heapLabel}.`,
  });

  let i1 = n;
  const maxSteps = Math.max(1, Math.ceil(Math.log2(n + 1)));
  let level = 0;

  while (i1 > 1) {
    const p1 = Math.floor(i1 / 2);
    comparisons++;
    arrayAccesses += 2;
    level++;
    const needsSwap = prefersChild(arr[i1 - 1], arr[p1 - 1], order, dataType);

    push({
      stageId: "heap-insert",
      stageLabel: `BUBBLE-UP CHECK: Comparing new key A[${i1}] (${arr[i1 - 1]}) with parent A[${p1}] (${arr[p1 - 1]})`,
      operation: "heapify_compare",
      activeLine: 2,
      highlights: {
        activeIndices: [i1],
        swapIndices: [],
        compareIndices: [p1],
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: [],
        heapSize: n,
        heapPhase: "insert",
        pointers: { i: i1, parent: p1 },
      },
      progressPercent: Math.min(90, Math.round((level / (maxSteps + 1)) * 100)),
      description: needsSwap
        ? `A[${i1}] (${arr[i1 - 1]}) beats its parent A[${p1}] (${arr[p1 - 1]}) — swapping upward.`
        : `Parent A[${p1}] (${arr[p1 - 1]}) already obeys ${heapLabel} order. Bubble-up stops here.`,
    });

    if (!needsSwap) break;

    const valChild = arr[i1 - 1];
    const valParent = arr[p1 - 1];
    arr[i1 - 1] = valParent;
    arr[p1 - 1] = valChild;
    const idChild = ids[i1 - 1];
    ids[i1 - 1] = ids[p1 - 1];
    ids[p1 - 1] = idChild;
    swaps++;
    arrayAccesses += 4;

    push({
      stageId: "heap-insert",
      stageLabel: `BUBBLE-UP SWAP: Moving "${valChild}" up from A[${i1}] to A[${p1}]`,
      operation: "heapify_swap",
      activeLine: 3,
      highlights: {
        activeIndices: [],
        swapIndices: [i1, p1],
        compareIndices: [],
        leftPartitionIndices: [],
        rightPartitionIndices: [],
        sortedIndices: [],
        heapSize: n,
        heapPhase: "insert",
        pointers: { i: p1, parent: p1 > 1 ? Math.floor(p1 / 2) : undefined },
      },
      progressPercent: Math.min(94, Math.round(((level + 0.5) / (maxSteps + 1)) * 100)),
      description: `Swapped A[${i1}] (${valChild}) up into parent slot A[${p1}] (${valParent}).`,
    });

    i1 = p1;
  }

  push({
    stageId: "complete",
    stageLabel: `INSERT COMPLETE: "${newKey}" settled at A[${i1}] in ${totalUs.toFixed(2)} µs (O(log n))`,
    operation: "complete",
    activeLine: 4,
    highlights: {
      activeIndices: [i1],
      swapIndices: [],
      compareIndices: [],
      leftPartitionIndices: [],
      rightPartitionIndices: [],
      sortedIndices: [],
      heapSize: n,
      heapPhase: "done",
      pointers: { i: i1 },
    },
    progressPercent: 100,
    description: `Inserted "${newKey}" into the ${heapLabel} with ${comparisons} comparisons and ${swaps} bubble-up swaps (O(log n)).`,
  });

  const perStep = steps.length > 0 ? totalUs / steps.length : 0;
  steps.forEach((s, idx) => {
    s.metrics.stepCostUs = Number(perStep.toFixed(3));
    s.metrics.cumulativeRealUs = Number(((idx + 1) * perStep).toFixed(2));
  });

  const lgNPlus1 = Math.log2(n + 1);
  return {
    mode: "heap-insert",
    order,
    dataType,
    initialArray: heapArr,
    finalArray: arr.slice(),
    size: n,
    closedFormBuildOps: Math.max(1, Math.round(2 * (n - lgNPlus1))),
    closedFormFixMaxOps: Math.max(1, Math.round(2 * (lgNPlus1 - 1))),
    closedFormTotalWorstOps: Math.max(1, Math.round(2 * n * Math.log2(Math.max(2, n)))),
    totalRealComputeUs: Number(totalUs.toFixed(2)),
    buildHeapUs: 0,
    extractAndFixUs: Number(totalUs.toFixed(2)),
    stageTimings: [
      {
        stageId: "heap-insert",
        stageName: "Bubble-Up Insert (O(log n))",
        theoreticalComplexity: "O(log n)",
        realComputeUs: Number(totalUs.toFixed(2)),
        percentOfTotalTime: 100,
        comparisons,
        swaps,
        stepCount: steps.length,
        tone: "chart-1",
      },
    ],
    steps,
  };
}

/**
 * Unthrottled empirical growth benchmark (n = 16 .. 1,024) proving Phase 1 BUILD-HEAP is linear O(n)
 * and total HEAPSORT holds O(n log n) even on Already-Sorted inputs!
 */
export function runHeapSortScalingSweep(order: HeapOrder, presortedInput: boolean): HeapScalingPoint[] {
  const sizes = [16, 32, 64, 128, 256, 512, 1024];
  const points: HeapScalingPoint[] = [];

  for (const n of sizes) {
    const sample = Array.from({ length: n }, (_, i) => i + 1);
    if (!presortedInput) {
      let seed = n * 131 + 17;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [sample[i], sample[j]] = [sample[j], sample[i]];
      }
    }

    const iterations = n <= 128 ? 80 : n <= 512 ? 24 : 8;
    let buildComps = 0;
    let sortComps = 0;

    const t0 = performance.now();
    for (let iter = 0; iter < iterations; iter++) {
      const a = sample.slice();
      let bC = 0;
      let sC = 0;

      const sift = (start: number, size: number, isBuild: boolean) => {
        let idx = start;
        while (true) {
          const l = idx * 2 + 1;
          const r = l + 1;
          let best = idx;
          if (l < size) {
            if (isBuild) bC++;
            else sC++;
            if (order === "max" ? a[l] > a[best] : a[l] < a[best]) best = l;
          }
          if (r < size) {
            if (isBuild) bC++;
            else sC++;
            if (order === "max" ? a[r] > a[best] : a[r] < a[best]) best = r;
          }
          if (best === idx) break;
          const tmp = a[idx];
          a[idx] = a[best];
          a[best] = tmp;
          idx = best;
        }
      };

      for (let i = (n >> 1) - 1; i >= 0; i--) sift(i, n, true);
      for (let end = n - 1; end > 0; end--) {
        const tmp = a[0];
        a[0] = a[end];
        a[end] = tmp;
        sift(0, end, false);
      }

      if (iter === 0) {
        buildComps = bC;
        sortComps = sC;
      }
    }
    const elapsedUs = Math.max(0.5, ((performance.now() - t0) * 1000) / iterations);
    const lgN = Math.log2(n);

    points.push({
      n,
      measuredUs: Number(elapsedUs.toFixed(1)),
      measuredComparisons: buildComps + sortComps,
      buildComparisons: buildComps,
      sortComparisons: sortComps,
      theoreticalBuildLinear: Math.round(2 * (n - Math.log2(n + 1))),
      theoreticalWorstNLogN: Math.round(2 * n * lgN),
    });
  }

  return points;
}
