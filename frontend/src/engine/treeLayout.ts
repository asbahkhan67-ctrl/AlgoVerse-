import type { DataItem, RecursionNode, SimulationStep } from "./types";

export interface TreeViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PlanarHeapNode {
  idx1: number;
  itemId: string;
  val: DataItem;
  x: number;
  y: number;
}

export interface PlanarHeapEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  detached: boolean;
  highlighted: boolean;
}

export interface PlanarHeapLayout {
  nodes: PlanarHeapNode[];
  edges: PlanarHeapEdge[];
  viewBox: TreeViewBox;
  fullWidth: number;
  fullHeight: number;
  radius: number;
  swapArc: string | null;
  visibleCount: number;
}

export interface PlanarSplitNode {
  x: number;
  y: number;
  node: RecursionNode;
}

export interface PlanarSplitEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  active: boolean;
}

export interface PlanarSplitLayout {
  visibleNodes: RecursionNode[];
  positioned: PlanarSplitNode[];
  edges: PlanarSplitEdge[];
  viewBox: TreeViewBox;
  fullWidth: number;
  fullHeight: number;
  nodeRadius: number;
}

function clampViewBox(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  padX: number,
  padY: number,
  minW: number,
  minH: number,
  fullW: number,
  fullH: number
): TreeViewBox {
  const rawW = maxX - minX + padX * 2;
  const rawH = maxY - minY + padY * 2;
  const width = Math.min(fullW, Math.max(minW, rawW));
  const height = Math.min(fullH, Math.max(minH, rawH));

  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  let x = cx - width * 0.5;
  let y = cy - height * 0.5;

  if (x < 0) x = 0;
  if (x + width > fullW) x = Math.max(0, fullW - width);
  if (y < 0) y = 0;
  if (y + height > fullH) y = Math.max(0, fullH - height);

  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
    width: Number(width.toFixed(1)),
    height: Number(height.toFixed(1)),
  };
}

/**
 * Computes a mathematically planar Binary Heap layout where every node ALWAYS stays
 * at its canonical binary-tree geometric coordinate. Focus mode keeps the exact same
 * coordinates and zooms the camera viewBox smoothly onto the active subtree so edges
 * NEVER cross or distort.
 */
