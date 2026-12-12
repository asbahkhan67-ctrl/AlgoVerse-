"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart2,
  Focus,
  GitFork,
  Loader2,
  Maximize2,
  Server,
  Shuffle,
  Swords,
  Trophy,
  Upload,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DataInputPanel } from "@/components/simulator/DataInputPanel";
import {
  algorithmSupportsTree,
  RACE_ALGORITHM_OPTIONS,
  RaceViewport,
  type RaceBadgeTone,
  type RaceFinishRank,
  type RaceLaneViewMode,
} from "@/components/simulator/RaceViewport";
import {
  SimulatorViewportShell,
  useIsClient,
} from "@/components/simulator/SimulatorViewportShell";
import type { TreeFocusMode } from "@/components/simulator/SplitTreeDiagram";
import { generateHeapSortTrace } from "@/engine/heapsort";
import { generateInsertionSortTrace } from "@/engine/insertionsort";
import { generateMergeSortTrace } from "@/engine/mergesort";
import { QUICKSORT_PRESETS } from "@/engine/presets";
import { generateQuickSortTrace } from "@/engine/quicksort";
import { generateFisherYatesTrace } from "@/engine/shuffle";
import type {
  DataItem,
  DataValueType,
  ExtraSortRunResult,
  RaceAlgorithmId,
  SimulationStep,
  StepOperation,
} from "@/engine/types";
import {
  ApiError,
  runServerBenchmark,
  type BenchmarkDistribution,
  type ServerBenchmarkResponse,
} from "@/lib/api";
import { useStageTheme } from "@/lib/themePalette";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";

interface RaceScenario {
  id: string;
  label: string;
  hint: string;
  dataType: DataValueType;
  items: DataItem[];
}

const RACE_SCENARIOS: RaceScenario[] = [
  {
    id: "worst-sorted",
    label: "Worst-Case Showdown (Sorted)",
    hint: "Sorted input triggers Quick Sort O(n²) while Heap Sort stays O(n log n)",
    dataType: "integer",
    items: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120],
  },
  {
    id: "reverse-duel",
    label: "Reverse-Sorted Duel",
    hint: "Descending order tests Quick Sort and Insertion Sort worst cases against Heap/Merge Sort",
    dataType: "integer",
    items: [120, 110, 100, 90, 80, 70, 60, 50, 40, 30, 20, 10],
  },
  {
    id: "average-mixed",
    label: "Average Case (Mixed)",
    hint: "Unsorted mixed integers for typical O(n log n) vs O(n²) comparison",
    dataType: "integer",
    items: [48, 15, 92, 31, 74, 8, 63, 27, 85, 19, 56, 41, 99, 12],
  },
  {
    id: "nearly-sorted",
    label: "Nearly Sorted (Insertion Fast!)",
    hint: "Nearly sorted array where Insertion Sort runs in linear O(n)",
    dataType: "integer",
    items: [10, 20, 40, 30, 50, 60, 70, 90, 80, 100, 110, 120, 130, 140],
  },
  {
    id: "stress-32",
    label: "32-Item Stress Race",
    hint: "32 mixed integers comparing step counts and compute scaling",
    dataType: "integer",
    items: [
      64, 17, 93, 28, 75, 11, 88, 42,
      5, 69, 34, 97, 21, 53, 81, 14,
      47, 90, 25, 61, 8, 72, 39, 95,
      19, 57, 84, 31, 67, 12, 49, 78,
    ],
  },
];

const DEFAULT_ALGO_CYCLE: RaceAlgorithmId[] = [
  "quicksort-hoare",
  "heapsort",
  "mergesort",
  "insertion-sort",
];

const LANE_LETTERS = ["Lane A", "Lane B", "Lane C", "Lane D"] as const;

interface RaceLaneConfig {
  id: string;
  algorithm: RaceAlgorithmId;
  viewMode: RaceLaneViewMode;
  treeFocus: TreeFocusMode;
}

interface RaceLaneRun {
  id: string;
  laneLabel: string;
  config: RaceLaneConfig;
  algorithm: RaceAlgorithmId;
  label: string;
  shortLabel: string;
  steps: SimulationStep[];
  totalRealComputeUs: number;
  finalComparisons: number;
  finalSwaps: number;
  badgeLabel: string;
  badgeTone: RaceBadgeTone;
}

function getAlgoMeta(algo: RaceAlgorithmId) {
  return (
    RACE_ALGORITHM_OPTIONS.find((opt) => opt.id === algo) ?? RACE_ALGORITHM_OPTIONS[0]
  );
}

function mapExtraSortBadge(result: ExtraSortRunResult): {
  badgeLabel: string;
  badgeTone: RaceBadgeTone;
} {
  if (result.algorithm === "mergesort") {
    return {
      badgeLabel: `Guaranteed · ${result.expectedAsymptotic}`,
      badgeTone: "guaranteed",
    };
  }
  const isLinear =
    result.expectedAsymptotic === "O(n)" || result.expectedAsymptotic === "Θ(n)";
  if (result.scenarioLabel === "Best Case" || isLinear) {
    return {
      badgeLabel: `Best Case · ${result.expectedAsymptotic}`,
      badgeTone: "best",
    };
  }
  if (result.scenarioLabel === "Worst-Case Scenario") {
    return {
      badgeLabel: `Worst-Case · ${result.expectedAsymptotic}`,
      badgeTone: "worst",
    };
  }
  return {
    badgeLabel: `Average · ${result.expectedAsymptotic}`,
    badgeTone: result.expectedAsymptotic.includes("n²") ? "worst" : "average",
  };
}

