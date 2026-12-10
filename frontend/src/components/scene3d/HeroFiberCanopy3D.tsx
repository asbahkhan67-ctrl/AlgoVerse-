"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface HeroFiberCanopy3DProps {
  className?: string;
}

interface FiberPath {
  side: -1 | 1;
  spreadX: number; // normalized 0.04..0.52 from center
  targetY: number; // normalized 0.16..0.56 from top
  depth: number;   // 0.25..1.0 parallax depth
  curveLift: number;
  width: number;
  speed: number;
  packetOffset: number;
  hasCard: boolean;
  cardW: number;
  cardH: number;
  metricText: string;
  subLabel: string;
  accent: "cyan" | "blue" | "emerald" | "amber";
}

const HUD_LABELS = [
  { metric: "54,845", sub: "OPS · Θ(n lg n)", accent: "cyan" as const },
  { metric: "PIVOT = 34", sub: "HOARE [1..10]", accent: "blue" as const },
  { metric: "HEAP: 42", sub: "BUILD-HEAP Θ(n)", accent: "emerald" as const },
  { metric: "0.048 ms", sub: "STAGE II FIX", accent: "cyan" as const },
  { metric: "1.386 n lg n", sub: "AVG CASE", accent: "blue" as const },
  { metric: "A[i] ↔ A[j]", sub: "EXCHANGE", accent: "amber" as const },
  { metric: "92,092", sub: "COMPARISONS", accent: "cyan" as const },
  { metric: "T(n) = n²/2", sub: "PRESORTED", accent: "blue" as const },
  { metric: "17% SORT", sub: "PARTITION [7]", accent: "emerald" as const },
  { metric: "5,048 µs", sub: "BENCHMARK", accent: "cyan" as const },
  { metric: "LEFT(i)=2i", sub: "TREE INDEX", accent: "blue" as const },
  { metric: "88,401", sub: "SHUFFLE KEYS", accent: "cyan" as const },
];

/**
 * Razor-sharp symmetric fiber-optic telemetry canopy inspired directly by Live hero_1.mp4.
 * Renders 130+ crisp mathematical spline filaments fanning from a central origin into floating
 * algorithm HUD cards with live data packets and smooth pointer parallax.
 */
