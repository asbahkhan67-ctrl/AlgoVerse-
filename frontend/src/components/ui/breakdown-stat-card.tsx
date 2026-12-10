// Pulled from 21st.dev (Day 2 — Pull 3)
// Component: Breakdown Stat Card (id: 44847)
// URL: https://21st.dev/@dhxwhy/components/breakdown-stat-card
// Dependencies: lucide-react

"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";

type DivProps = React.ComponentProps<"div">;
type DrawerState = "closed" | "opening" | "open" | "closing";
type Direction = "up" | "down";
type HighlightSource = "pointer" | "focus";

export type BreakdownTone = "chart-1" | "chart-2" | "chart-3" | "chart-4" | "chart-5";

export type BreakdownSegment = {
  id: string;
  label: string;
  value: number;
  color?: BreakdownTone;
};

export type BreakdownFormat =
  | ((value: number) => string)
  | { style: "currency" | "number" | "percent"; currency?: string; maximumFractionDigits?: number };

export type BreakdownDelta = {
  value: number;
  label?: string;
  goodDirection?: "up" | "down";
};

export type BreakdownStatCardProps = DivProps & {
  label: string;
  period?: string;
  value: number;
  format?: BreakdownFormat;
  delta?: BreakdownDelta;
  segments: BreakdownSegment[];
  expanded?: boolean;
  defaultExpanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  highlightedId?: string | null;
  onSegmentHover?: (id: string | null) => void;
  onSegmentSelect?: (id: string) => void;
  expandDuration?: number;
  rollDuration?: number;
};

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_IN = "cubic-bezier(0.4, 0, 1, 1)";
const TONES: BreakdownTone[] = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"];
const BG: { [tone in BreakdownTone]: string } = {
  "chart-1": "bg-chart-1",
  "chart-2": "bg-chart-2",
  "chart-3": "bg-chart-3",
  "chart-4": "bg-chart-4",
  "chart-5": "bg-chart-5",
};
const DELTA_FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1, signDisplay: "exceptZero" });

