"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import {
  PlaybackScrubber,
  type PlaybackScrubberProps,
} from "@/components/simulator/PlaybackScrubber";
import { cn } from "@/lib/utils";
export {
  getDensityBarMetrics,
  getDensityTileMetrics,
  type DensityBarMetrics,
  type DensityTileMetrics,
} from "@/lib/viewportMetrics";

const emptySubscribe = () => () => {};

/**
 * Hydration-safe client detector so microsecond benchmarks never trigger React #418 mismatches.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

interface SimulatorViewportShellProps {
  title: string;
  stageLabel: string;
  stepDescription?: string;
  headerControls?: ReactNode;
  fullscreenBottomLeftControls?: ReactNode;
  playbackProps?: PlaybackScrubberProps;
  normalBodyHeightClass?: string;
  enableZoomPan?: boolean;
  children:
    | ReactNode
    | ((ctx: { isFullscreen: boolean; zoom: number; resetSignal: number }) => ReactNode);
}

const MIN_ZOOM = 0.45;
const MAX_ZOOM = 2.0;

/**
 * Anchored simulator workspace shell:
 * - Full-width, stationary outer frame (narration, legend & chrome never shrink or drift)
 * - Zoom adjusts internal content density (tile size, bar slot width, tree viewBox camera)
 * - Fullscreen focus mode with Esc exit, bottom-left view controls & single playback dock
 */
export function SimulatorViewportShell({
  title,
  stageLabel,
  stepDescription,
  headerControls,
  fullscreenBottomLeftControls,
  playbackProps,
  normalBodyHeightClass = "h-[520px] sm:h-[540px]",
  enableZoomPan = true,
  children,
}: SimulatorViewportShellProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [resetSignal, setResetSignal] = useState(0);

  const canvasRef = useRef<HTMLDivElement>(null);

  const resetView = useCallback(() => {
    setZoom(1);
    setResetSignal((s) => s + 1);
  }, []);

  const stepZoom = useCallback((factor: number) => {
    setZoom((prev) =>
      Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((prev * factor).toFixed(2))))
    );
  }, []);

  const enterFullscreen = useCallback(() => {
    setZoom(1);
    setResetSignal((s) => s + 1);
    setIsFullscreen(true);
  }, []);

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    setZoom(1);
    setResetSignal((s) => s + 1);
  }, []);

  // Lock body scroll & listen for Escape when fullscreen is active
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        exitFullscreen();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen, exitFullscreen]);

  // Native non-passive wheel zoom: plain scroll in fullscreen, Ctrl/Cmd + scroll on normal page
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !enableZoomPan) return;

    const handleWheel = (e: WheelEvent) => {
      if (!isFullscreen && !e.ctrlKey && !e.metaKey) {
        return;
      }
      e.preventDefault();
      if (Math.abs(e.deltaY) < 0.5) return;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      setZoom((prev) =>
        Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((prev * factor).toFixed(2))))
      );
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [isFullscreen, enableZoomPan]);

  const zoomPct = Math.round(zoom * 100);
  const isZoomed = zoom !== 1;

  const renderedChildren =
    typeof children === "function"
      ? children({ isFullscreen, zoom, resetSignal })
      : children;

  const zoomBar = enableZoomPan && (
    <div
      data-no-pan="true"
      className="glass-subtle inline-flex items-center gap-0.5 rounded-md p-0.5 font-mono text-[10.5px] text-slate-300"
      title={
        isFullscreen
          ? "Scroll mouse wheel to zoom content density · Drag trees to pan"
          : "Hold Ctrl + Scroll to change density (show more bars/tiles)"
      }
    >
      <button
        type="button"
        aria-label="Zoom out visualizer"
        onClick={() => stepZoom(1 / 1.15)}
        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-400 transition-colors hover:bg-white/8 hover:text-white"
      >
        <ZoomOut className="h-3 w-3" />
      </button>
      <span className="min-w-[36px] text-center font-semibold text-white tabular-nums">
        {zoomPct}%
      </span>
      <button
        type="button"
        aria-label="Zoom in visualizer"
        onClick={() => stepZoom(1.15)}
        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-400 transition-colors hover:bg-white/8 hover:text-white"
      >
        <ZoomIn className="h-3 w-3" />
      </button>
      {isZoomed && (
        <button
          type="button"
          onClick={resetView}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-white/10 bg-[#151821] px-1.5 text-[10px] text-[#ebe2be] hover:border-white/25 hover:text-white"
        >
          <RotateCcw className="h-2.5 w-2.5" />
          Fit
        </button>
      )}
    </div>
  );

  if (isFullscreen) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${title} fullscreen mode`}
        className="theme-backdrop fixed inset-0 z-[100] flex flex-col"
      >
        {/* Minimal Fullscreen Header */}
        <div className="stage-header flex shrink-0 flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="font-display text-sm font-semibold text-white">{title}</span>
            <span className="hidden h-4 w-px bg-white/10 sm:inline-block" />
            <span className="truncate font-mono text-xs text-slate-400" title={stageLabel}>
              {stageLabel}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {stepDescription && (
              <span
                title={stepDescription}
                className="hidden max-w-sm truncate font-mono text-[11px] text-[#ebe2be] xl:inline"
              >
                {stepDescription}
              </span>
            )}
            <span className="hidden font-mono text-[10px] text-slate-500 md:inline">
              Scroll to fit more or zoom
            </span>
            {zoomBar}
            <button
              type="button"
              onClick={exitFullscreen}
              className="glass-subtle inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 font-mono text-[11px] font-medium text-white transition-colors hover:border-white/30"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              Exit Fullscreen <span className="text-slate-400">(Esc)</span>
            </button>
          </div>
        </div>

        {/* Full-Width Anchored Fullscreen Canvas */}
        <div ref={canvasRef} className="stage-canvas relative flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto flex min-h-full w-full max-w-[1440px] flex-col justify-center">
            {renderedChildren}
          </div>
        </div>

        {/* Fullscreen Bottom Dock: Bottom-Left View & Tree Mode Controls + Center/Right Playback */}
        <div className="glass-panel shrink-0 rounded-none border-x-0 border-b-0 px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-[1480px] flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {fullscreenBottomLeftControls && (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {fullscreenBottomLeftControls}
              </div>
            )}
            {playbackProps && (
              <div className="flex flex-1 items-center lg:max-w-3xl">
                <PlaybackScrubber {...playbackProps} compact />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="glass-panel overflow-hidden rounded-xl">
        {/* Fixed-height 1-line Stage Header Bar */}
        <div className="stage-header flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
          <span
            className="min-w-0 flex-1 truncate font-mono text-xs text-slate-300"
            title={stageLabel}
          >
            {stageLabel}
          </span>

          <div className="flex shrink-0 items-center gap-2">
            {headerControls}
            {zoomBar}
            <button
              type="button"
              onClick={enterFullscreen}
              title="Enter Fullscreen Simulator"
              className="glass-subtle inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-2.5 font-mono text-[11px] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <Maximize2 className="h-3 w-3" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
          </div>
        </div>

        {/* Full-Width Stationary Stage Body */}
        <div
          ref={canvasRef}
          className={cn("stage-canvas relative w-full overflow-hidden", normalBodyHeightClass)}
        >
          {renderedChildren}
        </div>
      </div>

      {playbackProps && <PlaybackScrubber {...playbackProps} />}
    </div>
  );
}
