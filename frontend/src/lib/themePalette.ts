"use client";

import { useThemeStore } from "@/store/useThemeStore";

export interface StageThemePalette {
  isLight: boolean;
  stageBg: string;
  sortedAccent: string;
  sortedTextClass: string;
  sortedBadgeClass: string;
  sortedDashBorderClass: string;
  pointerPrimary: string;
  pointerPrimaryClass: string;
  pointerPrimaryBgClass: string;
  pointerSecondary: string;
  pointerSecondaryClass: string;
  pointerSecondaryBgClass: string;
  pointerPivot: string;
  pointerPivotClass: string;
  bars: {
    unsorted: string;
    active: string;
    swap: string;
    compare: string;
    sorted: string;
    left: string;
    right: string;
    outside: string;
  };
  barLabels: {
    unsorted: string;
    active: string;
    swap: string;
    compare: string;
    sorted: string;
    outside: string;
  };
  tiles: {
    active: { bg: string; text: string; border: string; ring: string };
    swap: { bg: string; text: string; border: string; ring: string };
    compare: { bg: string; text: string; border: string };
    justSorted: { bg: string; text: string; border: string; ring: string };
    sorted: { bg: string; text: string; border: string };
    left: { bg: string; text: string; border: string };
    right: { bg: string; text: string; border: string };
    outside: { bg: string; text: string; border: string };
    unsorted: { bg: string; text: string; border: string };
  };
  tree: {
    edgeActive: string;
    edgeNormal: string;
    edgeDetached: string;
    swapArc: string;
    haloActive: string;
    haloSorted: string;
    haloDashed: string;
    haloSwapDashed: string;
    indexText: string;
    indexSortedText: string;
    rangeLabel: string;
    node: {
      active: { fill: string; stroke: string; text: string };
      swap: { fill: string; stroke: string; text: string };
      compare: { fill: string; stroke: string; text: string };
      justSorted: { fill: string; stroke: string; text: string };
      sorted: { fill: string; stroke: string; text: string };
      partitioned: { fill: string; stroke: string; text: string };
      pending: { fill: string; stroke: string; text: string };
      normal: { fill: string; stroke: string; text: string };
    };
  };
  links: {
    blue: string;
    gold: string;
    coral: string;
    badgeFill: string;
    badgeStroke: string;
    emptyText: string;
  };
  chart: {
    gridStroke: string;
    axisStroke: string;
    tooltipBg: string;
    tooltipBorder: string;
    tooltipText: string;
    seriesBlue: string;
    seriesPrimary: string;
    seriesCoral: string;
    seriesViolet: string;
    seriesGold: string;
  };
  legend: {
    unsortedBg: string;
    activeBg: string;
    compareBg: string;
    swapBg: string;
    sortedBoxClass: string;
  };
}

