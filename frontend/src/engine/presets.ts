import type { DataItem, DataValueType } from "./types";

export interface DatasetPreset {
  id: string;
  label: string;
  shortTag: string;
  sourceNote: string;
  dataType: DataValueType;
  items: DataItem[];
}

/**
 * Plain-English scenario presets & authentic examples from Dr. A. Sattar's Quick Sort PDF.
 */
export const QUICKSORT_PRESETS: DatasetPreset[] = [
  {
    id: "best-case-balanced",
    label: "Best Case — Balanced Splits (10)",
    shortTag: "Best Case",
    sourceNote: "Median pivot splits evenly into balanced halves — fast O(n log n)",
    dataType: "integer",
    items: [50, 20, 80, 40, 70, 10, 90, 30, 60, 100],
  },
  {
    id: "average-case-random",
    label: "Average Case — Mixed Numbers (10)",
    shortTag: "Average Case",
    sourceNote: "Typical unsorted list — fast O(n log n) expected speed",
    dataType: "integer",
    items: [22, 68, 14, 83, 41, 95, 19, 54, 76, 33],
  },
  {
    id: "slide-21-presorted-trap",
    label: "Worst-Case Scenario — Already Sorted (9)",
    shortTag: "Worst Case",
    sourceNote: "Quick Sort PDF Pages 21–23 — Already sorted triggers slow O(n²)",
    dataType: "integer",
    items: [10, 20, 30, 40, 50, 60, 70, 80, 90],
  },
  {
    id: "slide-24-reverse-trap",
    label: "Worst-Case Scenario — Reverse Order (9)",
    shortTag: "Reverse Worst",
    sourceNote: "Quick Sort PDF Pages 24–26 — Reverse sorted triggers slow O(n²)",
    dataType: "integer",
    items: [90, 80, 70, 60, 50, 40, 30, 20, 10],
  },
  {
    id: "slide-7-integers",
    label: "Textbook Slide 7 — Classic Integers (10)",
    shortTag: "Slide 7",
    sourceNote: "Quick Sort PDF Pages 7–13",
    dataType: "integer",
    items: [34, 61, 30, 65, 33, 59, 18, 10, 15, 45],
  },
  {
    id: "slide-15-strings",
    label: "Textbook Slide 15 — Names List (14)",
    shortTag: "Names (Strings)",
    sourceNote: "Quick Sort PDF Page 15",
    dataType: "string",
    items: [
      "Baqi",
      "Tariq",
      "Pervaiz",
      "Asif",
      "Rizwana",
      "Naveed",
      "Khwaja",
      "Hamilton",
      "Tirmizi",
      "Lorentz",
      "Ali",
      "Firdus",
      "Sarfraz",
      "Chohan",
    ],
  },
  {
    id: "decimals-benchmark",
    label: "Decimal Numbers (12)",
    shortTag: "Decimals",
    sourceNote: "Floating-point sorting demo",
    dataType: "decimal",
    items: [4.82, 1.15, 9.4, 3.27, 7.65, 2.04, 8.91, 5.53, 0.78, 6.19, 4.12, 7.05],
  },
  {
    id: "large-random-36",
    label: "Larger Dataset — 36 Numbers",
    shortTag: "36 Items",
    sourceNote: "Clean matte bar-chart scale mode",
    dataType: "integer",
    items: [
      68, 12, 95, 41, 27, 83, 19, 54, 76, 33, 89, 5,
      62, 48, 14, 91, 37, 72, 23, 58, 81, 9, 45, 66,
      30, 97, 17, 52, 74, 21, 86, 39, 64, 11, 79, 28,
    ],
  },
];

export type DistributionKind = "random" | "presorted" | "reverse" | "nearly_sorted" | "few_unique";

export function generateSyntheticDataset(
  size: number,
  distribution: DistributionKind,
  dataType: DataValueType
): DataItem[] {
  const n = Math.max(4, Math.min(200, Math.round(size)));

  if (dataType === "string") {
    const pool = [
      "Ada", "Alan", "Ali", "Amin", "Asif", "Awan", "Ayesha", "Aziz", "Badar", "Baqi",
      "Bose", "Chohan", "Daud", "Dijkstra", "Edward", "Einstein", "Elizabeth", "Euler",
      "Faisal", "Fatima", "Firdus", "Fouz", "Gauhar", "Gauss", "Grace", "Hamid",
      "Hamilton", "Hoare", "Iffat", "Imran", "Irum", "Jalal", "Junaid", "Kafeel",
      "Kamal", "Khalid", "Khwaja", "Knuth", "Lorentz", "Musa", "Naveed", "Nobel",
      "Noorani", "Nusrat", "Pervaiz", "Rizwana", "Saeed", "Saira", "Salam", "Sarfraz",
      "Shabbir", "Shakir", "Sharif", "Tariq", "Tirmizi", "Turing", "Usman", "Yasmeen",
      "Zahid", "Zaka",
    ];
    let items: string[] = Array.from({ length: n }, (_, i) => {
      const base = pool[i % pool.length];
      return i >= pool.length ? `${base}_${Math.floor(i / pool.length) + 1}` : base;
    });

    if (distribution === "presorted") {
      items.sort((a, b) => a.localeCompare(b));
    } else if (distribution === "reverse") {
      items.sort((a, b) => b.localeCompare(a));
    } else if (distribution === "few_unique") {
      const small = pool.slice(0, 5);
      items = Array.from({ length: n }, () => small[Math.floor(Math.random() * small.length)]);
    } else {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
      }
      if (distribution === "nearly_sorted") {
        items.sort((a, b) => a.localeCompare(b));
        const swaps = Math.max(1, Math.floor(n * 0.1));
        for (let s = 0; s < swaps; s++) {
          const idx = Math.floor(Math.random() * (n - 1));
          [items[idx], items[idx + 1]] = [items[idx + 1], items[idx]];
        }
      }
    }
    return items;
  }

  const nums: number[] = [];
  if (distribution === "presorted") {
    for (let i = 0; i < n; i++) {
      const v = Math.round(((i + 1) / n) * 95) + 4;
      nums.push(dataType === "decimal" ? Number((v + (i % 7) * 0.13).toFixed(2)) : v);
    }
  } else if (distribution === "reverse") {
    for (let i = 0; i < n; i++) {
      const v = Math.round(((n - i) / n) * 95) + 4;
      nums.push(dataType === "decimal" ? Number((v + (i % 7) * 0.11).toFixed(2)) : v);
    }
  } else if (distribution === "few_unique") {
    const buckets = dataType === "decimal" ? [12.5, 28.4, 51.2, 74.8, 91.6] : [15, 30, 50, 75, 90];
    for (let i = 0; i < n; i++) {
      nums.push(buckets[Math.floor(Math.random() * buckets.length)]);
    }
  } else if (distribution === "nearly_sorted") {
    for (let i = 0; i < n; i++) {
      const v = Math.round(((i + 1) / n) * 95) + 3;
      nums.push(dataType === "decimal" ? Number((v + Math.random() * 0.85).toFixed(2)) : v);
    }
    const perturbations = Math.max(1, Math.floor(n * 0.12));
    for (let s = 0; s < perturbations; s++) {
      const idx = Math.floor(Math.random() * (n - 1));
      [nums[idx], nums[idx + 1]] = [nums[idx + 1], nums[idx]];
    }
  } else {
    for (let i = 0; i < n; i++) {
      const v = Math.random() * 94 + 5;
      nums.push(dataType === "decimal" ? Number(v.toFixed(2)) : Math.round(v));
    }
  }

  return nums;
}
