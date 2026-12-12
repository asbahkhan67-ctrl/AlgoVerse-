"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import type { SimulationStep } from "@/engine/types";
import { useStageTheme } from "@/lib/themePalette";
import { cn } from "@/lib/utils";

export interface PlaybackScrubberProps {
  steps: SimulationStep[];
  currentIndex: number;
  isPlaying: boolean;
  speedMs: number;
  onSeek: (index: number) => void;
  onTogglePlay: () => void;
  onSpeedChange: (ms: number) => void;
  compact?: boolean;
}

const SPEED_PRESETS = [
  { label: "Slow", ms: 900 },
  { label: "Normal", ms: 480 },
  { label: "Fast", ms: 180 },
  { label: "Turbo", ms: 55 },
] as const;

function tickColor(op: SimulationStep["operation"], isLight: boolean): string {
  switch (op) {
    case "swap":
    case "shuffle_swap":
    case "heapify_swap":
    case "merge_write":
    case "insert_shift":
      return isLight ? "bg-[#7c58a6]" : "bg-[#9c7ab8]";
    case "pivot_select":
    case "heapify_start":
    case "heap_insert":
      return isLight ? "bg-[#e09412]" : "bg-[#e6b333]";
    case "compare":
    case "pointer_move":
    case "heapify_compare":
      return isLight ? "bg-[#c84b31]/80" : "bg-[#d95f43]/80";
    case "partition_complete":
    case "heap_detach":
    case "complete":
      return isLight ? "bg-[#2563eb]" : "bg-[#5ea4ff]";
    default:
      return isLight ? "bg-slate-400" : "bg-slate-600";
  }
}