const DARK_PALETTE: StageThemePalette = {
  isLight: false,
  stageBg: "#131720",
  sortedAccent: "#5ea4ff",
  sortedTextClass: "text-[#5ea4ff]",
  sortedBadgeClass: "border-[#5ea4ff]/40 bg-[#5ea4ff]/14 text-[#93c5fd]",
  sortedDashBorderClass: "border-[#5ea4ff]/55",
  pointerPrimary: "#5ea4ff",
  pointerPrimaryClass: "text-[#5ea4ff]",
  pointerPrimaryBgClass: "bg-[#5ea4ff]",
  pointerSecondary: "#d95f43",
  pointerSecondaryClass: "text-[#d95f43]",
  pointerSecondaryBgClass: "bg-[#d95f43]",
  pointerPivot: "#e6b333",
  pointerPivotClass: "text-[#e6b333]",
  bars: {
    unsorted: "#ebe2be",
    active: "#e6b333",
    swap: "#9c7ab8",
    compare: "#d95f43",
    sorted: "#3b82f6",
    left: "#c8d9f0",
    right: "#e6ccba",
    outside: "#2c303a",
  },
  barLabels: {
    unsorted: "text-slate-300",
    active: "text-[#e6b333] font-semibold",
    swap: "text-[#bfa2d6] font-semibold",
    compare: "text-[#f19b85] font-semibold",
    sorted: "text-[#93c5fd]",
    outside: "text-slate-500",
  },
  tiles: {
    active: {
      bg: "bg-[#e6b333]",
      text: "text-[#14161b]",
      border: "border-[#f3cf6d]",
      ring: "ring-2 ring-[#e6b333]/55 ring-offset-2 ring-offset-[#131720]",
    },
    swap: {
      bg: "bg-[#9c7ab8]",
      text: "text-[#14161b]",
      border: "border-[#bfa2d6]",
      ring: "ring-2 ring-[#9c7ab8]/50 ring-offset-2 ring-offset-[#131720]",
    },
    compare: {
      bg: "bg-[#d95f43]",
      text: "text-[#f8f5ec]",
      border: "border-[#eb846c]",
    },
    justSorted: {
      bg: "bg-[#162238]",
      text: "text-[#dbeafe]",
      border: "border-[#5ea4ff]",
      ring: "ring-2 ring-[#5ea4ff]/45 ring-offset-2 ring-offset-[#131720]",
    },
    sorted: {
      bg: "bg-[#1a2232]",
      text: "text-[#93c5fd]",
      border: "border-[#5ea4ff]/45",
    },
    left: {
      bg: "bg-[#d8e6f8]",
      text: "text-[#14161b]",
      border: "border-[#5ea4ff]/55",
    },
    right: {
      bg: "bg-[#eed8c9]",
      text: "text-[#14161b]",
      border: "border-[#d95f43]/45",
    },
    outside: {
      bg: "bg-[#252830]",
      text: "text-[#585e6c]",
      border: "border-white/6",
    },
    unsorted: {
      bg: "bg-[#ebe2be]",
      text: "text-[#14161b]",
      border: "border-[#d8cda0]",
    },
  },
  tree: {
    edgeActive: "#ebe2be",
    edgeNormal: "rgba(219, 234, 254, 0.34)",
    edgeDetached: "rgba(148, 163, 184, 0.16)",
    swapArc: "#a78bfa",
    haloActive: "#e6b333",
    haloSorted: "#5ea4ff",
    haloDashed: "rgba(219, 234, 254, 0.24)",
    haloSwapDashed: "rgba(191, 162, 214, 0.55)",
    indexText: "#7c8598",
    indexSortedText: "#556178",
    rangeLabel: "#808898",
    node: {
      active: { fill: "#242116", stroke: "#e6b333", text: "#ebe2be" },
      swap: { fill: "#9c7ab8", stroke: "#bfa2d6", text: "#14161b" },
      compare: { fill: "#d95f43", stroke: "#eb846c", text: "#f8f5ec" },
      justSorted: { fill: "#162238", stroke: "#5ea4ff", text: "#dbeafe" },
      sorted: { fill: "#1b212d", stroke: "#3b527a", text: "#93c5fd" },
      partitioned: { fill: "#9c7ab8", stroke: "#bfa2d6", text: "#14161b" },
      pending: { fill: "#d95f43", stroke: "#eb846c", text: "#f8f5ec" },
      normal: { fill: "#232834", stroke: "#cbd5e1", text: "#f1f5f9" },
    },
  },
  links: {
    blue: "#5ea4ff",
    gold: "#e6b333",
    coral: "#d95f43",
    badgeFill: "#121419",
    badgeStroke: "rgba(255,255,255,0.14)",
    emptyText: "#64748b",
  },
  chart: {
    gridStroke: "rgba(255,255,255,0.08)",
    axisStroke: "#64748b",
    tooltipBg: "#0e1117",
    tooltipBorder: "rgba(255,255,255,0.14)",
    tooltipText: "#f4f5f7",
    seriesBlue: "#5ea4ff",
    seriesPrimary: "#ebe2be",
    seriesCoral: "#d95f43",
    seriesViolet: "#a78bfa",
    seriesGold: "#e6b333",
  },
  legend: {
    unsortedBg: "bg-[#ebe2be]",
    activeBg: "bg-[#e6b333]",
    compareBg: "bg-[#d95f43]",
    swapBg: "bg-[#9c7ab8]",
    sortedBoxClass: "border border-[#5ea4ff]/70 bg-[#1a2232]",
  },
};