export function computePlanarHeapLayout(
  step: SimulationStep,
  effectiveFocus: boolean
): PlanarHeapLayout {
  const { arraySnapshot: arr, elementIds: ids, highlights } = step;
  const n = arr.length;
  const heapSize = highlights.heapSize ?? n;
  const swapPair = highlights.swapIndices;

  if (n === 0) {
    return {
      nodes: [],
      edges: [],
      viewBox: { x: 0, y: 0, width: 760, height: 180 },
      fullWidth: 760,
      fullHeight: 180,
      radius: 20,
      swapArc: null,
      visibleCount: 0,
    };
  }

  const totalLevels = Math.max(1, Math.floor(Math.log2(n)) + 1);
  const maxLvl = totalLevels - 1;
  const maxSlotsBottom = 1 << maxLvl;

  const radius =
    totalLevels >= 6
      ? 14
      : totalLevels === 5
      ? 16
      : totalLevels === 4
      ? 19
      : 21;

  const minSlotW = radius * 2 + 14;
  const fullW = Math.max(760, maxSlotsBottom * minSlotW + 64);
  const levelGap =
    totalLevels >= 6 ? 54 : totalLevels === 5 ? 58 : totalLevels === 4 ? 66 : 74;
  const topPad = 32;
  const bottomPad = 28;
  const fullH = Math.max(170, topPad + maxLvl * levelGap + bottomPad);
  const padX = totalLevels >= 5 ? 30 : 44;
  const usableW = fullW - padX * 2;

  let visibleSet: Set<number> | null = null;
  if (effectiveFocus && n > 15) {
    visibleSet = new Set<number>();
    const seedCandidates: number[] = [
      ...highlights.activeIndices,
      ...highlights.swapIndices,
      ...highlights.compareIndices,
    ];
    if (highlights.pointers?.i) seedCandidates.push(highlights.pointers.i);
    if (highlights.pointers?.j) seedCandidates.push(highlights.pointers.j);

    const focusSeeds = new Set<number>();
    for (const s of seedCandidates) {
      if (s >= 1 && s <= n) focusSeeds.add(s);
    }

    if (focusSeeds.size === 0 || (focusSeeds.size === 1 && focusSeeds.has(1))) {
      for (let k = 1; k <= Math.min(15, n); k++) {
        visibleSet.add(k);
      }
    } else {
      visibleSet.add(1);
      for (const seed of focusSeeds) {
        let cur = seed;
        while (cur >= 1) {
          visibleSet.add(cur);
          if (cur > 1) {
            const sibling = cur % 2 === 0 ? cur + 1 : cur - 1;
            if (sibling <= n) visibleSet.add(sibling);
          }
          cur = Math.floor(cur / 2);
        }
        const leftChild = seed * 2;
        const rightChild = leftChild + 1;
        if (leftChild <= n) visibleSet.add(leftChild);
        if (rightChild <= n) visibleSet.add(rightChild);
      }
    }
  }

  const posMap = new Map<number, { x: number; y: number }>();
  const nodes: PlanarHeapNode[] = [];

  for (let idx1 = 1; idx1 <= n; idx1++) {
    if (visibleSet && !visibleSet.has(idx1)) continue;
    const lvl = Math.floor(Math.log2(idx1));
    const slots = 1 << lvl;
    const offsetInLevel = idx1 - slots;
    const x = padX + ((offsetInLevel + 0.5) / slots) * usableW;
    const y = topPad + lvl * levelGap;
    posMap.set(idx1, { x, y });
    nodes.push({
      idx1,
      itemId: ids?.[idx1 - 1] ?? `el-${idx1 - 1}`,
      val: arr[idx1 - 1],
      x,
      y,
    });
  }

  const edges: PlanarHeapEdge[] = [];
  for (const nd of nodes) {
    if (nd.idx1 <= 1) continue;
    const parent1 = Math.floor(nd.idx1 / 2);
    const pPos = posMap.get(parent1);
    if (!pPos) continue;
    const detached = nd.idx1 > heapSize;
    const highlighted =
      !detached &&
      (highlights.activeIndices.includes(parent1) ||
        highlights.swapIndices.includes(parent1)) &&
      (highlights.compareIndices.includes(nd.idx1) ||
        highlights.swapIndices.includes(nd.idx1));
    edges.push({
      id: `e-${parent1}-${nd.idx1}`,
      x1: pPos.x,
      y1: pPos.y,
      x2: nd.x,
      y2: nd.y,
      detached,
      highlighted,
    });
  }

  let swapArc: string | null = null;
  if (swapPair.length === 2 && swapPair[0] !== swapPair[1]) {
    const a = posMap.get(swapPair[0]);
    const b = posMap.get(swapPair[1]);
    if (a && b) {
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const offset = Math.min(34, dist * 0.16);
      const nx = -dy / dist;
      const ny = dx / dist;
      const bendX = mx + nx * offset;
      const bendY = my + ny * offset - 10;
      swapArc = `M ${a.x} ${a.y} Q ${bendX} ${bendY} ${b.x} ${b.y}`;
    }
  }

  let viewBox: TreeViewBox = { x: 0, y: 0, width: fullW, height: fullH };
  if (visibleSet && nodes.length > 0 && nodes.length < n) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const nd of nodes) {
      if (nd.x < minX) minX = nd.x;
      if (nd.x > maxX) maxX = nd.x;
      if (nd.y < minY) minY = nd.y;
      if (nd.y > maxY) maxY = nd.y;
    }
    viewBox = clampViewBox(
      minX,
      maxX,
      minY,
      maxY,
      radius * 2.8,
      radius * 2.4,
      380,
      175,
      fullW,
      fullH
    );
  }

  return {
    nodes,
    edges,
    viewBox,
    fullWidth: fullW,
    fullHeight: fullH,
    radius,
    swapArc,
    visibleCount: nodes.length,
  };
}

/**
 * Computes a mathematically planar Split / Recursion Tree using tidy post-order DFS
 * leaf-slot assignment on the full tree so subtrees occupy strictly disjoint horizontal
 * spans and edges never cross. Focus mode zooms the viewBox around the active branch.
 */