export function PlaybackScrubber({
  steps,
  currentIndex,
  isPlaying,
  speedMs,
  onSeek,
  onTogglePlay,
  onSpeedChange,
  compact = false,
}: PlaybackScrubberProps) {
  const st = useStageTheme();
  const trackRef = useRef<HTMLDivElement>(null);
  const total = Math.max(1, steps.length);
  const maxIndex = Math.max(0, total - 1);
  const pct = maxIndex === 0 ? 100 : (currentIndex / maxIndex) * 100;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        onTogglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        onSeek(Math.min(maxIndex, currentIndex + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onSeek(Math.max(0, currentIndex - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentIndex, maxIndex, onSeek, onTogglePlay]);

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || maxIndex <= 0) return;
    const r = el.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    onSeek(Math.round(frac * maxIndex));
  };

  const sampleCount = Math.min(90, steps.length);
  const sampledTicks = Array.from({ length: sampleCount }, (_, k) => {
    const idx = sampleCount <= 1 ? 0 : Math.round((k / (sampleCount - 1)) * maxIndex);
    return { idx, op: steps[idx]?.operation ?? "init" };
  });

  if (compact) {
    return (
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex items-center gap-3">
          <span className="shrink-0 font-mono text-[11px] text-slate-400">
            Step <strong className="text-white tabular-nums">{currentIndex + 1}</strong> /{" "}
            <span className="tabular-nums">{total}</span>
          </span>

          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="Simulation timeline scrubber"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={currentIndex + 1}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              scrubFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) scrubFromClientX(e.clientX);
            }}
            className="relative flex h-6 flex-1 cursor-pointer items-end gap-[2px] overflow-hidden rounded-md border border-white/10 bg-[#14161b] px-1.5 py-1 select-none"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 bg-white/[0.04]"
              style={{ width: `${pct}%` }}
            />
            {sampledTicks.map((tick, i) => {
              const isPast = tick.idx <= currentIndex;
              return (
                <span
                  key={i}
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 flex-1 rounded-[1px] transition-opacity",
                    tickColor(tick.op, st.isLight),
                    isPast ? "opacity-95" : "opacity-25"
                  )}
                />
              );
            })}
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-y-0 w-0.5",
                st.isLight ? "bg-[#0f172a]" : "bg-[#ebe2be]"
              )}
              style={{ left: `calc(${pct}% - 1px)` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onSeek(0)}
              aria-label="Jump to start"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <SkipBack className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.max(0, currentIndex - 1))}
              disabled={currentIndex <= 0}
              aria-label="Previous step"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-[#ebe2be] px-3.5 text-xs font-semibold text-[#14161b] transition-colors hover:bg-white"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {isPlaying ? "Pause" : currentIndex >= maxIndex ? "Replay" : "Play"}
            </button>
            <button
              type="button"
              onClick={() => onSeek(Math.min(maxIndex, currentIndex + 1))}
              disabled={currentIndex >= maxIndex}
              aria-label="Next step"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-35"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSeek(maxIndex)}
              aria-label="Jump to end"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <SkipForward className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-0.5 rounded-md border border-white/10 bg-[#0b0d12] p-0.5 font-mono text-[10.5px]">
            {SPEED_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onSpeedChange(preset.ms)}
                className={cn(
                  "h-7 cursor-pointer rounded px-2 transition-colors",
                  speedMs === preset.ms
                    ? "bg-[#222733] font-semibold text-white"
                    : "text-slate-400 hover:text-white"
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-panel space-y-3 rounded-xl p-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[11px]">
          <span className="text-slate-400">
            Step <strong className="text-white tabular-nums">{currentIndex + 1}</strong> of{" "}
            <span className="tabular-nums">{total}</span>
          </span>
          <span className="text-slate-500">
            Keys: <kbd className="rounded border border-white/12 px-1 text-[10px] text-slate-300">Space</kbd>{" "}
            <kbd className="rounded border border-white/12 px-1 text-[10px] text-slate-300">←</kbd>{" "}
            <kbd className="rounded border border-white/12 px-1 text-[10px] text-slate-300">→</kbd>
          </span>
        </div>

        <div
          ref={trackRef}
          role="slider"
          tabIndex={0}
          aria-label="Simulation timeline scrubber"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={currentIndex + 1}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            scrubFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1) scrubFromClientX(e.clientX);
          }}
          className="relative flex h-9 w-full cursor-pointer items-end gap-[2px] overflow-hidden rounded-lg border border-white/10 bg-[#14161b] px-1.5 py-1.5 select-none"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 bg-white/[0.04]"
            style={{ width: `${pct}%` }}
          />

          {sampledTicks.map((tick, i) => {
            const isPast = tick.idx <= currentIndex;
            const heightClass =
              tick.op === "swap" ||
              tick.op === "shuffle_swap" ||
              tick.op === "heapify_swap" ||
              tick.op === "merge_write" ||
              tick.op === "insert_shift"
                ? "h-5"
                : tick.op === "partition_complete" || tick.op === "heap_detach" || tick.op === "complete"
                ? "h-6"
                : tick.op === "pivot_select" || tick.op === "heapify_start" || tick.op === "heap_insert"
                ? "h-4"
                : "h-2.5";
            return (
              <span
                key={i}
                aria-hidden="true"
                className={cn(
                  "flex-1 rounded-[1px] transition-opacity",
                  heightClass,
                  tickColor(tick.op, st.isLight),
                  isPast ? "opacity-95" : "opacity-25"
                )}
              />
            );
          })}

          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-y-0 w-0.5",
              st.isLight ? "bg-[#0f172a]" : "bg-[#ebe2be]"
            )}
            style={{ left: `calc(${pct}% - 1px)` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            aria-label="Jump to start"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentIndex - 1))}
            disabled={currentIndex <= 0}
            aria-label="Previous step"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-35"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-[#ebe2be] px-5 text-xs font-semibold text-[#14161b] transition-colors hover:bg-white active:scale-[0.98]"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {isPlaying ? "Pause" : currentIndex >= maxIndex ? "Replay" : "Play"}
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(maxIndex, currentIndex + 1))}
            disabled={currentIndex >= maxIndex}
            aria-label="Next step"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(maxIndex)}
            aria-label="Jump to end"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-[#141821] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0b0d12] p-1 font-mono text-[11px]">
          <span className="px-2 text-[10px] text-slate-500">Speed</span>
          {SPEED_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onSpeedChange(preset.ms)}
              className={cn(
                "h-8 cursor-pointer rounded-md px-2.5 transition-colors",
                speedMs === preset.ms
                  ? "bg-[#222733] font-semibold text-white"
                  : "text-slate-400 hover:text-white"
              )}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