const LIGHT_PALETTE: StageThemePalette = {
  isLight: true,
  stageBg: "#f8fafc",
  sortedAccent: "#2563eb",
  sortedTextClass: "text-[#1d4ed8]",
  sortedBadgeClass: "border-[#2563eb]/35 bg-[#dbeafe] text-[#1e40af]",
  sortedDashBorderClass: "border-[#2563eb]/55",
  pointerPrimary: "#2563eb",
  pointerPrimaryClass: "text-[#1d4ed8]",
  pointerPrimaryBgClass: "bg-[#2563eb]",
  pointerSecondary: "#c84b31",
  pointerSecondaryClass: "text-[#b9381f]",
  pointerSecondaryBgClass: "bg-[#c84b31]",
  pointerPivot: "#b45309",
  pointerPivotClass: "text-[#b45309]",
  bars: {
    unsorted: "#c4b693",
    active: "#e09412",
    swap: "#7c58a6",
    compare: "#c84b31",
    sorted: "#2563eb",
    left: "#93c5fd",
    right: "#fdba74",
    outside: "#cbd5e1",
  },
  barLabels: {
    unsorted: "text-slate-700",
    active: "text-[#b45309] font-semibold",
    swap: "text-[#6d4596] font-semibold",
    compare: "text-[#b9381f] font-semibold",
    sorted: "text-[#1d4ed8] font-medium",
    outside: "text-slate-400",
  },
  tiles: {
    active: {
      bg: "bg-[#f59e0b]",
      text: "text-[#111827]",
      border: "border-[#b45309]",
      ring: "ring-2 ring-[#f59e0b]/45 ring-offset-2 ring-offset-[#f8fafc]",
    },
    swap: {
      bg: "bg-[#7c58a6]",
      text: "text-[#ffffff]",
      border: "border-[#5b3785]",
      ring: "ring-2 ring-[#7c58a6]/40 ring-offset-2 ring-offset-[#f8fafc]",
    },
    compare: {
      bg: "bg-[#c84b31]",
      text: "text-[#ffffff]",
      border: "border-[#9a3412]",
    },
    justSorted: {
      bg: "bg-[#2563eb]",
      text: "text-[#ffffff]",
      border: "border-[#1d4ed8]",
      ring: "ring-2 ring-[#2563eb]/40 ring-offset-2 ring-offset-[#f8fafc]",
    },
    sorted: {
      bg: "bg-[#dbeafe]",
      text: "text-[#1e3a8a]",
      border: "border-[#3b82f6]/50",
    },
    left: {
      bg: "bg-[#e0edff]",
      text: "text-[#1e3a8a]",
      border: "border-[#3b82f6]/45",
    },
    right: {
      bg: "bg-[#ffedd5]",
      text: "text-[#7c2d12]",
      border: "border-[#ea580c]/45",
    },
    outside: {
      bg: "bg-[#e2e8f0]",
      text: "text-[#64748b]",
      border: "border-slate-300",
    },
    unsorted: {
      bg: "bg-[#efe7d3]",
      text: "text-[#1e293b]",
      border: "border-[#bfb08b]",
    },
  },
  tree: {
    edgeActive: "#1e293b",
    edgeNormal: "rgba(51, 65, 85, 0.34)",
    edgeDetached: "rgba(148, 163, 184, 0.38)",
    swapArc: "#7c58a6",
    haloActive: "#d97706",
    haloSorted: "#2563eb",
    haloDashed: "rgba(51, 65, 85, 0.22)",
    haloSwapDashed: "rgba(124, 88, 166, 0.45)",
    indexText: "#475569",
    indexSortedText: "#94a3b8",
    rangeLabel: "#64748b",
    node: {
      active: { fill: "#fef3c7", stroke: "#d97706", text: "#78350f" },
      swap: { fill: "#7c58a6", stroke: "#5b3785", text: "#ffffff" },
      compare: { fill: "#c84b31", stroke: "#9a3412", text: "#ffffff" },
      justSorted: { fill: "#2563eb", stroke: "#1d4ed8", text: "#ffffff" },
      sorted: { fill: "#dbeafe", stroke: "#3b82f6", text: "#1e3a8a" },
      partitioned: { fill: "#7c58a6", stroke: "#5b3785", text: "#ffffff" },
      pending: { fill: "#c84b31", stroke: "#9a3412", text: "#ffffff" },
      normal: { fill: "#ffffff", stroke: "#64748b", text: "#0f172a" },
    },
  },
  links: {
    blue: "#2563eb",
    gold: "#b45309",
    coral: "#c84b31",
    badgeFill: "#ffffff",
    badgeStroke: "rgba(15, 23, 42, 0.16)",
    emptyText: "#64748b",
  },
  chart: {
    gridStroke: "rgba(15, 23, 42, 0.08)",
    axisStroke: "#64748b",
    tooltipBg: "#ffffff",
    tooltipBorder: "rgba(15, 23, 42, 0.14)",
    tooltipText: "#0f172a",
    seriesBlue: "#2563eb",
    seriesPrimary: "#0f172a",
    seriesCoral: "#c84b31",
    seriesViolet: "#7c58a6",
    seriesGold: "#d97706",
  },
  legend: {
    unsortedBg: "bg-[#c4b693]",
    activeBg: "bg-[#e09412]",
    compareBg: "bg-[#c84b31]",
    swapBg: "bg-[#7c58a6]",
    sortedBoxClass: "border border-[#2563eb]/70 bg-[#dbeafe]",
  },
};

export function useStageTheme(): StageThemePalette {
  const isLight = useThemeStore((s) => s.theme === "light");
  return isLight ? LIGHT_PALETTE : DARK_PALETTE;
}