export function breakdownShares(values: number[]): number[] {
  const positive = values.map((value) => Math.max(0, value));
  const total = positive.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return positive.map(() => 0);
  const exact = positive.map((value) => (value / total) * 100);
  const shares = exact.map((share) => Math.floor(share));
  let left = 100 - shares.reduce((sum, share) => sum + share, 0);
  const order = exact
    .map((share, index) => ({ index, rest: share - Math.floor(share) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  for (const { index } of order) {
    if (left <= 0) break;
    shares[index] = (shares[index] ?? 0) + 1;
    left -= 1;
  }
  return shares;
}

function createFormatter(format: BreakdownFormat | undefined): (value: number) => string {
  if (typeof format === "function") return format;
  const style = format?.style ?? "number";
  const formatter = new Intl.NumberFormat("en-US", {
    style: style === "number" ? "decimal" : style,
    currency: style === "currency" ? (format?.currency ?? "USD") : undefined,
    minimumFractionDigits: 0,
    maximumFractionDigits: format?.maximumFractionDigits ?? 0,
  });
  return (value) => formatter.format(value);
}

function useReducedMotion() {
  const [reduced, setReduced] = React.useState(false);
  React.useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduced;
}

type RollProps = {
  slot: string;
  text: string;
  direction: Direction;
  reduced: boolean;
  duration: number;
  sizer?: string;
  className?: string;
};

function Roll({ slot, text, direction, reduced, duration, sizer, className = "" }: RollProps) {
  const currentRef = React.useRef<HTMLSpanElement | null>(null);
  const previous = React.useRef(text);

  React.useLayoutEffect(() => {
    const from = previous.current;
    previous.current = text;
    const node = currentRef.current;
    if (from === text || reduced || !node || typeof node.animate !== "function") return;
    node.animate(
      [
        { transform: direction === "up" ? "translateY(65%)" : "translateY(-65%)", opacity: 0 },
        { transform: "translateY(0)", opacity: 1 },
      ],
      { duration, easing: EASE }
    );
  }, [text, direction, reduced, duration]);

  const reserved = sizer !== undefined;
  return (
    <span data-roll={slot} className={`relative inline-block overflow-hidden whitespace-nowrap align-bottom ${className}`}>
      {reserved && (
        <span aria-hidden="true" className="invisible block">
          {sizer}
        </span>
      )}
      <span ref={currentRef} data-roll-current className={reserved ? "absolute inset-0 block" : "block"}>
        {text}
      </span>
    </span>
  );
}

function DeltaChip({ delta }: { delta: BreakdownDelta }) {
  const good =
    delta.value === 0 ? null : (delta.goodDirection ?? "up") === "up" ? delta.value > 0 : delta.value < 0;
  const tone =
    good === null
      ? "bg-muted text-muted-foreground"
      : good
      ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
      : "bg-rose-500/15 text-rose-300 border border-rose-500/25";
  return (
    <span className="inline-flex items-baseline gap-1.5 text-xs">
      <span
        data-delta
        data-trend={good === null ? "flat" : good ? "good" : "bad"}
        className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono font-medium tabular-nums ${tone}`}
      >
        {DELTA_FORMAT.format(delta.value)}%
      </span>
      {delta.label && <span className="text-muted-foreground">{delta.label}</span>}
    </span>
  );
}

export function BreakdownStatCard({
  label,
  period,
  value,
  format,
  delta,
  segments,
  expanded,
  defaultExpanded = true,
  onExpandedChange,
  highlightedId,
  onSegmentHover,
  onSegmentSelect,
  expandDuration = 220,
  rollDuration = 450,
  className = "",
  onKeyDown,
  ref,
  ...rest
}: BreakdownStatCardProps) {
  const reduced = useReducedMotion();
  const baseId = React.useId();
  const drawerId = `${baseId}-breakdown`;
  const controlled = expanded !== undefined;
  const [localExpanded, setLocalExpanded] = React.useState(defaultExpanded);
  const isExpanded = expanded ?? localExpanded;
  const [state, setState] = React.useState<DrawerState>(isExpanded ? "open" : "closed");
  const [localHighlight, setLocalHighlight] = React.useState<string | null>(null);
  const [announce, setAnnounce] = React.useState("");

  const drawerRef = React.useRef<HTMLDivElement | null>(null);
  const innerRef = React.useRef<HTMLDivElement | null>(null);
  const toggleRef = React.useRef<HTMLButtonElement | null>(null);
  const barRefs = React.useRef<Array<HTMLSpanElement | null>>([]);
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const previousExpanded = React.useRef(isExpanded);
  const heightAnimation = React.useRef<Animation | null>(null);

  const fmt = React.useMemo(() => createFormatter(format), [format]);
  const shares = breakdownShares(segments.map((segment) => segment.value));
  const total = segments.reduce((sum, segment) => sum + Math.max(0, segment.value), 0);
  const highlightId = isExpanded ? (highlightedId !== undefined ? highlightedId : localHighlight) : null;
  const highlighted = highlightId ? (segments.find((segment) => segment.id === highlightId) ?? null) : null;
  const shownValue = highlighted ? highlighted.value : value;
  const sizer = [value, ...segments.map((segment) => segment.value)]
    .map(fmt)
    .reduce((widest, text) => (text.length > widest.length ? text : widest), "");
  const tabbable = Math.max(
    0,
    segments.findIndex((segment) => segment.id === highlightId)
  );

  const setExpanded = (next: boolean) => {
    if (next === isExpanded) return;
    if (!controlled) setLocalExpanded(next);
    if (!next) {
      setLocalHighlight(null);
      onSegmentHover?.(null);
      setAnnounce("");
    }
    onExpandedChange?.(next);
  };

  const emitHighlight = (id: string | null, source: HighlightSource) => {
    setLocalHighlight(id);
    onSegmentHover?.(id);
    if (source !== "focus") return;
    const index = id ? segments.findIndex((segment) => segment.id === id) : -1;
    const segment = index >= 0 ? segments[index] : undefined;
    setAnnounce(segment ? `${segment.label}: ${fmt(segment.value)}, ${shares[index] ?? 0}% of ${label}` : "");
  };

  const leaveToFocused = () => {
    const focusedIndex = itemRefs.current.findIndex((node) => node !== null && node === document.activeElement);
    const focusedSegment = focusedIndex >= 0 ? segments[focusedIndex] : undefined;
    emitHighlight(focusedSegment ? focusedSegment.id : null, "pointer");
  };

  React.useLayoutEffect(() => {
    const drawer = drawerRef.current;
    const inner = innerRef.current;
    const was = previousExpanded.current;
    previousExpanded.current = isExpanded;
    if (!drawer || !inner) return;
    if (was === isExpanded) {
      if (drawer.style.height === "") drawer.style.height = isExpanded ? "auto" : "0px";
      return;
    }

    const bars = barRefs.current.filter((node): node is HTMLSpanElement => node !== null);
    const from = drawer.getBoundingClientRect().height;
    heightAnimation.current?.cancel();
    heightAnimation.current = null;

    const animated = !reduced && typeof drawer.animate === "function";
    const target = isExpanded ? inner.offsetHeight : 0;
    if (!animated) {
      drawer.style.height = isExpanded ? "auto" : "0px";
      setState(isExpanded ? "open" : "closed");
      return;
    }

    setState(isExpanded ? "opening" : "closing");
    drawer.style.height = `${target}px`;
    const animation = drawer.animate([{ height: `${from}px` }, { height: `${target}px` }], {
      duration: expandDuration,
      easing: EASE,
    });
    heightAnimation.current = animation;
    animation.onfinish = () => {
      heightAnimation.current = null;
      drawer.style.height = isExpanded ? "auto" : "0px";
      setState(isExpanded ? "open" : "closed");
    };

    if (isExpanded) {
      bars.forEach((bar, index) => {
        bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
          duration: Math.min(rollDuration, 360),
          delay: index * 45,
          easing: EASE,
          fill: "backwards",
        });
      });
    } else {
      const count = bars.length;
      bars.forEach((bar, index) => {
        bar.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
          duration: 180,
          delay: (count - 1 - index) * 35,
          easing: EASE_IN,
          fill: "forwards",
        });
      });
    }
  }, [isExpanded, expandDuration, rollDuration, reduced]);

  React.useEffect(
    () => () => {
      heightAnimation.current?.cancel();
    },
    []
  );

  const onRootKeyDown: DivProps["onKeyDown"] = (event) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "Escape" && isExpanded) {
      event.preventDefault();
      setExpanded(false);
      toggleRef.current?.focus();
    }
  };

  const onLegendKeyDown = (event: React.KeyboardEvent) => {
    const count = segments.length;
    if (!count) return;
    const current = Math.max(
      0,
      itemRefs.current.findIndex((node) => node !== null && node === event.target)
    );
    let next = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % count;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next < 0) return;
    event.preventDefault();
    itemRefs.current[next]?.focus();
  };

  const mark = (id: string) => (highlighted ? (highlighted.id === id ? "true" : "other") : "false");
  const closed = state === "closed";

  return (
    <div
      ref={ref}
      {...rest}
      data-slot="breakdown-stat-card"
      data-state={state}
      data-expanded={isExpanded ? "true" : "false"}
      data-highlighted={highlighted?.id ?? ""}
      onKeyDown={onRootKeyDown}
      className={`relative rounded-lg border border-white/8 bg-[#14161b] p-3.5 text-card-foreground ${className}`}
    >
      <button
        ref={toggleRef}
        type="button"
        data-toggle
        aria-expanded={isExpanded}
        aria-controls={drawerId}
        onClick={() => setExpanded(!isExpanded)}
        className="group flex w-full cursor-pointer items-start justify-between gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex min-w-0 items-baseline gap-1.5 text-xs">
          <Roll
            slot="label"
            text={highlighted ? highlighted.label : label}
            direction={highlighted ? "up" : "down"}
            reduced={reduced}
            duration={280}
            className={`font-mono uppercase tracking-wider transition-colors duration-200 ${
              highlighted ? "text-[#ebe2be]" : "text-slate-400"
            }`}
          />
          {period && <span className="truncate font-mono text-[10px] text-slate-500">· {period}</span>}
        </span>
        <span
          aria-hidden="true"
          className="-mr-1 -mt-1 flex size-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition-colors duration-200 group-hover:bg-white/8 group-hover:text-white"
        >
          <ChevronDown
            className={`size-3.5 transition-transform duration-300 ease-out ${isExpanded ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <Roll
          slot="value"
          text={fmt(shownValue)}
          sizer={sizer}
          direction={highlighted ? "up" : "down"}
          reduced={reduced}
          duration={360}
          className="font-mono text-2xl font-bold leading-[1.2] tracking-tight text-white tabular-nums sm:text-3xl"
        />
        {delta && <DeltaChip delta={delta} />}
      </div>

      <div
        ref={drawerRef}
        id={drawerId}
        data-drawer
        data-state={state}
        role="region"
        aria-label={`Breakdown of ${label}`}
        aria-hidden={closed}
        inert={closed}
        className="overflow-hidden data-[state=closed]:invisible data-[state=closed]:h-0"
      >
        <div ref={innerRef} data-drawer-inner className="pt-3.5">
          <div data-bar aria-hidden="true" onPointerLeave={leaveToFocused} className="flex h-2 gap-0.5">
            {segments.map((segment, index) => (
              <span
                key={segment.id}
                ref={(node) => {
                  barRefs.current[index] = node;
                }}
                data-segment-bar={segment.id}
                data-highlight={mark(segment.id)}
                onPointerEnter={() => emitHighlight(segment.id, "pointer")}
                onClick={() => onSegmentSelect?.(segment.id)}
                style={{
                  flexGrow: total > 0 ? Math.max(0, segment.value) / total : 0,
                  flexBasis: 0,
                  minWidth: segment.value > 0 ? 4 : 0,
                }}
                className={`h-full origin-left cursor-pointer rounded-full transition-[translate,opacity,filter] duration-200 ease-out data-[highlight=other]:opacity-40 data-[highlight=true]:-translate-y-0.5 data-[highlight=true]:brightness-125 ${
                  BG[segment.color ?? TONES[index % TONES.length] ?? "chart-1"]
                }`}
              />
            ))}
          </div>
          <ul
            data-legend
            role="list"
            aria-label={`${label} by stage`}
            onKeyDown={onLegendKeyDown}
            onPointerLeave={leaveToFocused}
            onBlur={(event) => {
              if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) {
                emitHighlight(null, "focus");
              }
            }}
            className="-mx-2 mt-2.5 space-y-0.5"
          >
            {segments.map((segment, index) => (
              <li key={segment.id} role="listitem">
                <button
                  ref={(node) => {
                    itemRefs.current[index] = node;
                  }}
                  type="button"
                  data-segment={segment.id}
                  data-highlight={mark(segment.id)}
                  data-percent={shares[index] ?? 0}
                  tabIndex={index === tabbable ? 0 : -1}
                  onPointerEnter={() => emitHighlight(segment.id, "pointer")}
                  onFocus={() => emitHighlight(segment.id, "focus")}
                  onClick={() => onSegmentSelect?.(segment.id)}
                  className="group flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs outline-none transition-[opacity,background-color] duration-200 hover:bg-white/6 focus-visible:ring-2 focus-visible:ring-ring data-[highlight=other]:opacity-45 data-[highlight=true]:bg-white/8"
                >
                  <span
                    aria-hidden="true"
                    className={`size-2 shrink-0 rounded-full transition-transform duration-200 group-data-[highlight=true]:scale-125 ${
                      BG[segment.color ?? TONES[index % TONES.length] ?? "chart-1"]
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-200">{segment.label}</span>
                  <span className="w-9 shrink-0 text-right font-mono tabular-nums text-slate-400">
                    {shares[index] ?? 0}%
                  </span>
                  <span className="w-20 shrink-0 text-right font-mono tabular-nums text-slate-100">
                    {fmt(segment.value)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}

export default BreakdownStatCard;
