import { describe, expect, it } from "vitest";
import { generateHeapSortTrace, HEAPSORT_PRESETS } from "../heapsort";
import { generateMergeSortTrace } from "../mergesort";
import { generateSyntheticDataset, QUICKSORT_PRESETS } from "../presets";
import { generateQuickSortTrace } from "../quicksort";
import {
  computePlanarHeapLayout,
  computePlanarSplitTreeLayout,
} from "../treeLayout";

interface Seg {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function orientation(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
  const val = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(val) < 1e-6) return 0;
  return val > 0 ? 1 : -1;
}

function properSegmentsIntersect(a: Seg, b: Seg): boolean {
  // Edges sharing an endpoint are connected parent-child/sibling edges and never count as crossings
  const sharesEndpoint =
    (Math.abs(a.x1 - b.x1) < 1e-6 && Math.abs(a.y1 - b.y1) < 1e-6) ||
    (Math.abs(a.x1 - b.x2) < 1e-6 && Math.abs(a.y1 - b.y2) < 1e-6) ||
    (Math.abs(a.x2 - b.x1) < 1e-6 && Math.abs(a.y2 - b.y1) < 1e-6) ||
    (Math.abs(a.x2 - b.x2) < 1e-6 && Math.abs(a.y2 - b.y2) < 1e-6);
  if (sharesEndpoint) return false;

  const o1 = orientation(a.x1, a.y1, a.x2, a.y2, b.x1, b.y1);
  const o2 = orientation(a.x1, a.y1, a.x2, a.y2, b.x2, b.y2);
  const o3 = orientation(b.x1, b.y1, b.x2, b.y2, a.x1, a.y1);
  const o4 = orientation(b.x1, b.y1, b.x2, b.y2, a.x2, a.y2);

  return o1 !== o2 && o3 !== o4;
}

function assertZeroEdgeCrossings(edges: Seg[]) {
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      expect(properSegmentsIntersect(edges[i], edges[j])).toBe(false);
    }
  }
}

describe("Planar Tree Layout Engine (No Crossing Focus/Full Edges)", () => {
  it("keeps canonical non-crossing coordinates on 47-node heap in both Focus and Full modes", () => {
    const preset47 = HEAPSORT_PRESETS.find((p) => p.id === "heap-slide-33-47")!;
    const run = generateHeapSortTrace({
      input: preset47.items,
      dataType: preset47.dataType,
      order: "max",
      mode: "heapsort",
    });

    const sampleSteps = [
      run.steps[0],
      run.steps[Math.floor(run.steps.length * 0.25)],
      run.steps[Math.floor(run.steps.length * 0.6)],
      run.steps[run.steps.length - 1],
    ];

    for (const step of sampleSteps) {
      const full = computePlanarHeapLayout(step, false);
      const focus = computePlanarHeapLayout(step, true);

      expect(full.nodes).toHaveLength(47);
      expect(focus.visibleCount).toBeLessThanOrEqual(47);
      expect(focus.visibleCount).toBeGreaterThan(0);

      assertZeroEdgeCrossings(full.edges);
      assertZeroEdgeCrossings(focus.edges);

      // Every focused node retains its exact canonical Full Tree coordinate
      const fullByIdx = new Map(full.nodes.map((nd) => [nd.idx1, nd]));
      for (const fNode of focus.nodes) {
        const canonical = fullByIdx.get(fNode.idx1)!;
        expect(fNode.x).toBe(canonical.x);
        expect(fNode.y).toBe(canonical.y);
      }

      // Left children strictly left of parent, right children strictly right of parent
      for (const fNode of focus.nodes) {
        if (fNode.idx1 > 1) {
          const parent = fullByIdx.get(Math.floor(fNode.idx1 / 2))!;
          if (fNode.idx1 % 2 === 0) expect(fNode.x).toBeLessThan(parent.x);
          else expect(fNode.x).toBeGreaterThan(parent.x);
        }
        expect(fNode.x).toBeGreaterThanOrEqual(focus.viewBox.x);
        expect(fNode.x).toBeLessThanOrEqual(focus.viewBox.x + focus.viewBox.width);
        expect(fNode.y).toBeGreaterThanOrEqual(focus.viewBox.y);
        expect(fNode.y).toBeLessThanOrEqual(focus.viewBox.y + focus.viewBox.height);
      }
    }
  });

  it("assigns strictly planar Split Trees for Quick Sort (36 items & skewed sorted trap)", () => {
    const preset36 = QUICKSORT_PRESETS.find((p) => p.id === "large-random-36")!;
    const qsRandom = generateQuickSortTrace({
      input: preset36.items,
      dataType: "integer",
      mode: "quicksort-hoare",
      scheme: "hoare",
      pivotStrategy: "leftmost",
    });

    const midStep = qsRandom.steps[Math.floor(qsRandom.steps.length * 0.55)];
    const full = computePlanarSplitTreeLayout(midStep.recursionTree, false);
    const focus = computePlanarSplitTreeLayout(midStep.recursionTree, true);

    assertZeroEdgeCrossings(full.edges);
    assertZeroEdgeCrossings(focus.edges);
    expect(focus.visibleNodes.length).toBeLessThanOrEqual(full.visibleNodes.length);

    const fullMap = new Map(full.positioned.map((p) => [p.node.id, p]));
    for (const p of focus.positioned) {
      const ref = fullMap.get(p.node.id)!;
      expect(p.x).toBe(ref.x);
      expect(p.y).toBe(ref.y);
      expect(p.x).toBeGreaterThanOrEqual(focus.viewBox.x);
      expect(p.x).toBeLessThanOrEqual(focus.viewBox.x + focus.viewBox.width);
    }

    const sortedItems = generateSyntheticDataset(12, "presorted", "integer");
    const qsSkewed = generateQuickSortTrace({
      input: sortedItems,
      dataType: "integer",
      mode: "quicksort-hoare",
      scheme: "hoare",
      pivotStrategy: "leftmost",
    });
    const skewedStep = qsSkewed.steps[qsSkewed.steps.length - 1];
    assertZeroEdgeCrossings(computePlanarSplitTreeLayout(skewedStep.recursionTree, false).edges);
  });

  it("assigns strictly planar Divide & Merge Trees for Merge Sort", () => {
    const data = generateSyntheticDataset(24, "random", "integer");
    const run = generateMergeSortTrace({ input: data, dataType: "integer" });
    const midStep = run.steps[Math.floor(run.steps.length * 0.5)];
    const full = computePlanarSplitTreeLayout(midStep.recursionTree, false);
    const focus = computePlanarSplitTreeLayout(midStep.recursionTree, true);

    assertZeroEdgeCrossings(full.edges);
    assertZeroEdgeCrossings(focus.edges);
    expect(full.positioned.length).toBe(midStep.recursionTree.length);
  });
});