export function HeroFiberCanopy3D({ className }: HeroFiberCanopy3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let seed = 9137;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const FIBER_COUNT = 128;
    const fibers: FiberPath[] = [];
    for (let i = 0; i < FIBER_COUNT; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const tier = Math.floor(i / 2) / (FIBER_COUNT / 2);
      const spreadX = 0.03 + Math.pow(tier, 0.85) * 0.49 + (rand() - 0.5) * 0.035;
      const targetY = 0.24 + rand() * 0.34;
      const depth = 0.35 + rand() * 0.65;
      const hasCard = i % 5 === 0 && spreadX > 0.07;
      const preset = HUD_LABELS[i % HUD_LABELS.length];

      fibers.push({
        side,
        spreadX,
        targetY,
        depth,
        curveLift: 0.12 + rand() * 0.14,
        width: 0.55 + depth * 0.75,
        speed: 0.16 + rand() * 0.22,
        packetOffset: rand(),
        hasCard,
        cardW: 66 + Math.round(rand() * 38),
        cardH: 30 + Math.round(rand() * 14),
        metricText: preset.metric,
        subLabel: preset.sub,
        accent: preset.accent,
      });
    }
    // Sort back-to-front by depth for realistic layering
    fibers.sort((a, b) => a.depth - b.depth);

    let width = 1;
    let height = 1;
    let dpr = 1;
    let targetPx = 0;
    let targetPy = 0;
    let px = 0;
    let py = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onPointerMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      targetPx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
      targetPy = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = reducedMotion ? 3.2 : (now - start) * 0.001;
      px += (targetPx - px) * 0.06;
      py += (targetPy - py) * 0.06;

      // Studio pitch-to-midnight-navy vertical gradient matching Live hero_1.mp4
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, "#020408");
      bg.addColorStop(0.58, "#040b16");
      bg.addColorStop(1, "#081c33");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const originX = width * 0.5 + px * 14;
      const originY = height * 0.8 + py * 8;

      // Crisp subtle radial studio pool beneath the origin convergence point
      const originPool = ctx.createRadialGradient(originX, originY, 2, originX, originY, width * 0.34);
      originPool.addColorStop(0, "rgba(56, 189, 248, 0.22)");
      originPool.addColorStop(0.35, "rgba(14, 116, 144, 0.08)");
      originPool.addColorStop(1, "rgba(2, 4, 8, 0)");
      ctx.fillStyle = originPool;
      ctx.fillRect(0, 0, width, height);

      // Subtle perspective horizon hairline beneath origin
      ctx.beginPath();
      ctx.moveTo(width * 0.08, originY + 26);
      ctx.lineTo(width * 0.92, originY + 26);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      ctx.lineWidth = 1;
      ctx.stroke();

      for (let i = 0; i < fibers.length; i++) {
        const f = fibers[i];
        const driftX = Math.sin(t * 0.45 + i * 0.37) * 5 * f.depth;
        const driftY = Math.cos(t * 0.55 + i * 0.29) * 3.5 * f.depth;

        const endX = originX + f.side * width * f.spreadX + px * 26 * f.depth + driftX;
        const endY = height * f.targetY + py * 14 * f.depth + driftY;

        // Graceful symmetric upward cup curve matching Live hero_1.mp4
        const cp1x = originX + f.side * width * f.spreadX * 0.48;
        const cp1y = originY + 4;
        const cp2x = endX - f.side * width * 0.025;
        const cp2y = originY - (originY - endY) * (0.42 + f.curveLift);

        const alpha = 0.14 + f.depth * 0.38;
        const lineGrad = ctx.createLinearGradient(originX, originY, endX, endY);
        lineGrad.addColorStop(0, `rgba(186, 230, 253, ${alpha * 1.15})`);
        lineGrad.addColorStop(0.55, `rgba(125, 211, 252, ${alpha * 0.72})`);
        lineGrad.addColorStop(1, `rgba(56, 189, 248, ${alpha * 0.95})`);

        ctx.beginPath();
        ctx.moveTo(originX, originY);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = f.width;
        ctx.stroke();

        // Crisp luminous pulse traveling along the optical strand
        if (!reducedMotion && i % 2 === 0) {
          const u = (t * f.speed + f.packetOffset) % 1;
          const inv = 1 - u;
          const bx =
            inv * inv * inv * originX +
            3 * inv * inv * u * cp1x +
            3 * inv * u * u * cp2x +
            u * u * u * endX;
          const by =
            inv * inv * inv * originY +
            3 * inv * inv * u * cp1y +
            3 * inv * u * u * cp2y +
            u * u * u * endY;

          ctx.beginPath();
          ctx.arc(bx, by, 1.35 * f.depth, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(224, 242, 254, 0.95)";
          ctx.fill();
        }

        // Terminal node dot
        ctx.beginPath();
        ctx.arc(endX, endY, 1.6 * f.depth, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(186, 230, 253, ${0.45 + f.depth * 0.5})`;
        ctx.fill();

        // Crisp translucent HUD telemetry mini-cards at top of selected strands
        if (f.hasCard && width >= 640) {
          const cx = Math.round(endX - f.cardW * 0.5) + 0.5;
          const cy = Math.round(endY - f.cardH - 8) + 0.5;

          const accentStroke =
            f.accent === "emerald"
              ? "rgba(34, 197, 94, 0.45)"
              : f.accent === "amber"
              ? "rgba(245, 158, 11, 0.45)"
              : "rgba(186, 230, 253, 0.34)";

          ctx.fillStyle = `rgba(6, 13, 24, ${0.52 + f.depth * 0.24})`;
          ctx.fillRect(cx, cy, f.cardW, f.cardH);

          ctx.strokeStyle = accentStroke;
          ctx.lineWidth = 0.9;
          ctx.strokeRect(cx, cy, f.cardW, f.cardH);

          // Top crisp accent header bar inside HUD card
          ctx.fillStyle = accentStroke;
          ctx.fillRect(cx, cy, f.cardW, 2);

          // Tiny vertical data bar sparkline inside card
          const barCount = 5;
          for (let b = 0; b < barCount; b++) {
            const bh = 3 + ((b * 7 + i * 3) % 8);
            ctx.fillStyle = "rgba(56, 189, 248, 0.42)";
            ctx.fillRect(cx + f.cardW - 22 + b * 3.5, cy + f.cardH - 5 - bh, 2, bh);
          }

          if (f.depth > 0.62) {
            ctx.font = `600 9px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillStyle = `rgba(241, 245, 249, ${0.55 + f.depth * 0.4})`;
            ctx.fillText(f.metricText, cx + 6, cy + 14);

            ctx.font = `400 7px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.fillStyle = "rgba(148, 163, 184, 0.72)";
            ctx.fillText(f.subLabel, cx + 6, cy + 24);
          }
        }
      }

      // Sharp central convergence origin diamond
      ctx.beginPath();
      ctx.arc(originX, originY, 3, 0, Math.PI * 2);
      ctx.fillStyle = "#E0F2FE";
      ctx.fill();

      if (!reducedMotion) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Interactive fiber-optic data telemetry canopy fanning into live algorithm HUD windows"
      className={cn("block h-full w-full", className)}
    />
  );
}
