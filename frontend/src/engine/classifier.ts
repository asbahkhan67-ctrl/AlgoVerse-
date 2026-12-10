import type {
  DataItem,
  DataValueType,
  InputClassification,
  InputRegime,
  PartitionScheme,
  PivotStrategy,
  ScenarioLabel,
} from "./types";

export function compareItems(a: DataItem, b: DataItem, dataType: DataValueType): number {
  if (dataType === "string") {
    return String(a).localeCompare(String(b), undefined, { sensitivity: "base" });
  }
  const na = Number(a);
  const nb = Number(b);
  if (na < nb) return -1;
  if (na > nb) return 1;
  return 0;
}

export function detectDataType(rawTokens: string[]): DataValueType {
  const cleaned = rawTokens.map((t) => t.trim()).filter(Boolean);
  if (cleaned.length === 0) return "integer";

  let allNumeric = true;
  let hasDecimal = false;

  for (const token of cleaned) {
    if (!/^-?\d+(\.\d+)?$/.test(token)) {
      allNumeric = false;
      break;
    }
    if (token.includes(".")) {
      hasDecimal = true;
    }
  }

  if (!allNumeric) return "string";
  return hasDecimal ? "decimal" : "integer";
}

export function coerceItems(rawTokens: string[], dataType: DataValueType): DataItem[] {
  const cleaned = rawTokens.map((t) => t.trim()).filter(Boolean);
  if (dataType === "string") {
    return cleaned;
  }
  const out: DataItem[] = [];
  for (const token of cleaned) {
    const parsed = Number(token);
    if (Number.isFinite(parsed)) {
      out.push(dataType === "integer" ? Math.round(parsed) : Number(parsed.toFixed(4)));
    }
  }
  return out;
}

/**
 * Counts exact inversions via O(n log n) merge-count so even 10k-row uploads classify instantaneously.
 */
export function countInversions(items: DataItem[], dataType: DataValueType): number {
  if (items.length <= 1) return 0;
  const arr = items.slice();
  const aux = new Array<DataItem>(arr.length);

  function sortCount(lo: number, hi: number): number {
    if (lo >= hi) return 0;
    const mid = (lo + hi) >> 1;
    let inv = sortCount(lo, mid) + sortCount(mid + 1, hi);

    let i = lo;
    let j = mid + 1;
    let k = lo;

    while (i <= mid && j <= hi) {
      if (compareItems(arr[i], arr[j], dataType) <= 0) {
        aux[k++] = arr[i++];
      } else {
        aux[k++] = arr[j++];
        inv += mid - i + 1;
      }
    }
    while (i <= mid) aux[k++] = arr[i++];
    while (j <= hi) aux[k++] = arr[j++];
    for (let idx = lo; idx <= hi; idx++) arr[idx] = aux[idx];
    return inv;
  }

  return sortCount(0, arr.length - 1);
}

/**
 * Classifies input structure and computes Dr. A. Sattar's exact closed-form Quick Sort formulas
 * (Quick Sort PDF Pages 19–34).
 */
