"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface NumberTickerProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  durationMs?: number;
  className?: string;
}

export function NumberTicker({
  value,
  decimals = 0,
  suffix = "",
  prefix = "",
  durationMs = 700,
  className,
}: NumberTickerProps) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (reduceMotion) {
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const to = value;
    prevRef.current = to;
    if (from === to) return;

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(from + (to - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, reduceMotion]);

  const activeVal = reduceMotion ? value : display;
  const formatted =
    decimals > 0
      ? activeVal.toFixed(decimals)
      : Math.round(activeVal).toLocaleString("en-US");

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
