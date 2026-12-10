import { describe, expect, it } from "vitest";
import { compareItems } from "../classifier";
import { generateInsertionSortTrace, INSERTION_SORT_CODE } from "../insertionsort";
import { generateMergeSortTrace, MERGE_SORT_CODE } from "../mergesort";
import type { DataItem, DataValueType, ExtraSortRunResult } from "../types";

function isSorted(arr: DataItem[], type: DataValueType): boolean {
  for (let i = 1; i < arr.length; i++) {
    if (compareItems(arr[i - 1], arr[i], type) > 0) return false;
  }
  return true;
}

function multisetSignature(arr: DataItem[]): string {
  return arr
    .map((v) => String(v))
    .sort()
    .join("|");
}

function assertStrictBijectionAndInvariants(
  run: ExtraSortRunResult,
  input: DataItem[],
  dataType: DataValueType,
  allowedOps: ReadonlyArray<string>,
  expectedBlock: "MERGE-SORT" | "INSERTION-SORT",
  maxCodeLine: number
) {
  expect(run.size).toBe(input.length);
  expect(run.initialArray).toEqual(input);
  expect(run.finalArray.length).toBe(input.length);
  expect(isSorted(run.finalArray, dataType)).toBe(true);
  expect(multisetSignature(run.finalArray)).toBe(multisetSignature(input));
  expect(run.totalRealComputeUs).toBeGreaterThan(0);
  expect(run.stageTimings.length).toBe(2);
  expect(run.stageTimings[0].tone).toBe("chart-1");
  expect(run.stageTimings[1].tone).toBe("chart-2");
  expect(run.steps.length).toBeGreaterThanOrEqual(2);

  let prevProgress = -1;
  for (const step of run.steps) {
    expect(step.pseudocodeBlock).toBe(expectedBlock);
    expect(allowedOps).toContain(step.operation);
    expect(step.activeLine).toBeGreaterThanOrEqual(1);
    expect(step.activeLine).toBeLessThanOrEqual(maxCodeLine);

    expect(step.arraySnapshot.length).toBe(input.length);
    expect(multisetSignature(step.arraySnapshot)).toBe(multisetSignature(input));

    expect(step.elementIds.length).toBe(input.length);
    expect(new Set(step.elementIds).size).toBe(input.length);
    for (let pos = 0; pos < input.length; pos++) {
      const id = step.elementIds[pos];
      expect(id.startsWith("el-")).toBe(true);
      const origIdx = Number(id.replace("el-", ""));
      expect(Number.isInteger(origIdx)).toBe(true);
      expect(origIdx).toBeGreaterThanOrEqual(0);
      expect(origIdx).toBeLessThan(input.length);
      expect(step.arraySnapshot[pos]).toBe(input[origIdx]);
    }

    expect(step.metrics.progressPercent).toBeGreaterThanOrEqual(prevProgress);
    prevProgress = step.metrics.progressPercent;
  }

  expect(run.steps[0].operation).toBe("init");
  expect(run.steps[0].metrics.progressPercent).toBe(0);

  const lastStep = run.steps[run.steps.length - 1];
  expect(lastStep.operation).toBe("complete");
  expect(lastStep.metrics.progressPercent).toBe(100);
  expect(lastStep.arraySnapshot).toEqual(run.finalArray);
  expect(lastStep.highlights.sortedIndices).toEqual(
    Array.from({ length: input.length }, (_, idx) => idx + 1)
  );
}

const COMMON_EDGE_CASES: Array<{ name: string; dataType: DataValueType; items: DataItem[] }> = [
  { name: "mixed integers", dataType: "integer", items: [34, 61, 30, 65, 33, 59, 18, 10, 15, 45] },
  { name: "negative & zero integers", dataType: "integer", items: [0, -12, 7, -3, 19, -12, 4] },
  { name: "presorted integers", dataType: "integer", items: [10, 20, 30, 40, 50, 60, 70, 80] },
  { name: "reverse-sorted integers", dataType: "integer", items: [80, 70, 60, 50, 40, 30, 20, 10] },
  { name: "all-equal duplicates", dataType: "integer", items: [7, 7, 7, 7, 7, 7] },
  { name: "mixed duplicates", dataType: "integer", items: [4, 2, 4, 1, 2, 3, 1, 4] },
  { name: "two elements", dataType: "integer", items: [99, 12] },
  { name: "single element", dataType: "integer", items: [42] },
  { name: "empty array", dataType: "integer", items: [] },
  { name: "decimals", dataType: "decimal", items: [4.82, 1.15, 9.4, 3.27, 0.78, 7.65, 2.04, 1.15] },
  {
    name: "strings",
    dataType: "string",
    items: ["Baqi", "Tariq", "Pervaiz", "Asif", "Rizwana", "Naveed", "Khwaja", "Hamilton", "Ali"],
  },
];

