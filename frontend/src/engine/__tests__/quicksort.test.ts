import { describe, expect, it } from "vitest";
import { classifyInput, compareItems, countInversions, detectDataType } from "../classifier";
import { extractColumnItems, parseUploadedText } from "../fileParser";
import { generateQuickSortTrace, runQuickSortScalingSweep } from "../quicksort";
import { generateFisherYatesTrace } from "../shuffle";
import type { DataItem, DataValueType, PartitionScheme, PivotStrategy } from "../types";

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

describe("Quick Sort & Hoare Partitioning Engine (Dr. A. Sattar PDF Verification)", () => {
  it("satisfies Hoare partition invariant on Slide 7 sample [34, 61, 30, 65, 33, 59, 18, 10, 15, 45]", () => {
    const sample = [34, 61, 30, 65, 33, 59, 18, 10, 15, 45];
    const run = generateQuickSortTrace({
      input: sample,
      dataType: "integer",
      mode: "hoare-partition",
      pivotStrategy: "leftmost",
    });

    const lastStep = run.steps[run.steps.length - 1];
    const q = lastStep.highlights.pointers?.q;
    expect(q).toBe(5); // Matches Quick Sort PDF Page 11 (left partition A[1..5], right partition A[6..10])
    expect(multisetSignature(run.finalArray)).toBe(multisetSignature(sample));

    // Verify all keys in A[1..q] <= 34 <= all keys in A[q+1..n]
    const left = run.finalArray.slice(0, q);
    const right = run.finalArray.slice(q);
    for (const v of left) expect(Number(v)).toBeLessThanOrEqual(34);
    for (const v of right) expect(Number(v)).toBeGreaterThanOrEqual(34);
  });

  it("sorts correctly across ALL 5 pivot strategies and BOTH Hoare & Lomuto schemes without infinite recursion", () => {
    const strategies: PivotStrategy[] = ["leftmost", "rightmost", "middle", "random", "median3"];
    const schemes: PartitionScheme[] = ["hoare", "lomuto"];
    const edgeArrays: number[][] = [
      [34, 61, 30, 65, 33, 59, 18, 10, 15, 45],
      [10, 20, 30, 40, 50, 60, 70, 80, 90], // Presorted (PDF Page 21)
      [90, 80, 70, 60, 50, 40, 30, 20, 10], // Reverse sorted (PDF Page 24)
      [7, 7, 7, 7, 7, 7],                   // All equal duplicates
      [42],                                 // Single element
      [5, 1],                               // Two elements
    ];

    for (const scheme of schemes) {
      for (const pivotStrategy of strategies) {
        for (const arr of edgeArrays) {
          const run = generateQuickSortTrace({
            input: arr,
            dataType: "integer",
            mode: "quicksort-hoare",
            scheme,
            pivotStrategy,
          });
          expect(isSorted(run.finalArray, "integer")).toBe(true);
          expect(multisetSignature(run.finalArray)).toBe(multisetSignature(arr));
          expect(run.totalRealComputeUs).toBeGreaterThan(0);
          expect(run.stageTimings.length).toBe(3);

          // Every recorded step must conserve the multiset and array length
          for (const step of run.steps) {
            expect(step.arraySnapshot.length).toBe(arr.length);
            expect(multisetSignature(step.arraySnapshot)).toBe(multisetSignature(arr));
          }
        }
      }
    }
  });

  it("sorts Strings (PDF Page 15/17 names) and Decimals accurately", () => {
    const names = ["Baqi", "Tariq", "Pervaiz", "Asif", "Rizwana", "Naveed", "Khwaja", "Hamilton", "Ali"];
    const strRun = generateQuickSortTrace({
      input: names,
      dataType: "string",
      mode: "quicksort-hoare",
    });
    expect(isSorted(strRun.finalArray, "string")).toBe(true);
    expect(strRun.finalArray[0]).toBe("Ali");
    expect(strRun.finalArray[strRun.finalArray.length - 1]).toBe("Tariq");

    const decimals = [4.82, 1.15, 9.4, 3.27, 0.78, 7.65, 2.04];
    const decRun = generateQuickSortTrace({
      input: decimals,
      dataType: "decimal",
      mode: "quicksort-hoare",
    });
    expect(isSorted(decRun.finalArray, "decimal")).toBe(true);
    expect(decRun.finalArray[0]).toBe(0.78);
    expect(decRun.finalArray[decRun.finalArray.length - 1]).toBe(9.4);
  });

  it("classifies Best Case, Average Case, and Worst-Case Scenario accurately with exact inversions", () => {
    const presorted = [10, 20, 30, 40, 50, 60, 70, 80, 90];
    expect(countInversions(presorted, "integer")).toBe(0);
    const clsPre = classifyInput(presorted, "integer", "leftmost", "hoare");
    expect(clsPre.regime).toBe("presorted");
    expect(clsPre.isWorstCaseTrap).toBe(true);
    expect(clsPre.scenarioLabel).toBe("Worst-Case Scenario");
    expect(clsPre.expectedAsymptotic).toBe("O(n²)");
    expect(clsPre.closedFormWorstOps).toBe(36); // 9 * 8 / 2

    const reverse = [90, 80, 70, 60, 50, 40, 30, 20, 10];
    expect(countInversions(reverse, "integer")).toBe(36);
    const clsRev = classifyInput(reverse, "integer", "median3", "hoare");
    expect(clsRev.regime).toBe("reverse_sorted");
    expect(clsRev.isWorstCaseTrap).toBe(false);
    expect(clsRev.scenarioLabel).toBe("Best Case");
    expect(clsRev.expectedAsymptotic).toBe("O(n log n)");

    const balanced = [50, 20, 80, 40, 70, 10, 90, 30, 60, 100];
    expect(classifyInput(balanced, "integer", "leftmost", "hoare").scenarioLabel).toBe("Best Case");

    const average = [22, 68, 14, 83, 41, 95, 19, 54, 76, 33];
    expect(classifyInput(average, "integer", "leftmost", "hoare").scenarioLabel).toBe("Average Case");
  });

  it("conserves multiset in Fisher-Yates 3D Shuffle and parses CSV/JSON columns cleanly", () => {
    const ordered = [10, 20, 30, 40, 50, 60, 70, 80, 90];
    const shuf = generateFisherYatesTrace(ordered, "integer");
    expect(multisetSignature(shuf.finalArray)).toBe(multisetSignature(ordered));
    expect(shuf.steps.length).toBeGreaterThan(ordered.length);

    const csv = "Student,Score,GPA\nAyesha,88,3.75\nTariq,95,3.92\nBaqi,74,3.21";
    const parsedCsv = parseUploadedText("students.csv", csv);
    expect(parsedCsv.columns.map((c) => c.name)).toEqual(["Student", "Score", "GPA"]);
    expect(parsedCsv.columns[0].detectedType).toBe("string");
    expect(parsedCsv.columns[1].detectedType).toBe("integer");
    expect(parsedCsv.columns[2].detectedType).toBe("decimal");
    const gpa = extractColumnItems(parsedCsv.columns[2]);
    expect(gpa.items).toEqual([3.75, 3.92, 3.21]);

    expect(detectDataType(["12", "45", "-3"])).toBe("integer");
    expect(detectDataType(["12.4", "45", "0.5"])).toBe("decimal");
    expect(detectDataType(["Baqi", "Tariq"])).toBe("string");
  });

  it("produces empirical scaling sweep points for complexity charts", () => {
    const sweep = runQuickSortScalingSweep("leftmost", "hoare", false);
    expect(sweep.length).toBe(7);
    expect(sweep[0].n).toBe(16);
    expect(sweep[sweep.length - 1].n).toBe(1024);
    expect(sweep[sweep.length - 1].measuredComparisons).toBeGreaterThan(sweep[0].measuredComparisons);
  });

  it("handles empty arrays, Lomuto pivot-prep steps, and 120-key presorted inputs cleanly", () => {
    const emptySort = generateQuickSortTrace({ input: [], dataType: "integer", mode: "quicksort-hoare" });
    expect(emptySort.steps.length).toBe(1);
    expect(emptySort.finalArray).toEqual([]);

    const emptyShuffle = generateFisherYatesTrace([], "integer");
    expect(emptyShuffle.steps.length).toBeGreaterThanOrEqual(1);
    expect(emptyShuffle.steps[0].description).not.toContain("A[0]");

    const lomutoRun = generateQuickSortTrace({
      input: [34, 61, 30, 65],
      dataType: "integer",
      mode: "quicksort-hoare",
      scheme: "lomuto",
      pivotStrategy: "leftmost",
    });
    expect(lomutoRun.steps.some((s) => s.stageLabel.startsWith("PIVOT PREP"))).toBe(true);
    expect(isSorted(lomutoRun.finalArray, "integer")).toBe(true);

    const presorted120 = Array.from({ length: 120 }, (_, i) => i + 1);
    const largeRun = generateQuickSortTrace({
      input: presorted120,
      dataType: "integer",
      mode: "quicksort-hoare",
      scheme: "hoare",
      pivotStrategy: "leftmost",
    });
    expect(isSorted(largeRun.finalArray, "integer")).toBe(true);
    expect(largeRun.inputClassification.isWorstCaseTrap).toBe(true);
    // Large arrays retain recursionTree snapshots for scalable Tree view
    expect(largeRun.steps[largeRun.steps.length - 1].recursionTree.length).toBeGreaterThan(10);
  });

  it("maintains strict elementIds bijection on every swap and emits partitionCuts to break the array", () => {
    const sample = [50, 20, 80, 40, 70, 10, 90, 30, 60, 100];
    const run = generateQuickSortTrace({
      input: sample,
      dataType: "integer",
      mode: "quicksort-hoare",
      scheme: "hoare",
      pivotStrategy: "leftmost",
    });

    for (const step of run.steps) {
      expect(step.elementIds.length).toBe(sample.length);
      expect(new Set(step.elementIds).size).toBe(sample.length);
      for (let i = 0; i < sample.length; i++) {
        const origIdx = Number(step.elementIds[i].replace("el-", ""));
        expect(step.arraySnapshot[i]).toBe(sample[origIdx]);
      }
    }

    // Mid-sort steps record active partition cut boundaries, and final step reunites array
    const sawCuts = run.steps.some((s) => (s.partitionCuts?.length ?? 0) > 0);
    expect(sawCuts).toBe(true);
    expect(run.steps[run.steps.length - 1].partitionCuts).toEqual([]);
  });
});
