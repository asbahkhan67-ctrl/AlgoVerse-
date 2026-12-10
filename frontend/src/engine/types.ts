export type DataValueType = "integer" | "decimal" | "string";
export type DataItem = number | string;

export type PivotStrategy = "leftmost" | "rightmost" | "middle" | "random" | "median3";
export type PartitionScheme = "hoare" | "lomuto";

export type QuickSortMode = "quicksort-hoare" | "hoare-partition" | "fisher-yates-shuffle";
export type HeapOrder = "max" | "min";
export type HeapSortMode = "heapsort" | "build-heap" | "heap-insert";
export type RaceAlgorithmId = "quicksort-hoare" | "heapsort" | "mergesort" | "insertion-sort";

export type StepOperation =
  | "init"
  | "shuffle_swap"
  | "pivot_select"
  | "pointer_move"
  | "compare"
  | "swap"
  | "partition_complete"
  | "recursive_call"
  | "heapify_start"
  | "heapify_compare"
  | "heapify_swap"
  | "heap_detach"
  | "heap_insert"
  | "merge_write"
  | "insert_shift"
  | "complete";

export type InputRegime =
  | "random"
  | "presorted"
  | "reverse_sorted"
  | "nearly_sorted"
  | "high_duplicates";

export interface RecursionNode {
  id: string;
  parentId: string | null;
  side: "root" | "left" | "right";
  depth: number;
  p: number; // 1-indexed inclusive
  r: number; // 1-indexed inclusive
  pivotValue?: DataItem;
  splitIndex?: number; // q
  values: DataItem[];
  status: "pending" | "active" | "partitioned" | "sorted";
}

export interface SimulationStep {
  stepIndex: number;
  stageId: string;
  stageLabel: string;
  operation: StepOperation;
  pseudocodeBlock:
    | "HOARE-PARTITION"
    | "QUICKSORT"
    | "LOMUTO-PARTITION"
    | "FISHER-YATES"
    | "BUILD-HEAP"
    | "HEAPIFY"
    | "HEAPSORT"
    | "HEAP-INSERT"
    | "MERGE-SORT"
    | "INSERTION-SORT";
  activeLine: number;
  /** 0-indexed JS array representing 1-indexed A[1..n] */
  arraySnapshot: DataItem[];
  /** Stable per-element identity tokens that swap in lockstep with arraySnapshot for smooth physical motion */
  elementIds: string[];
  /** 1-indexed partition cut boundaries (e.g. q) so Quick Sort visually breaks the array into separated subarrays */
  partitionCuts?: number[];
  highlights: {
    /** 1-indexed positions */
    activeIndices: number[];
    swapIndices: number[];
    compareIndices: number[];
    leftPartitionIndices: number[];
    rightPartitionIndices: number[];
    partitionRange?: [number, number];
    sortedIndices: number[];
    /** Current active heap boundary (1..heapSize are inside the heap; heapSize+1..n are detached sorted) */
    heapSize?: number;
    /** Active phase indicator for Heap Sort ("phase-1" BUILD-HEAP vs "phase-2" Extraction/Sort) */
    heapPhase?: "build" | "sort" | "insert" | "done";
    pointers?: {
      i?: number;
      j?: number;
      p?: number;
      r?: number;
      q?: number;
      pivotIdx?: number;
      pivotValue?: DataItem;
      parent?: number;
      left?: number;
      right?: number;
      largest?: number;
    };
  };
  metrics: {
    comparisons: number;
    swaps: number;
    arrayAccesses: number;
    recursionDepth: number;
    progressPercent: number;
    stepCostUs: number;
    cumulativeRealUs: number;
  };
  /** Snapshot of recursion tree up to this step (for 3D Recursion Tree view) */
  recursionTree: RecursionNode[];
  description: string;
}

export interface StageTimingMetric {
  stageId: string;
  stageName: string;
  theoreticalComplexity: string;
  realComputeUs: number;
  percentOfTotalTime: number;
  comparisons: number;
  swaps: number;
  stepCount: number;
  tone: "chart-1" | "chart-2" | "chart-3" | "chart-4" | "chart-5";
}

export type ScenarioLabel = "Best Case" | "Average Case" | "Worst-Case Scenario";

export interface InputClassification {
  size: number;
  dataType: DataValueType;
  regime: InputRegime;
  scenarioLabel: ScenarioLabel;
  plainExplanation: string;
  inversionCount: number;
  maxInversions: number;
  sortednessPercent: number;
  duplicateRatio: number;
  expectedAsymptotic: string;
  closedFormBestOps: number;
  closedFormAvgOps: number;
  closedFormWorstOps: number;
  activeRegimeFormula: string;
  isWorstCaseTrap: boolean;
  trapWarning?: string;
}

export interface SimulationRunResult {
  mode: QuickSortMode;
  scheme: PartitionScheme;
  pivotStrategy: PivotStrategy;
  dataType: DataValueType;
  initialArray: DataItem[];
  finalArray: DataItem[];
  inputClassification: InputClassification;
  totalRealComputeUs: number;
  stageTimings: StageTimingMetric[];
  steps: SimulationStep[];
}

export interface ScalingBenchmarkPoint {
  n: number;
  measuredUs: number;
  measuredComparisons: number;
  theoreticalBest: number;
  theoreticalExpected: number;
  theoreticalWorst: number;
}

export interface HeapRunResult {
  mode: HeapSortMode;
  order: HeapOrder;
  dataType: DataValueType;
  initialArray: DataItem[];
  finalArray: DataItem[];
  size: number;
  /** Closed-form formulas from Dr. A. Sattar Heap Sort PDF Pages 35–40 */
  closedFormBuildOps: number;
  closedFormFixMaxOps: number;
  closedFormTotalWorstOps: number;
  totalRealComputeUs: number;
  buildHeapUs: number;
  extractAndFixUs: number;
  stageTimings: StageTimingMetric[];
  steps: SimulationStep[];
}

export interface HeapScalingPoint {
  n: number;
  measuredUs: number;
  measuredComparisons: number;
  buildComparisons: number;
  sortComparisons: number;
  theoreticalBuildLinear: number;
  theoreticalWorstNLogN: number;
}

export interface ExtraSortRunResult {
  algorithm: "mergesort" | "insertion-sort";
  dataType: DataValueType;
  initialArray: DataItem[];
  finalArray: DataItem[];
  size: number;
  scenarioLabel: ScenarioLabel;
  expectedAsymptotic: string;
  plainExplanation: string;
  spaceComplexity: string;
  totalRealComputeUs: number;
  stageTimings: StageTimingMetric[];
  steps: SimulationStep[];
}