export function computePlanarSplitTreeLayout(
  nodes: RecursionNode[],
  effectiveFocus: boolean
): PlanarSplitLayout {
  if (nodes.length === 0) {
    return {
      visibleNodes: [],
      positioned: [],
      edges: [],
      viewBox: { x: 0, y: 0, width: 760, height: 170 },
      fullWidth: 760,
      fullHeight: 170,
      nodeRadius: 20,
    };
  }

  const byId = new Map<string, RecursionNode>(nodes.map((nd) => [nd.id, nd]));
  const childrenMap = new Map<string, RecursionNode[]>();
  const roots: RecursionNode[] = [];

  for (const nd of nodes) {
    if (nd.parentId && byId.has(nd.parentId)) {
      const list = childrenMap.get(nd.parentId) ?? [];
      list.push(nd);
      childrenMap.set(nd.parentId, list);
    } else {
      roots.push(nd);
    }
  }

  for (const list of childrenMap.values()) {
    list.sort((a, b) => a.p - b.p || a.r - b.r);
  }
  roots.sort((a, b) => a.p - b.p || a.r - b.r);

  const nodeRadius =
    nodes.length > 36 ? 14 : nodes.length > 20 ? 16 : nodes.length > 12 ? 18 : 20;
  const maxDepth = nodes.reduce((m, nd) => Math.max(m, nd.depth), 0);
  const levelGap = maxDepth >= 5 ? 54 : maxDepth >= 4 ? 60 : 68;
  const slotSpacing = nodeRadius * 2 + 24;
  const topPad = 32;
  const bottomPad = 30;
  const padX = 48;

  const rawPos = new Map<string, { x: number; y: number; node: RecursionNode }>();
  let nextSlot = 0;

  const assignPositions = (nd: RecursionNode) => {
    const children = childrenMap.get(nd.id) ?? [];
    let x: number;
    if (children.length === 0) {
      x = nextSlot * slotSpacing;
      nextSlot += 1;
    } else {
      for (const child of children) {
        assignPositions(child);
      }
      const firstX = rawPos.get(children[0].id)!.x;
      const lastX = rawPos.get(children[children.length - 1].id)!.x;
      x = (firstX + lastX) * 0.5;
    }
    const y = topPad + nd.depth * levelGap;
    rawPos.set(nd.id, { x, y, node: nd });
  };

  for (const root of roots) {
    assignPositions(root);
  }

  let minRawX = Infinity;
  let maxRawX = -Infinity;
  for (const item of rawPos.values()) {
    if (item.x < minRawX) minRawX = item.x;
    if (item.x > maxRawX) maxRawX = item.x;
  }

  const rawSpan = Math.max(0, maxRawX - minRawX);
  const fullW = Math.max(760, rawSpan + padX * 2);
  const fullH = Math.max(165, topPad + maxDepth * levelGap + bottomPad);
  const shiftX = (fullW - rawSpan) * 0.5 - minRawX;

  const fullPosMap = new Map<string, PlanarSplitNode>();
  for (const [id, item] of rawPos.entries()) {
    fullPosMap.set(id, {
      x: item.x + shiftX,
      y: item.y,
      node: item.node,
    });
  }

  let subset = nodes;
  if (effectiveFocus && nodes.length > 1) {
    const activeNode =
      nodes.find((nd) => nd.status === "active") ?? nodes[nodes.length - 1];
    const keep = new Set<string>();
    if (activeNode) {
      let cur: RecursionNode | undefined = activeNode;
      while (cur) {
        keep.add(cur.id);
        for (const child of childrenMap.get(cur.id) ?? []) {
          keep.add(child.id);
        }
        cur = cur.parentId ? byId.get(cur.parentId) : undefined;
      }
      for (const child of childrenMap.get(activeNode.id) ?? []) {
        keep.add(child.id);
      }
    }
    subset = nodes.filter((nd) => keep.has(nd.id));
  }

  const subsetIds = new Set(subset.map((nd) => nd.id));
  const positioned: PlanarSplitNode[] = [];
  for (const nd of subset) {
    const entry = fullPosMap.get(nd.id);
    if (entry) positioned.push(entry);
  }

  const edges: PlanarSplitEdge[] = [];
  for (const item of positioned) {
    if (!item.node.parentId || !subsetIds.has(item.node.parentId)) continue;
    const parent = fullPosMap.get(item.node.parentId);
    if (!parent) continue;
    edges.push({
      id: `${parent.node.id}->${item.node.id}`,
      x1: parent.x,
      y1: parent.y,
      x2: item.x,
      y2: item.y,
      active: item.node.status === "active" || parent.node.status === "active",
    });
  }

  let viewBox: TreeViewBox = { x: 0, y: 0, width: fullW, height: fullH };
  if (effectiveFocus && positioned.length > 0 && subset.length < nodes.length) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of positioned) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    viewBox = clampViewBox(
      minX,
      maxX,
      minY,
      maxY,
      nodeRadius * 2.8,
      nodeRadius * 2.6,
      360,
      165,
      fullW,
      fullH
    );
  }

  return {
    visibleNodes: subset,
    positioned,
    edges,
    viewBox,
    fullWidth: fullW,
    fullHeight: fullH,
    nodeRadius,
  };
}