function runRaceAlgorithm(
  algorithm: RaceAlgorithmId,
  items: DataItem[],
  dataType: DataValueType
): Omit<RaceLaneRun, "id" | "laneLabel" | "config"> {
  const meta = getAlgoMeta(algorithm);

  if (algorithm === "quicksort-hoare") {
    const res = generateQuickSortTrace({
      input: items,
      dataType,
      mode: "quicksort-hoare",
      scheme: "hoare",
      pivotStrategy: "leftmost",
    });
    const last = res.steps[res.steps.length - 1];
    const cls = res.inputClassification;
    const badgeTone: RaceBadgeTone =
      cls.scenarioLabel === "Worst-Case Scenario"
        ? "worst"
        : cls.scenarioLabel === "Best Case"
        ? "best"
        : "average";
    const badgeLabel =
      cls.scenarioLabel === "Worst-Case Scenario"
        ? `Worst-Case · ${cls.expectedAsymptotic}`
        : cls.scenarioLabel === "Best Case"
        ? `Best Case · ${cls.expectedAsymptotic}`
        : `Average · ${cls.expectedAsymptotic}`;

    return {
      algorithm,
      label: meta.label,
      shortLabel: meta.shortLabel,
      steps: res.steps,
      totalRealComputeUs: res.totalRealComputeUs,
      finalComparisons: last?.metrics.comparisons ?? 0,
      finalSwaps: last?.metrics.swaps ?? 0,
      badgeLabel,
      badgeTone,
    };
  }

  if (algorithm === "heapsort") {
    const res = generateHeapSortTrace({
      input: items,
      dataType,
      order: "max",
      mode: "heapsort",
    });
    const last = res.steps[res.steps.length - 1];
    return {
      algorithm,
      label: meta.label,
      shortLabel: meta.shortLabel,
      steps: res.steps,
      totalRealComputeUs: res.totalRealComputeUs,
      finalComparisons: last?.metrics.comparisons ?? 0,
      finalSwaps: last?.metrics.swaps ?? 0,
      badgeLabel: "Guaranteed · O(n log n)",
      badgeTone: "guaranteed",
    };
  }

  const extraRes =
    algorithm === "mergesort"
      ? generateMergeSortTrace({ input: items, dataType })
      : generateInsertionSortTrace({ input: items, dataType });

  const last = extraRes.steps[extraRes.steps.length - 1];
  const badge = mapExtraSortBadge(extraRes);

  return {
    algorithm,
    label: meta.label,
    shortLabel: meta.shortLabel,
    steps: extraRes.steps,
    totalRealComputeUs: extraRes.totalRealComputeUs,
    finalComparisons: last?.metrics.comparisons ?? 0,
    finalSwaps: last?.metrics.swaps ?? 0,
    badgeLabel: badge.badgeLabel,
    badgeTone: badge.badgeTone,
  };
}

function normalizeOperationForScrubber(op: StepOperation): StepOperation {
  if (op === "merge_write" || op === "insert_shift") return "swap";
  return op;
}

function operationPriority(op: StepOperation): number {
  switch (op) {
    case "complete":
      return 6;
    case "swap":
    case "heapify_swap":
    case "shuffle_swap":
    case "merge_write":
    case "insert_shift":
      return 5;
    case "partition_complete":
    case "heap_detach":
      return 4;
    case "pivot_select":
    case "heapify_start":
    case "heap_insert":
      return 3;
    case "compare":
    case "pointer_move":
    case "heapify_compare":
      return 2;
    default:
      return 1;
  }
}

function computeMetricLeader(
  runs: RaceLaneRun[],
  getValue: (run: RaceLaneRun) => number,
  unit: string,
  allMirror: boolean
): { text: string; isTie: boolean } {
  if (runs.length === 0 || allMirror) {
    return { text: "Tie", isTie: true };
  }
  const scored = runs.map((r) => ({ run: r, val: getValue(r) }));
  scored.sort((a, b) => a.val - b.val);
  const best = scored[0];
  const second = scored[1];
  if (!second || Math.abs(second.val - best.val) < 0.05) {
    return { text: "Tie", isTie: true };
  }
  if (best.val > 0 && second.val / best.val >= 1.2) {
    return {
      text: `${best.run.shortLabel} · ${(second.val / best.val).toFixed(1)}× less ${unit}`,
      isTie: false,
    };
  }
  const diff = second.val - best.val;
  const formatted = Number.isInteger(diff) ? String(diff) : diff.toFixed(1);
  return {
    text: `${best.run.shortLabel} · −${formatted} ${unit}`,
    isTie: false,
  };
}

/**
 * Multi-Algorithm Race Arena (/arena) supporting 2 to 4 simultaneous contenders,
 * per-lane Bar/Tree views, Fullscreen + Zoom/Pan workbench, multi-column Scoreboard,
 * and 1k -> 100k Big-Data Server Benchmarks.
 */
