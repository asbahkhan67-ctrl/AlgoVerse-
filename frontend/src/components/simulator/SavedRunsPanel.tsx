"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookmarkPlus,
  Check,
  History,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  ApiError,
  deleteSavedRun,
  listSavedRuns,
  saveRunOnServer,
  type CreateRunPayload,
  type SavedRun,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/useAuthStore";

interface SavedRunsControlsProps {
  buildPayload: () => CreateRunPayload;
  disabled?: boolean;
  historyOpen: boolean;
  onToggleHistory: () => void;
  onSaved?: (run: SavedRun) => void;
  onStatusError?: (message: string | null) => void;
}

export function SaveRunAndHistoryButtons({
  buildPayload,
  disabled = false,
  historyOpen,
  onToggleHistory,
  onSaved,
  onStatusError,
}: SavedRunsControlsProps) {
  const token = useAuthStore((s) => s.token);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const handleSave = async () => {
    if (saving || disabled) return;
    setSaving(true);
    onStatusError?.(null);
    try {
      const created = await saveRunOnServer(buildPayload(), token);
      setJustSaved(true);
      onSaved?.(created);
      window.setTimeout(() => setJustSaved(false), 2200);
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        onStatusError?.(
          "Backend (:8000) is offline — start FastAPI to save runs."
        );
      } else {
        onStatusError?.(
          err instanceof Error ? err.message : "Could not save run."
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={disabled || saving}
        onClick={() => void handleSave()}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-3 font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-40",
          justSaved
            ? "border-[#5ea4ff]/50 bg-[#162238] text-[#93c5fd]"
            : "border-white/12 bg-[#141821] text-slate-200 hover:border-white/30 hover:text-white"
        )}
      >
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : justSaved ? (
          <Check className="h-3.5 w-3.5 text-[#5ea4ff]" />
        ) : (
          <BookmarkPlus className="h-3.5 w-3.5" />
        )}
        {justSaved ? "Saved" : "Save Run"}
      </button>

      <button
        type="button"
        onClick={onToggleHistory}
        aria-expanded={historyOpen}
        className={cn(
          "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-3 font-mono text-xs transition-colors",
          historyOpen
            ? "border-[#ebe2be]/50 bg-[#ebe2be] font-semibold text-[#14161b]"
            : "border-white/12 bg-[#141821] text-slate-200 hover:border-white/30 hover:text-white"
        )}
      >
        <History className="h-3.5 w-3.5" />
        History
      </button>
    </>
  );
}

interface SavedRunsHistoryListProps {
  runs: SavedRun[];
  loading: boolean;
  offline: boolean;
  error: string | null;
  onRefresh: () => void;
  onDeleteRun: (id: number) => Promise<void>;
  onLoadRun?: (run: SavedRun) => void;
  canLoadRun?: (run: SavedRun) => boolean;
}

export function SavedRunsHistoryList({
  runs,
  loading,
  offline,
  error,
  onRefresh,
  onDeleteRun,
  onLoadRun,
  canLoadRun,
}: SavedRunsHistoryListProps) {
  const [deletingId, setDeletingId] = useState<number | null>(null);

  return (
    <div className="mt-3 border-t border-white/8 pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-slate-300">
          Saved Run History {runs.length > 0 ? `(${runs.length})` : ""}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-6 cursor-pointer items-center gap-1 rounded border border-white/10 bg-[#141821] px-2 font-mono text-[10px] text-slate-400 hover:border-white/25 hover:text-white disabled:opacity-50"
        >
          <RotateCcw className={cn("h-3 w-3", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {offline ? (
        <p className="rounded-lg border border-white/10 bg-[#11151d] px-3 py-2 font-mono text-[11px] text-slate-400">
          Backend (:8000) is offline — run <code className="text-slate-200">.\start-algoverse.ps1</code> to save and view run history.
        </p>
      ) : error ? (
        <p role="alert" className="text-xs text-[#f19b85]">
          {error}
        </p>
      ) : loading && runs.length === 0 ? (
        <div className="flex items-center gap-2 py-2 font-mono text-[11px] text-slate-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Loading saved runs...
        </div>
      ) : runs.length === 0 ? (
        <p className="font-mono text-[11px] text-slate-500">
          No saved runs yet. Click <strong>Save Run</strong> above to record this trace.
        </p>
      ) : (
        <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
          {runs.map((saved) => {
            const loadable = Boolean(onLoadRun && (!canLoadRun || canLoadRun(saved)));
            return (
              <div
                key={saved.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#12151d] px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-medium text-white">
                      {saved.title}
                    </span>
                    <span className="rounded border border-white/10 bg-[#0b0e14] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {saved.algorithm}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                    {saved.itemCount} {saved.dataType} · {saved.comparisons} cmps ·{" "}
                    {saved.swaps} swaps · {saved.totalUs.toFixed(1)} µs
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {loadable && onLoadRun && (
                    <button
                      type="button"
                      onClick={() => onLoadRun(saved)}
                      className="h-7 cursor-pointer rounded border border-[#5ea4ff]/35 bg-[#162238] px-2.5 font-mono text-[10px] font-medium text-[#93c5fd] hover:border-[#5ea4ff] hover:text-white"
                    >
                      Load
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={deletingId === saved.id}
                    aria-label={`Delete saved run ${saved.title}`}
                    onClick={async () => {
                      setDeletingId(saved.id);
                      try {
                        await onDeleteRun(saved.id);
                      } finally {
                        setDeletingId(null);
                      }
                    }}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-white/10 bg-[#171b24] text-slate-400 hover:border-[#d95f43]/50 hover:text-[#d95f43] disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function useSavedRunsHistory(enabled: boolean) {
  const token = useAuthStore((s) => s.token);
  const [runs, setRuns] = useState<SavedRun[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listSavedRuns(token);
      setRuns(list);
      setOffline(false);
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        setOffline(true);
      } else {
        setError(err instanceof Error ? err.message : "Failed to load run history.");
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    (async () => {
      try {
        const list = await listSavedRuns(token);
        if (!active) return;
        setRuns(list);
        setOffline(false);
        setError(null);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.offline) {
          setOffline(true);
        } else {
          setError(err instanceof Error ? err.message : "Failed to load run history.");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [enabled, token]);

  const prependRun = useCallback((run: SavedRun) => {
    setRuns((prev) => [run, ...prev.filter((r) => r.id !== run.id)]);
    setOffline(false);
  }, []);

  const removeRun = useCallback(
    async (id: number) => {
      await deleteSavedRun(id, token);
      setRuns((prev) => prev.filter((r) => r.id !== id));
    },
    [token]
  );

  return {
    runs,
    loading,
    offline,
    error,
    refresh,
    prependRun,
    removeRun,
  };
}