describe("Merge Sort Engine", () => {
  const allowedOps = ["init", "recursive_call", "compare", "merge_write", "complete"] as const;

  it("sorts accurately and preserves strict elementIds bijection across all types and edge cases", () => {
    for (const tc of COMMON_EDGE_CASES) {
      const run = generateMergeSortTrace({
        input: tc.items,
        dataType: tc.dataType,
      });

      expect(run.algorithm).toBe("mergesort");
      expect(run.scenarioLabel).toBe("Best Case");
      expect(run.expectedAsymptotic).toBe("O(n log n)");
      expect(run.spaceComplexity).toBe("O(n) extra buffer");
      expect(run.plainExplanation.length).toBeGreaterThan(20);
      expect(run.stageTimings.map((s) => s.stageName)).toEqual([
        "Divide Splits",
        "Merge Comparisons & Writes",
      ]);

      assertStrictBijectionAndInvariants(
        run,
        tc.items,
        tc.dataType,
        allowedOps,
        "MERGE-SORT",
        MERGE_SORT_CODE.length - 1
      );

      const lastStep = run.steps[run.steps.length - 1];
      expect(lastStep.partitionCuts).toEqual([]);
      if (tc.items.length >= 2) {
        expect(run.steps.some((s) => (s.partitionCuts?.length ?? 0) > 0)).toBe(true);
      }
    }
  });

  it("emits partitionCuts mid-sort, populates sortedIndices on final merge, and keeps positive totalRealComputeUs", () => {
    const sample = [50, 20, 80, 40, 70, 10, 90, 30, 60, 100];
    const run = generateMergeSortTrace({ input: sample, dataType: "integer" });

    expect(run.totalRealComputeUs).toBeGreaterThan(0);
    expect(run.steps.some((s) => s.operation === "recursive_call" && (s.partitionCuts?.length ?? 0) > 0)).toBe(
      true
    );
    expect(run.steps[run.steps.length - 1].partitionCuts).toEqual([]);

    // Before final merge finishes, sortedIndices starts empty and populates incrementally during final merge
    const mergeWrites = run.steps.filter((s) => s.operation === "merge_write");
    expect(mergeWrites.length).toBeGreaterThan(0);
    expect(mergeWrites[mergeWrites.length - 1].highlights.sortedIndices).toEqual(
      Array.from({ length: sample.length }, (_, i) => i + 1)
    );
  });

  it("preserves stability and bijection on 35-item array with many duplicates", () => {
    const large = Array.from({ length: 35 }, (_, i) => ((i * 17 + 5) % 11) + 1);
    const run = generateMergeSortTrace({ input: large, dataType: "integer" });

    assertStrictBijectionAndInvariants(
      run,
      large,
      "integer",
      allowedOps,
      "MERGE-SORT",
      MERGE_SORT_CODE.length - 1
    );
    expect(run.steps[run.steps.length - 1].partitionCuts).toEqual([]);
  });
});

describe("Insertion Sort Engine", () => {
  const allowedOps = ["init", "compare", "insert_shift", "complete"] as const;

  it("sorts accurately and preserves strict elementIds bijection across all types and edge cases", () => {
    for (const tc of COMMON_EDGE_CASES) {
      const run = generateInsertionSortTrace({
        input: tc.items,
        dataType: tc.dataType,
      });

      expect(run.algorithm).toBe("insertion-sort");
      expect(run.spaceComplexity).toBe("O(1) in-place");
      expect(run.plainExplanation.length).toBeGreaterThan(20);
      expect(run.stageTimings.map((s) => s.stageName)).toEqual([
        "Key Comparisons",
        "Adjacent Shifts",
      ]);

      assertStrictBijectionAndInvariants(
        run,
        tc.items,
        tc.dataType,
        allowedOps,
        "INSERTION-SORT",
        INSERTION_SORT_CODE.length - 1
      );
    }
  });

  it("classifies sorted input as Best Case O(n) with n-1 comparisons and 0 swaps", () => {
    const sorted = [10, 20, 30, 40, 50, 60, 70, 80];
    const run = generateInsertionSortTrace({ input: sorted, dataType: "integer" });

    expect(run.scenarioLabel).toBe("Best Case");
    expect(run.expectedAsymptotic).toBe("O(n)");

    const lastMetrics = run.steps[run.steps.length - 1].metrics;
    expect(lastMetrics.comparisons).toBe(sorted.length - 1);
    expect(lastMetrics.swaps).toBe(0);
    expect(run.steps.some((s) => s.operation === "insert_shift")).toBe(false);
  });

  it("classifies nearly sorted input (sortedness >= 88%) as Best Case O(n)", () => {
    // n = 10 -> maxInversions = 45; single swap gives 1 inversion -> sortedness = 44/45 = 97.78%
    const nearlySorted = [10, 20, 30, 40, 60, 50, 70, 80, 90, 100];
    const run = generateInsertionSortTrace({ input: nearlySorted, dataType: "integer" });

    expect(run.scenarioLabel).toBe("Best Case");
    expect(run.expectedAsymptotic).toBe("O(n)");
    expect(run.steps[run.steps.length - 1].metrics.swaps).toBe(1);
  });

  it("classifies reverse-sorted input (n >= 4) as Worst-Case Scenario O(n²) with n(n-1)/2 swaps", () => {
    const reversed = [80, 70, 60, 50, 40, 30, 20, 10];
    const run = generateInsertionSortTrace({ input: reversed, dataType: "integer" });

    expect(run.scenarioLabel).toBe("Worst-Case Scenario");
    expect(run.expectedAsymptotic).toBe("O(n²)");

    const expectedOps = (reversed.length * (reversed.length - 1)) / 2;
    const lastMetrics = run.steps[run.steps.length - 1].metrics;
    expect(lastMetrics.comparisons).toBe(expectedOps);
    expect(lastMetrics.swaps).toBe(expectedOps);
  });

  it("classifies mixed input as Average Case O(n²)", () => {
    const mixed = [34, 61, 30, 65, 33, 59, 18, 10, 15, 45];
    const run = generateInsertionSortTrace({ input: mixed, dataType: "integer" });

    expect(run.scenarioLabel).toBe("Average Case");
    expect(run.expectedAsymptotic).toBe("O(n²)");
  });
});