export function RaceArenaStudio() {
  const isClient = useIsClient();
  const st = useStageTheme();
  const defaultScenario = RACE_SCENARIOS[0];
  const [items, setItems] = useState<DataItem[]>(() => defaultScenario.items.slice());
  const [dataType, setDataType] = useState<DataValueType>(defaultScenario.dataType);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(defaultScenario.id);
  const [lanes, setLanes] = useState<RaceLaneConfig[]>([
    { id: "lane-0", algorithm: "quicksort-hoare", viewMode: "bars", treeFocus: "auto" },
    { id: "lane-1", algorithm: "heapsort", viewMode: "bars", treeFocus: "auto" },
  ]);
  const [showDataDrawer, setShowDataDrawer] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(480);

  const token = useAuthStore((s) => s.token);
  const hydrated = useAuthStore((s) => s.hydrated);
  const backendOnline = useAuthStore((s) => s.backendOnline);
  const [benchmarkResult, setBenchmarkResult] = useState<ServerBenchmarkResponse | null>(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState<BenchmarkDistribution | null>(null);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);
  const [benchmarkOffline, setBenchmarkOffline] = useState(false);
  const [focusFastBench, setFocusFastBench] = useState(false);

  const handleRunServerBenchmark = useCallback(
    async (distribution: BenchmarkDistribution) => {
      setBenchmarkLoading(distribution);
      setBenchmarkError(null);
      setBenchmarkOffline(false);
      try {
        const res = await runServerBenchmark(distribution, undefined, token);
        setBenchmarkResult(res);
      } catch (err) {
        if (err instanceof ApiError && err.offline) {
          setBenchmarkOffline(true);
        } else {
          setBenchmarkError(
            err instanceof Error ? err.message : "Could not run server benchmark."
          );
        }
      } finally {
        setBenchmarkLoading(null);
      }
    },
    [token]
  );

  const laneRuns = useMemo<RaceLaneRun[]>(() => {
    return lanes.map((cfg, idx) => {
      const result = runRaceAlgorithm(cfg.algorithm, items, dataType);
      return {
        ...result,
        id: cfg.id,
        laneLabel: LANE_LETTERS[idx] ?? `Lane ${idx + 1}`,
        config: cfg,
      };
    });
  }, [lanes, items, dataType]);

  const combinedSteps = useMemo<SimulationStep[]>(() => {
    const len = laneRuns.reduce((m, r) => Math.max(m, r.steps.length), 0);
    if (len === 0) return [];

    const timeline: SimulationStep[] = [];
    for (let idx = 0; idx < len; idx++) {
      let chosen: SimulationStep | undefined;
      let bestPrio = -1;
      for (const run of laneRuns) {
        const st = run.steps[idx];
        if (!st) continue;
        const prio = operationPriority(st.operation);
        if (prio > bestPrio) {
          bestPrio = prio;
          chosen = st;
        }
      }
      if (chosen) {
        timeline.push({
          ...chosen,
          stepIndex: idx,
          operation: normalizeOperationForScrubber(chosen.operation),
        });
      }
    }
    return timeline;
  }, [laneRuns]);

  const totalTimelineSteps = Math.max(1, combinedSteps.length);
  const maxTimelineIndex = Math.max(0, totalTimelineSteps - 1);
  const safeIndex = Math.min(currentIndex, maxTimelineIndex);

  useEffect(() => {
    if (!isPlaying) return;
    if (safeIndex >= maxTimelineIndex) {
      const stopTimer = window.setTimeout(() => setIsPlaying(false), 0);
      return () => window.clearTimeout(stopTimer);
    }

    const timer = window.setTimeout(() => {
      const next = Math.min(maxTimelineIndex, safeIndex + 1);
      setCurrentIndex(next);
      if (next >= maxTimelineIndex) {
        setIsPlaying(false);
      }
    }, speedMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, safeIndex, maxTimelineIndex, speedMs]);

  const handleSetLaneCount = (targetCount: 2 | 3 | 4) => {
    setIsPlaying(false);
    setCurrentIndex(0);
    setLanes((prev) => {
      if (prev.length === targetCount) return prev;
      if (prev.length > targetCount) {
        return prev.slice(0, targetCount);
      }
      const next = prev.slice();
      const used = new Set(next.map((l) => l.algorithm));
      const allTreeOn = next.length > 0 && next.every((l) => l.viewMode === "tree" || !algorithmSupportsTree(l.algorithm));
      while (next.length < targetCount) {
        const nextAlgo =
          DEFAULT_ALGO_CYCLE.find((a) => !used.has(a)) ??
          DEFAULT_ALGO_CYCLE[next.length % DEFAULT_ALGO_CYCLE.length];
        used.add(nextAlgo);
        next.push({
          id: `lane-${next.length}-${Date.now()}`,
          algorithm: nextAlgo,
          viewMode: allTreeOn && algorithmSupportsTree(nextAlgo) ? "tree" : "bars",
          treeFocus: "auto",
        });
      }
      return next;
    });
  };

  const handleRemoveLane = (laneId: string) => {
    if (lanes.length <= 2) return;
    setIsPlaying(false);
    setCurrentIndex(0);
    setLanes((prev) => prev.filter((l) => l.id !== laneId));
  };

  const handleAllViewMode = (mode: RaceLaneViewMode) => {
    setLanes((prev) =>
      prev.map((l) => ({
        ...l,
        viewMode: mode === "tree" && algorithmSupportsTree(l.algorithm) ? "tree" : "bars",
      }))
    );
  };

  const handleAllTreeFocus = (mode: "focus" | "full") => {
    setLanes((prev) => prev.map((l) => ({ ...l, treeFocus: mode })));
  };

  const handleSelectScenario = (scenario: RaceScenario) => {
    setIsPlaying(false);
    setCurrentIndex(0);
    setItems(scenario.items.slice());
    setDataType(scenario.dataType);
    setActiveScenarioId(scenario.id);
  };

  const handleDataChange = useCallback((nextItems: DataItem[], nextType: DataValueType) => {
    setIsPlaying(false);
    setCurrentIndex(0);
    setItems(nextItems);
    setDataType(nextType);
    setActiveScenarioId(null);
  }, []);

  const handleShuffleAndReRace = useCallback(() => {
    if (items.length < 2) return;
    const shuffled = generateFisherYatesTrace(items, dataType);
    setItems(shuffled.finalArray.slice());
    setActiveScenarioId(null);
    setCurrentIndex(0);
    setIsPlaying(true);
  }, [items, dataType]);

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (safeIndex >= maxTimelineIndex) {
      setCurrentIndex(0);
    }
    setIsPlaying(true);
  }, [isPlaying, safeIndex, maxTimelineIndex]);

  // Compute rank per lane (1..4 by fewest steps, or "tie" if matched / mirror)
  const finishRanks = useMemo<RaceFinishRank[]>(() => {
    if (items.length === 0) return laneRuns.map(() => null);
    const lengths = laneRuns.map((r) => r.steps.length);
    const counts = new Map<number, number>();
    for (const l of lengths) counts.set(l, (counts.get(l) ?? 0) + 1);
    const sortedUnique = Array.from(new Set(lengths)).sort((a, b) => a - b);

    return laneRuns.map((r) => {
      if ((counts.get(r.steps.length) ?? 0) > 1 && sortedUnique.length === 1) {
        return "tie";
      }
      const rankNum = sortedUnique.indexOf(r.steps.length) + 1;
      if (rankNum >= 1 && rankNum <= 4) {
        return rankNum as 1 | 2 | 3 | 4;
      }
      return "tie";
    });
  }, [laneRuns, items.length]);

  const allMirror =
    laneRuns.length > 1 &&
    laneRuns.every((r) => r.algorithm === laneRuns[0].algorithm);
  const allFinished =
    items.length > 0 &&
    laneRuns.every((r) => r.steps.length > 0 && safeIndex >= r.steps.length - 1);

  const verdictHeadline = useMemo(() => {
    if (items.length === 0 || laneRuns.length === 0) {
      return "Load at least 1 key to race algorithms.";
    }
    if (allMirror) {
      return `Mirror Match: All ${laneRuns.length} lanes run ${laneRuns[0].label} (${laneRuns[0].steps.length} steps)`;
    }
    const bySteps = laneRuns.slice().sort((a, b) => a.steps.length - b.steps.length);
    const stepWinner = bySteps[0];
    const stepSecond = bySteps[1];

    if (!isClient) {
      return `Fastest Finish: ${stepWinner.label} (${stepWinner.steps.length} steps)`;
    }

    const byCpu = laneRuns
      .slice()
      .sort((a, b) => a.totalRealComputeUs - b.totalRealComputeUs);
    const cpuWinner = byCpu[0];
    const cpuSlowest = byCpu[byCpu.length - 1];
    const speedup = (
      cpuSlowest.totalRealComputeUs / Math.max(0.1, cpuWinner.totalRealComputeUs)
    ).toFixed(1);

    if (cpuWinner.id === stepWinner.id && stepSecond) {
      return `Fastest Algorithm: ${cpuWinner.label} (${speedup}× faster than ${cpuSlowest.shortLabel} · finished #1 in ${stepWinner.steps.length} steps)`;
    }
    return `Fastest CPU: ${cpuWinner.label} (${cpuWinner.totalRealComputeUs.toFixed(1)} µs) · Finished #1 First: ${stepWinner.label} (${stepWinner.steps.length} steps)`;
  }, [items.length, laneRuns, allMirror, isClient]);

  const stepsLeader = computeMetricLeader(
    laneRuns,
    (r) => r.steps.length,
    "steps",
    allMirror
  );
  const compsLeader = computeMetricLeader(
    laneRuns,
    (r) => r.finalComparisons,
    "cmps",
    allMirror
  );
  const swapsLeader = computeMetricLeader(
    laneRuns,
    (r) => r.finalSwaps,
    "swaps",
    allMirror
  );
  const cpuLeader = computeMetricLeader(
    laneRuns,
    (r) => r.totalRealComputeUs,
    "µs",
    allMirror
  );

  const treeCapableLanes = lanes.filter((l) => algorithmSupportsTree(l.algorithm));
  const anyTreeActive = treeCapableLanes.some((l) => l.viewMode === "tree");
  const isLargeN = items.length > 15;
  const anyFocusActive = treeCapableLanes.some(
    (l) => l.treeFocus === "focus" || (l.treeFocus === "auto" && isLargeN)
  );

  const allBarsTreesToggle = (
    <div className="inline-flex rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
      <button
        type="button"
        onClick={() => handleAllViewMode("bars")}
        className={cn(
          "inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2.5 transition-colors",
          !anyTreeActive
            ? "bg-[#ebe2be] font-semibold text-[#14161b]"
            : "text-slate-400 hover:text-white"
        )}
      >
        <BarChart2 className="h-3 w-3" />
        All Bars
      </button>
      <button
        type="button"
        disabled={treeCapableLanes.length === 0}
        onClick={() => handleAllViewMode("tree")}
        title="Switch Quick Sort, Heap Sort, and Merge Sort lanes to Tree view"
        className={cn(
          "inline-flex h-7 items-center gap-1 rounded px-2.5 transition-colors",
          treeCapableLanes.length === 0
            ? "cursor-not-allowed text-slate-600"
            : anyTreeActive
            ? "cursor-pointer bg-[#ebe2be] font-semibold text-[#14161b]"
            : "cursor-pointer text-slate-400 hover:text-white"
        )}
      >
        <GitFork className="h-3 w-3" />
        All Trees
      </button>
    </div>
  );

  const laneCountControls = (
    <div className="inline-flex rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
      {([2, 3, 4] as const).map((cnt) => (
        <button
          key={cnt}
          type="button"
          onClick={() => handleSetLaneCount(cnt)}
          className={cn(
            "inline-flex h-7 cursor-pointer items-center rounded px-2.5 transition-colors",
            lanes.length === cnt
              ? "bg-[#ebe2be] font-semibold text-[#14161b]"
              : "text-slate-400 hover:text-white"
          )}
        >
          {cnt} Lanes
        </button>
      ))}
    </div>
  );

  const fullscreenBottomLeftControls = (
    <>
      {allBarsTreesToggle}
      {anyTreeActive && (
        <div className="inline-flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0c0e12] p-0.5 font-mono text-[11px]">
          <button
            type="button"
            disabled={!isLargeN}
            onClick={() => handleAllTreeFocus("focus")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded px-2 transition-colors",
              !isLargeN
                ? "cursor-not-allowed text-slate-600"
                : anyFocusActive
                ? "cursor-pointer bg-[#ebe2be] font-semibold text-[#14161b]"
                : "cursor-pointer text-slate-400 hover:text-white"
            )}
          >
            <Focus className="h-3 w-3" />
            Focus
          </button>
          <button
            type="button"
            disabled={!isLargeN}
            onClick={() => handleAllTreeFocus("full")}
            className={cn(
              "inline-flex h-7 items-center gap-1 rounded px-2 transition-colors",
              !isLargeN
                ? "cursor-not-allowed text-slate-600"
                : !anyFocusActive
                ? "cursor-pointer bg-[#ebe2be] font-semibold text-[#14161b]"
                : "cursor-pointer text-slate-400 hover:text-white"
            )}
          >
            <Maximize2 className="h-3 w-3" />
            Full Tree
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-transparent pt-24 pb-16">
      <div className="mx-auto max-w-[1400px] space-y-4 px-4 sm:px-6">
        {/* Header Row */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Algorithm Race Arena
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-300">
                <Swords className="h-3 w-3 text-[#e6b333]" />
                {items.length} {dataType === "string" ? "strings" : "keys"} · {lanes.length} Contenders
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Race 2 to 4 sorting algorithms side by side in Bars or Tree view — spot O(n²) traps, then shuffle and watch Quick Sort recover.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {laneCountControls}

            <button
              type="button"
              disabled={items.length < 2}
              onClick={handleShuffleAndReRace}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[#e6b333] px-4 text-xs font-semibold text-[#14161b] transition-colors hover:bg-[#eec251] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Shuffle &amp; Re-Race
            </button>

            <button
              type="button"
              onClick={() => setShowDataDrawer((v) => !v)}
              aria-expanded={showDataDrawer}
              className={cn(
                "inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors",
                showDataDrawer
                  ? "border-[#ebe2be]/50 bg-[#ebe2be] text-[#14161b]"
                  : "border-white/14 bg-[#0e1219] text-slate-200 hover:border-white/30 hover:text-white"
              )}
            >
              <Upload className="h-3.5 w-3.5" />
              {showDataDrawer ? "Hide Data Panel" : "Edit / Upload Data"}
            </button>
          </div>
        </div>

        {/* One-Click Scenario Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-mono text-[11px] text-slate-500">Scenario:</span>
          {RACE_SCENARIOS.map((sc) => {
            const selected = activeScenarioId === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                title={sc.hint}
                onClick={() => handleSelectScenario(sc)}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  selected
                    ? "border-white/35 bg-[#1b202b] text-white"
                    : "border-white/10 bg-[#0d1016] text-slate-400 hover:border-white/25 hover:text-slate-100"
                )}
              >
                {sc.label}
              </button>
            );
          })}
        </div>

        {/* Collapsible Edit / Upload Data Drawer */}
        {showDataDrawer && (
          <DataInputPanel
            items={items}
            dataType={dataType}
            presets={QUICKSORT_PRESETS}
            onChangeData={handleDataChange}
            onTriggerShuffle={handleShuffleAndReRace}
            onResetRun={() => {
              setIsPlaying(false);
              setCurrentIndex(0);
            }}
            onClose={() => setShowDataDrawer(false)}
          />
        )}

        {/* Race Arena Workbench inside Fullscreen + Zoom/Pan Shell */}
        <SimulatorViewportShell
          title="Algorithm Race Arena"
          stageLabel={`${lanes.length} Contenders · Step ${safeIndex + 1} of ${totalTimelineSteps}`}
          stepDescription={verdictHeadline}
          headerControls={allBarsTreesToggle}
          fullscreenBottomLeftControls={fullscreenBottomLeftControls}
          normalBodyHeightClass="h-auto"
          enableZoomPan
          playbackProps={{
            steps: combinedSteps,
            currentIndex: safeIndex,
            isPlaying,
            speedMs,
            onSeek: (idx) => {
              setIsPlaying(false);
              setCurrentIndex(idx);
            },
            onTogglePlay: handleTogglePlay,
            onSpeedChange: setSpeedMs,
          }}
        >
          {({ isFullscreen, zoom, resetSignal }) => (
            <div className="space-y-3 p-3 sm:p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {laneRuns.map((run, idx) => {
                  const clamped = Math.min(safeIndex, Math.max(0, run.steps.length - 1));
                  const finished =
                    items.length > 0 && run.steps.length > 0 && safeIndex >= run.steps.length - 1;
                  return (
                    <RaceViewport
                      key={run.id}
                      laneId={run.id}
                      laneLabel={run.laneLabel}
                      algorithm={run.algorithm}
                      onAlgorithmChange={(nextAlgo) => {
                        setIsPlaying(false);
                        setCurrentIndex(0);
                        setLanes((prev) =>
                          prev.map((l) =>
                            l.id === run.id
                              ? {
                                  ...l,
                                  algorithm: nextAlgo,
                                  viewMode:
                                    l.viewMode === "tree" && !algorithmSupportsTree(nextAlgo)
                                      ? "bars"
                                      : l.viewMode,
                                }
                              : l
                          )
                        );
                      }}
                      viewMode={run.config.viewMode}
                      onViewModeChange={(nextMode) =>
                        setLanes((prev) =>
                          prev.map((l) => (l.id === run.id ? { ...l, viewMode: nextMode } : l))
                        )
                      }
                      treeFocus={run.config.treeFocus}
                      onTreeFocusChange={(nextFocus) =>
                        setLanes((prev) =>
                          prev.map((l) => (l.id === run.id ? { ...l, treeFocus: nextFocus } : l))
                        )
                      }
                      steps={run.steps}
                      clampedIndex={clamped}
                      dataType={dataType}
                      badgeLabel={run.badgeLabel}
                      badgeTone={run.badgeTone}
                      isFinished={finished}
                      finishRank={finishRanks[idx] ?? null}
                      isClient={isClient}
                      canRemove={lanes.length > 2}
                      onRemove={() => handleRemoveLane(run.id)}
                      hideTreeControls={isFullscreen}
                      zoom={zoom}
                      resetSignal={resetSignal}
                    />
                  );
                })}
              </div>

              {/* Calm Matte Color Legend */}
              <div className="glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2 font-mono text-[11px] text-slate-400">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.unsortedBg)} /> Unsorted
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.activeBg)} /> Active / Pivot
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.compareBg)} /> Comparing
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.swapBg)} /> Swapping
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2.5 w-2.5 rounded-[2px]", st.legend.sortedBoxClass)} /> Sorted / Finished
                  </span>
                </div>
                <span className="text-slate-500">
                  Ticks: <span className={st.pointerPrimaryClass}>i</span> /{" "}
                  <span className={st.pointerSecondaryClass}>j</span> pointers
                </span>
              </div>
            </div>
          )}
        </SimulatorViewportShell>

        {/* Dynamic Multi-Column Scoreboard */}
        <section
          aria-label="Head-to-Head Scoreboard"
          className="glass-panel overflow-hidden rounded-xl"
        >
          <div className="stage-header flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#e6b333]" />
              <h2 className="font-display text-base font-semibold tracking-tight text-white">
                Head-to-Head Scoreboard ({lanes.length} Lanes)
              </h2>
              <span className="rounded border border-white/10 bg-[#17191e] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                {allFinished ? "Race Complete" : "Live Tally"}
              </span>
            </div>

            <div
              className={cn(
                "rounded-md border px-2.5 py-1 font-mono text-[11px] font-medium",
                st.sortedBadgeClass
              )}
            >
              {verdictHeadline}
            </div>
          </div>

          {items.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-400">
              Add items to compare Total Steps, Comparisons, Swaps, and Real Compute time.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-white/8 bg-[#101319] text-[10px] uppercase tracking-[0.12em] text-slate-500">
                    <th className="px-4 py-2.5 font-medium">Metric</th>
                    {laneRuns.map((run) => (
                      <th key={run.id} className="px-4 py-2.5 font-medium text-[#ebe2be]">
                        {run.laneLabel} · {run.shortLabel}
                      </th>
                    ))}
                    <th className="px-4 py-2.5 font-medium">Leader</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  <tr>
                    <td className="px-4 py-3 text-slate-300">Total Steps</td>
                    {laneRuns.map((run) => {
                      const clamped = Math.min(safeIndex, Math.max(0, run.steps.length - 1));
                      return (
                        <td key={run.id} className="px-4 py-3 font-semibold text-white tabular-nums">
                          {run.steps.length}{" "}
                          <span className="font-normal text-slate-500">(at {clamped + 1})</span>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          stepsLeader.isTie ? "border-white/10 bg-white/5 text-slate-400" : st.sortedBadgeClass
                        )}
                      >
                        {stepsLeader.text}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-3 text-slate-300">Comparisons</td>
                    {laneRuns.map((run) => {
                      const clamped = Math.min(safeIndex, Math.max(0, run.steps.length - 1));
                      const live = run.steps[clamped]?.metrics.comparisons ?? 0;
                      return (
                        <td key={run.id} className="px-4 py-3 font-semibold text-[#ebe2be] tabular-nums">
                          {live}{" "}
                          <span className="font-normal text-slate-500">/ {run.finalComparisons}</span>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          compsLeader.isTie ? "border-white/10 bg-white/5 text-slate-400" : st.sortedBadgeClass
                        )}
                      >
                        {compsLeader.text}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-3 text-slate-300">Swaps / Writes</td>
                    {laneRuns.map((run) => {
                      const clamped = Math.min(safeIndex, Math.max(0, run.steps.length - 1));
                      const live = run.steps[clamped]?.metrics.swaps ?? 0;
                      return (
                        <td key={run.id} className="px-4 py-3 font-semibold text-[#bfa2d6] tabular-nums">
                          {live}{" "}
                          <span className="font-normal text-slate-500">/ {run.finalSwaps}</span>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          swapsLeader.isTie ? "border-white/10 bg-white/5 text-slate-400" : st.sortedBadgeClass
                        )}
                      >
                        {swapsLeader.text}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-3 text-slate-300">Total Real Compute (µs)</td>
                    {laneRuns.map((run) => {
                      const clamped = Math.min(safeIndex, Math.max(0, run.steps.length - 1));
                      const liveUs = run.steps[clamped]?.metrics.cumulativeRealUs ?? 0;
                      return (
                        <td key={run.id} className={cn("px-4 py-3 font-semibold tabular-nums", st.sortedTextClass)}>
                          {isClient ? (
                            <>
                              {run.totalRealComputeUs.toFixed(1)} µs{" "}
                              <span className="font-normal text-slate-500">
                                ({liveUs.toFixed(1)} µs)
                              </span>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          !isClient || cpuLeader.isTie
                            ? "border-white/10 bg-white/5 text-slate-400"
                            : "border-[#e6b333]/35 bg-[#e6b333]/12 text-[#f2dfab]"
                        )}
                      >
                        {isClient ? cpuLeader.text : "Measuring..."}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Big-Data Server Benchmark (1k -> 100k Items) */}
        <section
          aria-label="Big-Data Server Benchmark"
          className="glass-panel overflow-hidden rounded-xl"
        >
          <div className="stage-header flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Server className={cn("h-4 w-4", st.sortedTextClass)} />
                <h2 className="font-display text-base font-semibold tracking-tight text-white">
                  Big-Data Server Benchmark (1k → 100k Items)
                </h2>
                {benchmarkResult && (
                  <span className="rounded border border-white/10 bg-[#17191e] px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {benchmarkResult.distribution === "presorted"
                      ? "Already-Sorted Input"
                      : "Random Input"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Measure real Python server runtime across 1,000 to 100,000 items for all four sorting algorithms.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={benchmarkLoading !== null}
                onClick={() => void handleRunServerBenchmark("random")}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                  benchmarkResult?.distribution === "random"
                    ? "border-[#ebe2be] bg-[#ebe2be] text-[#14161b]"
                    : "border-white/14 bg-[#171b24] text-slate-200 hover:border-white/30"
                )}
              >
                {benchmarkLoading === "random" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Test 100k Random
              </button>

              <button
                type="button"
                disabled={benchmarkLoading !== null}
                onClick={() => {
                  setFocusFastBench(false);
                  void handleRunServerBenchmark("presorted");
                }}
                data-keep-white={benchmarkResult?.distribution === "presorted" ? "true" : undefined}
                className={cn(
                  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                  benchmarkResult?.distribution === "presorted"
                    ? "border-[#d95f43] bg-[#d95f43] text-white"
                    : "border-[#d95f43]/40 bg-[#231514] text-[#f19b85] hover:border-[#d95f43]"
                )}
              >
                {benchmarkLoading === "presorted" && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Test Already-Sorted
              </button>

              {benchmarkResult && (
                <button
                  type="button"
                  onClick={() => setFocusFastBench((v) => !v)}
                  className={cn(
                    "inline-flex h-9 cursor-pointer items-center rounded-lg border px-3 font-mono text-[11px] font-medium transition-colors",
                    focusFastBench
                      ? st.sortedBadgeClass
                      : "border-white/12 bg-[#141821] text-slate-300 hover:border-white/25 hover:text-white"
                  )}
                >
                  {focusFastBench ? "Show All (incl. O(n²))" : "Zoom Fast Sorts"}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4 p-4">
            {(benchmarkOffline || (hydrated && !backendOnline && !benchmarkResult)) && (
              <div className="rounded-lg border border-white/10 bg-[#12151d] px-3.5 py-2.5 font-mono text-xs text-slate-300">
                Backend API (:8000) is not running — start both servers with{" "}
                <code className={st.sortedTextClass}>.\Start-AlgoVerse.bat</code> or{" "}
                <code className="text-[#ebe2be]">uvicorn app.main:app --port 8000</code>{" "}
                to run 100k benchmarks.
              </div>
            )}

            {benchmarkError && (
              <p role="alert" className="font-mono text-xs text-[#f19b85]">
                {benchmarkError}
              </p>
            )}

            {!benchmarkResult ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#0b0d12] px-4 py-8 text-center">
                <p className="text-xs text-slate-300">
                  Choose <strong className="text-white">Test 100k Random</strong> or{" "}
                  <strong className="text-white">Test Already-Sorted</strong> above to plot real server scaling curves (ms).
                </p>
              </div>
            ) : (
              <>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={benchmarkResult.points}
                      margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid stroke={st.chart.gridStroke} strokeDasharray="3 3" />
                      <XAxis
                        dataKey="n"
                        stroke={st.chart.axisStroke}
                        fontSize={11}
                        tickFormatter={(val) =>
                          Number(val) >= 1000
                            ? `${Math.round(Number(val) / 1000)}k`
                            : String(val)
                        }
                      />
                      <YAxis
                        stroke={st.chart.axisStroke}
                        fontSize={11}
                        tickFormatter={(val) => `${Number(val).toFixed(0)} ms`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: st.chart.tooltipBg,
                          borderColor: st.chart.tooltipBorder,
                          color: st.chart.tooltipText,
                          borderRadius: "8px",
                          fontSize: "11px",
                          fontFamily: "monospace",
                        }}
                        labelFormatter={(label) => `n = ${Number(label).toLocaleString()} items`}
                        formatter={(value, name) => [
                          `${Number(value).toFixed(2)} ms`,
                          String(name),
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px", fontFamily: "monospace" }} />
                      {(!focusFastBench ||
                        (benchmarkResult.distribution !== "presorted" &&
                          benchmarkResult.distribution !== "reverse")) && (
                        <Line
                          type="monotone"
                          dataKey="quicksort_ms"
                          name="Quick Sort"
                          stroke={st.chart.seriesGold}
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey="heapsort_ms"
                        name="Heap Sort"
                        stroke={st.chart.seriesBlue}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="mergesort_ms"
                        name="Merge Sort"
                        stroke={st.chart.seriesViolet}
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      {(!focusFastBench ||
                        benchmarkResult.distribution === "presorted" ||
                        benchmarkResult.distribution === "nearly_sorted") && (
                        <Line
                          type="monotone"
                          dataKey="insertionsort_ms"
                          name="Insertion Sort"
                          stroke={st.chart.seriesCoral}
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {(() => {
                  const lastPoint =
                    benchmarkResult.points[benchmarkResult.points.length - 1];
                  if (!lastPoint) return null;
                  const summaryRows = [
                    {
                      id: "quicksort",
                      label: "Quick Sort",
                      colorClass: st.pointerPivotClass,
                      ms: lastPoint.quicksort_ms,
                      ops: lastPoint.quicksort_ops,
                    },
                    {
                      id: "heapsort",
                      label: "Heap Sort",
                      colorClass: st.sortedTextClass,
                      ms: lastPoint.heapsort_ms,
                      ops: lastPoint.heapsort_ops,
                    },
                    {
                      id: "mergesort",
                      label: "Merge Sort",
                      colorClass: "text-[#bfa2d6]",
                      ms: lastPoint.mergesort_ms,
                      ops: lastPoint.mergesort_ops,
                    },
                    {
                      id: "insertionsort",
                      label: "Insertion Sort",
                      colorClass: "text-[#f19b85]",
                      ms: lastPoint.insertionsort_ms,
                      ops: lastPoint.insertionsort_ops,
                    },
                  ];
                  return (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2.5 font-mono text-xs sm:grid-cols-4">
                        {summaryRows.map((entry) => (
                          <div
                            key={entry.id}
                            className="rounded-lg border border-white/8 bg-[#14161b] p-3"
                          >
                            <div className={cn("text-[10px]", entry.colorClass)}>
                              {entry.label} @ {lastPoint.n.toLocaleString()}
                            </div>
                            <div className="mt-1 text-sm font-semibold text-white tabular-nums">
                              {entry.ms.toFixed(2)} ms
                            </div>
                            <div className="text-[10px] text-slate-500 tabular-nums">
                              {entry.ops.toLocaleString()} ops
                            </div>
                          </div>
                        ))}
                      </div>

                      {lastPoint.extrapolated_quadratic && (
                        <p className="font-mono text-[11px] text-slate-400">
                          {lastPoint.notes}
                        </p>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
