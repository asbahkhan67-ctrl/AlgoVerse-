import { describe, expect, it } from "vitest";
import { compareItems } from "../classifier";
import {
  generateHeapInsertTrace,
  generateHeapSortTrace,
  isValidHeap,
  runHeapSortScalingSweep,
} from "../heapsort";
import type { DataItem, DataValueType, HeapOrder } from "../types";

function isOrdered(arr: DataItem[], type: DataValueType, order: HeapOrder): boolean {
  for (let i = 1; i < arr.length; i++) {
    const cmp = compareItems(arr[i - 1], arr[i], type);
    if (order === "max" && cmp > 0) return false; // Max-Heap sorts ascending
    if (order === "min" && cmp < 0) return false; // Min-Heap sorts descending
  }
  return true;
}

function multiset(arr: DataItem[]): string {
  return arr
    .map((v) => String(v))
    .sort()
    .join("|");
}

describe("Binary Heap Sort Engine (Dr. A. Sattar Heap Sort PDF Verification)", () => {
  it("builds a valid Max-Heap with root 25 on Textbook Slide 18 array and sorts ascending", () => {
    const slide18 = [7, 20, 10, 18, 11, 15, 14, 25, 12, 9, 16];

    const buildRun = generateHeapSortTrace({
      input: slide18,
      dataType: "integer",
      order: "max",
      mode: "build-heap",
    });

    expect(isValidHeap(buildRun.finalArray, "max", "integer")).toBe(true);
    expect(buildRun.finalArray[0]).toBe(25);
    expect(multiset(buildRun.finalArray)).toBe(multiset(slide18));

    const sortRun = generateHeapSortTrace({
      input: slide18,
      dataType: "integer",
      order: "max",
      mode: "heapsort",
    });

    expect(isOrdered(sortRun.finalArray, "integer", "max")).toBe(true);
    expect(multiset(sortRun.finalArray)).toBe(multiset(slide18));
    expect(sortRun.stageTimings.length).toBe(3);
    expect(sortRun.totalRealComputeUs).toBeGreaterThan(0);

    for (const step of sortRun.steps) {
      expect(step.arraySnapshot.length).toBe(slide18.length);
      expect(multiset(step.arraySnapshot)).toBe(multiset(slide18));
    }
  });

  it("sorts accurately in both Max-Heap (ascending) and Min-Heap (descending) across all edge cases", () => {
    const edgeCases: number[][] = [
      [3, 14, 15, 4, 1, 6, 16, 25, 30, 50],
      [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], // Presorted
      [100, 90, 80, 70, 60, 50, 40, 30, 20, 10], // Reverse sorted
      [8, 8, 8, 8, 8, 8],                        // All equal
      [42],                                      // Single element
      [],                                        // Empty
    ];

    const orders: HeapOrder[] = ["max", "min"];
    for (const order of orders) {
      for (const arr of edgeCases) {
        const run = generateHeapSortTrace({
          input: arr,
          dataType: "integer",
          order,
          mode: "heapsort",
        });
        expect(isOrdered(run.finalArray, "integer", order)).toBe(true);
        expect(multiset(run.finalArray)).toBe(multiset(arr));
      }
    }
  });

  it("performs 0 swaps during Phase 1 BUILD-HEAP on an already-valid Max-Heap (reverse sorted)", () => {
    const preHeaped = [100, 90, 80, 70, 60, 50, 40, 30, 20, 10];
    const buildRun = generateHeapSortTrace({
      input: preHeaped,
      dataType: "integer",
      order: "max",
      mode: "build-heap",
    });

    expect(isValidHeap(buildRun.finalArray, "max", "integer")).toBe(true);
    expect(buildRun.stageTimings[0].swaps).toBe(0);
  });

  it("sorts Strings and Decimals cleanly in Heap Sort", () => {
    const names = ["Tariq", "Baqi", "Ayesha", "Zaka", "Ali", "Saira", "Hamid"];
    const strRun = generateHeapSortTrace({
      input: names,
      dataType: "string",
      order: "max",
      mode: "heapsort",
    });
    expect(isOrdered(strRun.finalArray, "string", "max")).toBe(true);
    expect(strRun.finalArray[0]).toBe("Ali");
    expect(strRun.finalArray[strRun.finalArray.length - 1]).toBe("Zaka");

    const decimals = [4.5, 1.2, 9.8, 3.1, 0.4, 7.7];
    const decRun = generateHeapSortTrace({
      input: decimals,
      dataType: "decimal",
      order: "min",
      mode: "heapsort",
    });
    expect(isOrdered(decRun.finalArray, "decimal", "min")).toBe(true);
    expect(decRun.finalArray[0]).toBe(9.8);
    expect(decRun.finalArray[decRun.finalArray.length - 1]).toBe(0.4);
  });

  it("bubbles up newly inserted keys while preserving the Heap invariant (HEAP-INSERT)", () => {
    const base = [7, 20, 10, 18, 11, 15, 14, 25];
    const maxInsert = generateHeapInsertTrace({
      baseItems: base,
      newKey: 99,
      dataType: "integer",
      order: "max",
    });
    expect(isValidHeap(maxInsert.finalArray, "max", "integer")).toBe(true);
    expect(maxInsert.finalArray[0]).toBe(99);
    expect(maxInsert.finalArray.length).toBe(base.length + 1);

    const minInsert = generateHeapInsertTrace({
      baseItems: base,
      newKey: 1,
      dataType: "integer",
      order: "min",
    });
    expect(isValidHeap(minInsert.finalArray, "min", "integer")).toBe(true);
    expect(minInsert.finalArray[0]).toBe(1);
  });

  it("proves linear O(n) BUILD-HEAP and guaranteed O(n log n) HEAPSORT on scaling sweeps", () => {
    const sweepSorted = runHeapSortScalingSweep("max", true);
    expect(sweepSorted.length).toBe(7);
    const largest = sweepSorted[sweepSorted.length - 1];
    expect(largest.n).toBe(1024);
    // BUILD-HEAP comparisons must stay strictly linear (< 2 * n)
    expect(largest.buildComparisons).toBeLessThan(2 * largest.n);
    // Total comparisons on presorted n=1024 stay O(n log n) — vastly lower than QuickSort's 523,776!
    expect(largest.measuredComparisons).toBeLessThan(25000);
  });

  it("preserves exact elementIds identity mapping on every step including 47-node large heap", () => {
    const large47 = Array.from({ length: 47 }, (_, i) => ((i * 29 + 7) % 97) + 1);
    const run = generateHeapSortTrace({
      input: large47,
      dataType: "integer",
      order: "max",
      mode: "heapsort",
    });
    expect(isOrdered(run.finalArray, "integer", "max")).toBe(true);

    for (const step of run.steps) {
      expect(step.elementIds.length).toBe(large47.length);
      expect(new Set(step.elementIds).size).toBe(large47.length);
      for (let i = 0; i < large47.length; i++) {
        const origIdx = Number(step.elementIds[i].replace("el-", ""));
        expect(step.arraySnapshot[i]).toBe(large47[origIdx]);
      }
    }
  });
});
