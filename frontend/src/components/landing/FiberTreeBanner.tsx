"use client";

import { useEffect, useRef } from "react";

interface BranchNode {
  xFrac: number;
  yFrac: number;
  label: string;
  radius: number;
}

const TREE_NODES: BranchNode[] = [
  { xFrac: 0.16, yFrac: 0.42, label: "Input", radius: 18 },
  { xFrac: 0.28, yFrac: 0.26, label: "Shuffle", radius: 19 },
  { xFrac: 0.41, yFrac: 0.18, label: "Quick Sort", radius: 22 },
  { xFrac: 0.54, yFrac: 0.22, label: "Heap Sort", radius: 22 },
  { xFrac: 0.67, yFrac: 0.28, label: "Race", radius: 19 },
  { xFrac: 0.81, yFrac: 0.42, label: "Time Lab", radius: 18 },
];

/**
 * Crisp optical fiber tree canopy inspired by 3D , Tree Visualiztion design2.jpg.
 * Renders sharp strands rising from a single root trunk into clean circular algorithm nodes.
 */
export function FiberTreeBanner() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 1;
    let height = 1;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      width = Math.max(1, r.width);
      height = Math.max(1, r.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let seed = 5501;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const STRANDS = 72;
    const strandMeta = Array.from({ length: STRANDS }, (_, i) => ({
      targetIdx: i % TREE_NODES.length,
      jitterX: (rand() - 0.5) * 0.09,
      jitterY: (rand() - 0.5) * 0.08,
      trunkOffset: (rand() - 0.5) * 26,
      alpha: 0.1 + rand() * 0.24,
      speed: 0.14 + rand() * 0.18,
      phase: rand(),
    }));

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = reducedMotion ? 1.5 : (now - start) * 0.001;
      ctx.clearRect(0, 0, width, height);

      const trunkX = width * 0.5;
      const trunkY = height + 6;
      const neckY = height * 0.62;

      // Crisp fiber trunk strands curving cleanly into canopy nodes
      for (let i = 0; i < strandMeta.length; i++) {
        const s = strandMeta[i];
        const node = TREE_NODES[s.targetIdx];
        const tx = width * (node.xFrac + s.jitterX);
        const ty = height * (node.yFrac + s.jitterY);

        const sx = trunkX + s.trunkOffset * 2.2;
        const cp1x = trunkX + s.trunkOffset * 0.45;
        const cp1y = neckY;
        const cp2x = trunkX + (tx - trunkX) * 0.55;
        const cp2y = ty + (neckY - ty) * 0.45;

        ctx.beginPath();
        ctx.moveTo(sx, trunkY);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, tx, ty);
        ctx.strokeStyle = `rgba(125, 211, 252, ${s.alpha})`;
        ctx.lineWidth = 0.75;
        ctx.stroke();

        // Subtle crisp pulse traveling up the tree
        if (!reducedMotion && i % 3 === 0) {
          const u = (t * s.speed + s.phase) % 1;
          const inv = 1 - u;
          const bx =
            inv * inv * inv * sx +
            3 * inv * inv * u * cp1x +
            3 * inv * u * u * cp2x +
            u * u * u * tx;
          const by =
            inv * inv * inv * trunkY +
            3 * inv * inv * u * cp1y +
            3 * inv * u * u * cp2y +
            u * u * u * ty;

          ctx.beginPath();
          ctx.arc(bx, by, 1.3, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(224, 242, 254, 0.75)";
          ctx.fill();
        }
      }

      // Crisp circular nodes with subtle outer dashed rings (combining design.jpg + design2.jpg)
      for (let i = 0; i < TREE_NODES.length; i++) {
        const n = TREE_NODES[i];
        const nx = width * n.xFrac;
        const ny = height * n.yFrac;

        // Dashed outer precision halo
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(nx, ny, n.radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();

        // Matte filled dark node
        ctx.beginPath();
        ctx.arc(nx, ny, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#0d1118";
        ctx.fill();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.48)";
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Crisp label directly underneath node
        ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
        ctx.textAlign = "center";
        ctx.fillText(n.label, nx, ny + n.radius + 17);
      }

      if (!reducedMotion) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      data-preserve-dark="true"
      className="relative h-48 w-full overflow-hidden rounded-xl border border-white/10 bg-[#090c11] shadow-[0_14px_36px_rgba(0,0,0,0.35)] sm:h-56"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Optical fiber tree branching from a root trunk into Quick Sort, Heap Sort, Shuffle, Race Arena, and Time Lab nodes"
        className="block h-full w-full"
      />
    </div>
  );
}
