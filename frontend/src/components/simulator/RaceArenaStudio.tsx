"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Loader2, Server, Shuffle, Swords, Trophy, Upload } from "lucide-react";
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
import { PlaybackScrubber } from "@/components/simulator/PlaybackScrubber";
import {
  RACE_ALGORITHM_OPTIONS,
  RaceViewport,
  type RaceBadgeTone,
  type RaceFinishRank,
} from "@/components/simulator/RaceViewport";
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

interface RaceLaneRun {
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
): RaceLaneRun {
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

function formatEdgePill(
  leftVal: number,
  rightVal: number,
  leftName: string,
  rightName: string,
  unit: string,
  isMirror: boolean
): { text: string; tone: "left" | "right" | "tie" } {
  if (isMirror || Math.abs(leftVal - rightVal) < 0.05) {
    return { text: "Tie", tone: "tie" };
  }
  const leftBetter = leftVal < rightVal;
  const winner = leftBetter ? leftName : rightName;
  const low = Math.min(leftVal, rightVal);
  const high = Math.max(leftVal, rightVal);
  if (low > 0 && high / low >= 1.2) {
    return {
      text: `${winner} · ${(high / low).toFixed(1)}× less ${unit}`,
      tone: leftBetter ? "left" : "right",
    };
  }
  const diff = high - low;
  const formattedDiff = Number.isInteger(diff) ? String(diff) : diff.toFixed(1);
  return {
    text: `${winner} · −${formattedDiff} ${unit}`,
    tone: leftBetter ? "left" : "right",
  };
}

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

/**
 * Side-by-Side Algorithm Race Arena (/arena) in AlgoVerse's calm matte editorial style.
 */
export function RaceArenaStudio() {
  const isClient = useIsClient();
  const defaultScenario = RACE_SCENARIOS[0];
  const [items, setItems] = useState<DataItem[]>(() => defaultScenario.items.slice());
  const [dataType, setDataType] = useState<DataValueType>(defaultScenario.dataType);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(defaultScenario.id);
  const [leftAlgo, setLeftAlgo] = useState<RaceAlgorithmId>("quicksort-hoare");
  const [rightAlgo, setRightAlgo] = useState<RaceAlgorithmId>("heapsort");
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

  const leftRun = useMemo(
    () => runRaceAlgorithm(leftAlgo, items, dataType),
    [leftAlgo, items, dataType]
  );
  const rightRun = useMemo(
    () => runRaceAlgorithm(rightAlgo, items, dataType),
    [rightAlgo, items, dataType]
  );

  const combinedSteps = useMemo<SimulationStep[]>(() => {
    const leftSteps = leftRun.steps;
    const rightSteps = rightRun.steps;
    const len = Math.max(leftSteps.length, rightSteps.length);
    if (len === 0) return [];

    const timeline: SimulationStep[] = [];
    for (let idx = 0; idx < len; idx++) {
      const lStep = leftSteps[idx];
      const rStep = rightSteps[idx];
      const chosen =
        lStep && rStep
          ? operationPriority(lStep.operation) >= operationPriority(rStep.operation)
            ? lStep
            : rStep
          : lStep ?? rStep;

      timeline.push({
        ...chosen,
        stepIndex: idx,
        operation: normalizeOperationForScrubber(chosen.operation),
      });
    }
    return timeline;
  }, [leftRun, rightRun]);

  const leftLen = leftRun.steps.length;
  const rightLen = rightRun.steps.length;
  const totalTimelineSteps = Math.max(1, leftLen, rightLen);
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

  const leftClamped = Math.min(safeIndex, Math.max(0, leftLen - 1));
  const rightClamped = Math.min(safeIndex, Math.max(0, rightLen - 1));
  const leftFinished = items.length > 0 && leftLen > 0 && safeIndex >= leftLen - 1;
  const rightFinished = items.length > 0 && rightLen > 0 && safeIndex >= rightLen - 1;

  const isMirror = leftAlgo === rightAlgo;
  let leftFinishRank: RaceFinishRank = null;
  let rightFinishRank: RaceFinishRank = null;
  if (items.length > 0) {
    if (isMirror || leftLen === rightLen) {
      leftFinishRank = "tie";
      rightFinishRank = "tie";
    } else if (leftLen < rightLen) {
      leftFinishRank = 1;
      rightFinishRank = 2;
    } else {
      leftFinishRank = 2;
      rightFinishRank = 1;
    }
  }

  const leftLiveStep = leftRun.steps[leftClamped];
  const rightLiveStep = rightRun.steps[rightClamped];

  // Clear winner verdict naming the faster algorithm
  let verdictHeadline = "Load at least 1 key to race two algorithms.";
  if (items.length > 0) {
    if (isMirror) {
      verdictHeadline = `Mirror Match: Both lanes run ${leftRun.label} (${leftLen} steps)`;
    } else {
      const cpuDiff = Math.abs(leftRun.totalRealComputeUs - rightRun.totalRealComputeUs);
      const cpuWinner =
        cpuDiff < 0.05
          ? null
          : leftRun.totalRealComputeUs < rightRun.totalRealComputeUs
          ? leftRun
          : rightRun;
      const cpuLoser = cpuWinner === leftRun ? rightRun : leftRun;
      const stepWinner =
        leftLen === rightLen ? null : leftLen < rightLen ? leftRun : rightRun;
      const stepLow = Math.min(leftLen, rightLen);
      const stepHigh = Math.max(leftLen, rightLen);

      if (!isClient) {
        if (stepWinner) {
          verdictHeadline = `Faster Finish: ${stepWinner.label} finishes in ${stepLow} steps vs ${stepHigh} steps`;
        } else {
          verdictHeadline = `Comparing ${leftRun.label} vs ${rightRun.label} (${leftLen} steps)`;
        }
      } else if (cpuWinner && stepWinner && cpuWinner.algorithm === stepWinner.algorithm) {
        const speedup = (
          cpuLoser.totalRealComputeUs / Math.max(0.1, cpuWinner.totalRealComputeUs)
        ).toFixed(1);
        verdictHeadline = `Faster Algorithm: ${cpuWinner.label} (${speedup}× faster real compute · finished #1 in ${stepLow} vs ${stepHigh} steps)`;
      } else if (cpuWinner && stepWinner) {
        const speedup = (
          cpuLoser.totalRealComputeUs / Math.max(0.1, cpuWinner.totalRealComputeUs)
        ).toFixed(1);
        verdictHeadline = `Faster Real Compute: ${cpuWinner.label} (${speedup}× faster CPU time) · Finished #1 First: ${stepWinner.label} (${stepLow} vs ${stepHigh} steps)`;
      } else if (cpuWinner) {
        const speedup = (
          cpuLoser.totalRealComputeUs / Math.max(0.1, cpuWinner.totalRealComputeUs)
        ).toFixed(1);
        verdictHeadline = `Faster Algorithm: ${cpuWinner.label} (${speedup}× faster real compute · tied at ${leftLen} steps)`;
      } else if (stepWinner) {
        verdictHeadline = `Faster Finish: ${stepWinner.label} finished #1 (${stepLow} vs ${stepHigh} steps · real compute tied)`;
      } else {
        verdictHeadline = `Dead Heat: ${leftRun.label} and ${rightRun.label} tied at ${leftLen} steps`;
      }
    }
  }

  const stepsEdge = formatEdgePill(
    leftLen,
    rightLen,
    leftRun.shortLabel,
    rightRun.shortLabel,
    "steps",
    isMirror
  );
  const compsEdge = formatEdgePill(
    leftRun.finalComparisons,
    rightRun.finalComparisons,
    leftRun.shortLabel,
    rightRun.shortLabel,
    "cmps",
    isMirror
  );
  const swapsEdge = formatEdgePill(
    leftRun.finalSwaps,
    rightRun.finalSwaps,
    leftRun.shortLabel,
    rightRun.shortLabel,
    "swaps",
    isMirror
  );
  const cpuEdge = formatEdgePill(
    leftRun.totalRealComputeUs,
    rightRun.totalRealComputeUs,
    leftRun.shortLabel,
    rightRun.shortLabel,
    "µs",
    isMirror
  );

  return (
    <div className="min-h-screen bg-[#07090d] pt-24 pb-16">
      <div className="mx-auto max-w-[1360px] space-y-4 px-4 sm:px-6">
        {/* Header Row */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/8 pb-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Algorithm Race Arena
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/5 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-300">
                <Swords className="h-3 w-3 text-[#e6b333]" />
                {items.length} {dataType === "string" ? "strings" : "keys"} · Synchronized Race
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Race two sorting algorithms side by side on the exact same dataset — spot O(n²) traps, then shuffle and watch Quick Sort recover.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

        {/* Dual Synchronized Race Lanes — side-by-side from md (768px) upward */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <RaceViewport
            laneId="race-left"
            laneLabel="Lane A"
            algorithm={leftAlgo}
            onAlgorithmChange={(next) => {
              setIsPlaying(false);
              setCurrentIndex(0);
              setLeftAlgo(next);
            }}
            steps={leftRun.steps}
            clampedIndex={leftClamped}
            dataType={dataType}
            badgeLabel={leftRun.badgeLabel}
            badgeTone={leftRun.badgeTone}
            isFinished={leftFinished}
            finishRank={leftFinishRank}
            isClient={isClient}
          />

          <RaceViewport
            laneId="race-right"
            laneLabel="Lane B"
            algorithm={rightAlgo}
            onAlgorithmChange={(next) => {
              setIsPlaying(false);
              setCurrentIndex(0);
              setRightAlgo(next);
            }}
            steps={rightRun.steps}
            clampedIndex={rightClamped}
            dataType={dataType}
            badgeLabel={rightRun.badgeLabel}
            badgeTone={rightRun.badgeTone}
            isFinished={rightFinished}
            finishRank={rightFinishRank}
            isClient={isClient}
          />
        </div>

        {/* Calm Matte Color Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#0e1117] px-4 py-2 font-mono text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#ebe2be]" /> Unsorted
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#e6b333]" /> Active / Pivot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#d95f43]" /> Comparing
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#9c7ab8]" /> Swapping
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#38b2ac]" /> Sorted / Finished
            </span>
          </div>
          <span className="text-slate-500">
            Ticks: <span className="text-[#4fd1c5]">i</span> / <span className="text-[#d95f43]">j</span> pointers
          </span>
        </div>

        {/* Synchronized Playback Scrubber */}
        <PlaybackScrubber
          steps={combinedSteps}
          currentIndex={safeIndex}
          isPlaying={isPlaying}
          speedMs={speedMs}
          onSeek={(idx) => {
            setIsPlaying(false);
            setCurrentIndex(idx);
          }}
          onTogglePlay={handleTogglePlay}
          onSpeedChange={setSpeedMs}
        />

        {/* Head-to-Head Scoreboard */}
        <section
          aria-label="Head-to-Head Scoreboard"
          className="overflow-hidden rounded-xl border border-white/10 bg-[#0e1117]"
        >
          <div className="flex flex-col justify-between gap-2 border-b border-white/8 bg-[#121419] px-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-[#e6b333]" />
              <h2 className="font-display text-base font-semibold tracking-tight text-white">
                Head-to-Head Scoreboard
              </h2>
              <span className="rounded border border-white/10 bg-[#17191e] px-2 py-0.5 font-mono text-[10px] text-slate-400">
                {leftFinished && rightFinished ? "Race Complete" : "Live Tally"}
              </span>
            </div>

            <div className="rounded-md border border-[#4fd1c5]/30 bg-[#4fd1c5]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#8ae6dc]">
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
                    <th className="px-4 py-2.5 font-medium text-[#ebe2be]">
                      Lane A · {leftRun.label}
                    </th>
                    <th className="px-4 py-2.5 font-medium text-[#ebe2be]">
                      Lane B · {rightRun.label}
                    </th>
                    <th className="px-4 py-2.5 font-medium">Advantage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  <tr>
                    <td className="px-4 py-3 text-slate-300">Total Steps</td>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">
                      {leftLen}{" "}
                      <span className="font-normal text-slate-500">
                        (at {leftClamped + 1})
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-white tabular-nums">
                      {rightLen}{" "}
                      <span className="font-normal text-slate-500">
                        (at {rightClamped + 1})
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          stepsEdge.tone === "tie"
                            ? "border-white/10 bg-white/5 text-slate-400"
                            : "border-[#4fd1c5]/30 bg-[#4fd1c5]/10 text-[#8ae6dc]"
                        )}
                      >
                        {stepsEdge.text}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-3 text-slate-300">Comparisons</td>
                    <td className="px-4 py-3 font-semibold text-[#ebe2be] tabular-nums">
                      {leftLiveStep?.metrics.comparisons ?? 0}{" "}
                      <span className="font-normal text-slate-500">
                        / {leftRun.finalComparisons} total
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#ebe2be] tabular-nums">
                      {rightLiveStep?.metrics.comparisons ?? 0}{" "}
                      <span className="font-normal text-slate-500">
                        / {rightRun.finalComparisons} total
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          compsEdge.tone === "tie"
                            ? "border-white/10 bg-white/5 text-slate-400"
                            : "border-[#4fd1c5]/30 bg-[#4fd1c5]/10 text-[#8ae6dc]"
                        )}
                      >
                        {compsEdge.text}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-3 text-slate-300">Swaps</td>
                    <td className="px-4 py-3 font-semibold text-[#bfa2d6] tabular-nums">
                      {leftLiveStep?.metrics.swaps ?? 0}{" "}
                      <span className="font-normal text-slate-500">
                        / {leftRun.finalSwaps} total
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#bfa2d6] tabular-nums">
                      {rightLiveStep?.metrics.swaps ?? 0}{" "}
                      <span className="font-normal text-slate-500">
                        / {rightRun.finalSwaps} total
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          swapsEdge.tone === "tie"
                            ? "border-white/10 bg-white/5 text-slate-400"
                            : "border-[#4fd1c5]/30 bg-[#4fd1c5]/10 text-[#8ae6dc]"
                        )}
                      >
                        {swapsEdge.text}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td className="px-4 py-3 text-slate-300">Total Real Compute (µs)</td>
                    <td className="px-4 py-3 font-semibold text-[#4fd1c5] tabular-nums">
                      {isClient ? (
                        <>
                          {leftRun.totalRealComputeUs.toFixed(1)} µs{" "}
                          <span className="font-normal text-slate-500">
                            ({(leftLiveStep?.metrics.cumulativeRealUs ?? 0).toFixed(1)} µs live)
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#4fd1c5] tabular-nums">
                      {isClient ? (
                        <>
                          {rightRun.totalRealComputeUs.toFixed(1)} µs{" "}
                          <span className="font-normal text-slate-500">
                            ({(rightLiveStep?.metrics.cumulativeRealUs ?? 0).toFixed(1)} µs live)
                          </span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-block rounded border px-2 py-0.5 text-[11px]",
                          !isClient || cpuEdge.tone === "tie"
                            ? "border-white/10 bg-white/5 text-slate-400"
                            : "border-[#e6b333]/35 bg-[#e6b333]/12 text-[#f2dfab]"
                        )}
                      >
                        {isClient ? cpuEdge.text : "Measuring..."}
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
          className="overflow-hidden rounded-xl border border-white/10 bg-[#0e1117]"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-white/8 bg-[#121419] px-4 py-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Server className="h-4 w-4 text-[#4fd1c5]" />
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
                      ? "border-[#4fd1c5]/50 bg-[#122022] text-[#8ae6dc]"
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
                <code className="text-[#4fd1c5]">.\start-algoverse.ps1</code> or{" "}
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
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="n"
                        stroke="#64748b"
                        fontSize={11}
                        tickFormatter={(val) =>
                          Number(val) >= 1000
                            ? `${Math.round(Number(val) / 1000)}k`
                            : String(val)
                        }
                      />
                      <YAxis
                        stroke="#64748b"
                        fontSize={11}
                        tickFormatter={(val) => `${Number(val).toFixed(0)} ms`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0e1117",
                          borderColor: "rgba(255,255,255,0.12)",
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
                          stroke="#e6b333"
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey="heapsort_ms"
                        name="Heap Sort"
                        stroke="#4fd1c5"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="mergesort_ms"
                        name="Merge Sort"
                        stroke="#9c7ab8"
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
                          stroke="#d95f43"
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
                      colorClass: "text-[#e6b333]",
                      ms: lastPoint.quicksort_ms,
                      ops: lastPoint.quicksort_ops,
                    },
                    {
                      id: "heapsort",
                      label: "Heap Sort",
                      colorClass: "text-[#4fd1c5]",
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