export function classifyInput(
  items: DataItem[],
  dataType: DataValueType,
  pivotStrategy: PivotStrategy = "leftmost",
  scheme: PartitionScheme = "hoare"
): InputClassification {
  const n = items.length;
  const maxInversions = n <= 1 ? 0 : (n * (n - 1)) / 2;
  const inversionCount = countInversions(items, dataType);
  const sortednessPercent =
    maxInversions === 0 ? 100 : Math.round(((maxInversions - inversionCount) / maxInversions) * 1000) / 10;

  const uniqueKeys = new Set(items.map((x) => (dataType === "string" ? String(x).toLowerCase() : String(x))));
  const duplicateRatio = n === 0 ? 0 : Math.round(((n - uniqueKeys.size) / n) * 1000) / 10;

  let regime: InputRegime = "random";
  if (n >= 4 && duplicateRatio >= 45) {
    regime = "high_duplicates";
  } else if (n >= 3 && inversionCount === 0) {
    regime = "presorted";
  } else if (n >= 3 && inversionCount === maxInversions) {
    regime = "reverse_sorted";
  } else if (n >= 4 && sortednessPercent >= 88) {
    regime = "nearly_sorted";
  }

  const lgN = n <= 1 ? 0 : Math.log2(n);
  const closedFormBestOps = n <= 1 ? 0 : Math.max(1, Math.round(n * lgN + 1));
  const closedFormAvgOps = n <= 1 ? 0 : Math.max(1, Math.round(1.386 * n * lgN - 2.846 * n));
  const closedFormWorstOps = maxInversions;

  const usesBoundaryPivot = pivotStrategy === "leftmost" || pivotStrategy === "rightmost";
  const isWorstCaseTrap =
    n >= 5 &&
    ((usesBoundaryPivot && (regime === "presorted" || regime === "reverse_sorted")) ||
      (scheme === "lomuto" && regime === "high_duplicates"));

  // Check if the initial chosen pivot lands near the true median (balanced Best-Case split)
  let pivotNearMedian = false;
  if (n >= 4 && !isWorstCaseTrap) {
    const pivotCandidate =
      pivotStrategy === "rightmost"
        ? items[n - 1]
        : pivotStrategy === "middle"
        ? items[(n - 1) >> 1]
        : items[0];
    let lessCount = 0;
    for (let k = 0; k < n; k++) {
      if (compareItems(items[k], pivotCandidate, dataType) < 0) lessCount++;
    }
    const rankFrac = lessCount / Math.max(1, n - 1);
    pivotNearMedian = rankFrac >= 0.36 && rankFrac <= 0.64;
  }

  let expectedAsymptotic = "O(n log n)";
  let activeRegimeFormula = "Average Case: 1.386 n lg n − 2.846 n";
  let scenarioLabel: ScenarioLabel = "Average Case";
  let plainExplanation =
    "Values are mixed in random order, so partitions stay reasonably balanced and sorting runs fast in O(n log n).";
  let trapWarning: string | undefined;

  if (isWorstCaseTrap) {
    expectedAsymptotic = "O(n²)";
    activeRegimeFormula = "Worst Case: n(n − 1) / 2";
    scenarioLabel = "Worst-Case Scenario";
    plainExplanation =
      regime === "presorted" || regime === "reverse_sorted"
        ? `This list is already ${regime === "presorted" ? "sorted" : "in reverse order"}, so picking the ${pivotStrategy} item splits off only 1 key at a time — slowing down to O(n²).`
        : "Many repeated values make Lomuto partitioning split unevenly — slowing down to O(n²).";
    trapWarning =
      regime === "presorted" || regime === "reverse_sorted"
        ? `Worst-Case Scenario detected: because this list is already ${regime === "presorted" ? "sorted" : "reversed"}, picking the ${pivotStrategy} pivot creates one-sided splits (O(n²)). Click Shuffle Data or switch pivot to Median of 3 to turn it back into a fast Average Case.`
        : "Worst-Case Scenario detected: repeated keys unbalance Lomuto partitions. Switch to Hoare partitioning to restore fast O(n log n) speed.";
  } else if (pivotStrategy === "median3" || pivotStrategy === "middle" || pivotNearMedian) {
    scenarioLabel = "Best Case";
    activeRegimeFormula = "Best Case: n lg n + 1";
    plainExplanation =
      "The pivot lands near the middle of the data, splitting the list into balanced halves so the tree stays short and sorting finishes fast in O(n log n).";
  }

  return {
    size: n,
    dataType,
    regime,
    scenarioLabel,
    plainExplanation,
    inversionCount,
    maxInversions,
    sortednessPercent,
    duplicateRatio,
    expectedAsymptotic,
    closedFormBestOps,
    closedFormAvgOps,
    closedFormWorstOps,
    activeRegimeFormula,
    isWorstCaseTrap,
    trapWarning,
  };
}
