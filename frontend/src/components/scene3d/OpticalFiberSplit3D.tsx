"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface OpticalFiberSplit3DProps {
  className?: string;
  label?: string;
}

interface Strand {
  xBase: number;
  amp: number;
  freq: number;
  phase: number;
  heightFrac: number;
  width: number;
  hue: number;
  brightness: number;
  speed: number;
  pulseOffset: number;
  tipSize: number;
}

/**
 * Razor-sharp vertical optical fiber bundle directly inspired by SomeWhere_1.mp4.
 * Engineered for crystal-clear pinpoint tips and zero muddy bokeh or metallic glare.
 */
export function OpticalFiberSplit3D({
  className,
  label = "Animated electric-cobalt optical fiber data streams rising into pinpoint nodes",
}: OpticalFiberSplit3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Deterministic pseudo-random generator for clean hydration/reproducible layout
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const STRAND_COUNT = 86;
    const strands: Strand[] = Array.from({ length: STRAND_COUNT }, (_, idx) => {
      const t = idx / (STRAND_COUNT - 1);
      // Clustered S-curve fiber bundle centered slightly left-to-right like SomeWhere_1.mp4
      const spread = (t - 0.5) * 0.72 + (rand() - 0.5) * 0.08;
      return {
        xBase: 0.52 + spread,
        amp: 0.055 + rand() * 0.095,
        freq: 1.15 + rand() * 0.65,
        phase: rand() * Math.PI * 2,
        heightFrac: 0.18 + Math.pow(rand(), 0.7) * 0.78,
        width: 0.65 + rand() * 1.15,
        hue: 205 + rand() * 22, // sharp electric cobalt -> precision cyan
        brightness: 0.45 + rand() * 0.55,
        speed: 0.35 + rand() * 0.55,
        pulseOffset: rand(),
        tipSize: 1.1 + rand() * 1.9,
      };
    });

    let width = 1;
    let height = 1;
    let dpr = 1;
    let pointerX = 0;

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

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointerX = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    };
    const onLeave = () => {
      pointerX = 0;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    let raf = 0;
    const startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = reducedMotion ? 2.4 : (now - startTime) * 0.001;

      // Pure pitch-black studio canvas with crisp subtle cobalt depth at bottom
      ctx.fillStyle = "#020408";
      ctx.fillRect(0, 0, width, height);

      const baseGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.96,
        10,
        width * 0.5,
        height * 0.92,
        height * 0.65
      );
      baseGlow.addColorStop(0, "rgba(29, 78, 216, 0.22)");
      baseGlow.addColorStop(0.55, "rgba(15, 23, 42, 0.06)");
      baseGlow.addColorStop(1, "rgba(2, 4, 8, 0)");
      ctx.fillStyle = baseGlow;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < strands.length; i++) {
        const s = strands[i];
        const yEnd = height * (1 - s.heightFrac);
        const sway = Math.sin(elapsed * s.speed + s.phase) * 14 + pointerX * 18 * s.heightFrac;

        const startX = width * (0.48 + (s.xBase - 0.5) * 0.42);
        const startY = height + 8;
        const cp1x = width * s.xBase - width * s.amp + sway * 0.45;
        const cp1y = height * 0.68;
        const cp2x = width * s.xBase + width * s.amp * 0.72 + sway * 0.85;
        const cp2y = yEnd + (height - yEnd) * 0.34;
        const endX = width * (s.xBase + (s.xBase - 0.5) * 0.25) + sway;

        const grad = ctx.createLinearGradient(startX, startY, endX, yEnd);
        grad.addColorStop(0, `hsla(${s.hue}, 92%, 38%, 0.08)`);
        grad.addColorStop(0.45, `hsla(${s.hue}, 95%, 52%, ${0.42 * s.brightness})`);
        grad.addColorStop(0.88, `hsla(${s.hue - 12}, 100%, 66%, ${0.85 * s.brightness})`);
        grad.addColorStop(1, `hsla(195, 100%, 92%, ${0.95 * s.brightness})`);

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, yEnd);
        ctx.strokeStyle = grad;
        ctx.lineWidth = s.width;
        ctx.stroke();

        // Traveling sharp data packet pulse along fiber
        if (!reducedMotion && i % 2 === 0) {
          const pT = (elapsed * (0.28 + s.speed * 0.22) + s.pulseOffset) % 1;
          const inv = 1 - pT;
          const px =
            inv * inv * inv * startX +
            3 * inv * inv * pT * cp1x +
            3 * inv * pT * pT * cp2x +
            pT * pT * pT * endX;
          const py =
            inv * inv * inv * startY +
            3 * inv * inv * pT * cp1y +
            3 * inv * pT * pT * cp2y +
            pT * pT * pT * yEnd;

          ctx.beginPath();
          ctx.arc(px, py, 1.35, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(186, 230, 253, 0.95)";
          ctx.fill();
        }

        // Razor-sharp optical pinpoint tip (no muddy blur)
        ctx.beginPath();
        ctx.arc(endX, yEnd, s.tipSize * 1.9, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue - 8}, 100%, 64%, 0.22)`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(endX, yEnd, s.tipSize, 0, Math.PI * 2);
        ctx.fillStyle = "#E0F2FE";
        ctx.fill();
      }

      if (!reducedMotion) {
        raf = requestAnimationFrame(draw);
      }
    };

    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={label}
      className={cn("block h-full w-full", className)}
    />
  );
}
