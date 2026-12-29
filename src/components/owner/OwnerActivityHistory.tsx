"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Clock, History, RefreshCw } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import type { PersistedActivityRow } from "@/lib/owner/activity-log";
import type { OwnerActivityEntry } from "@/lib/owner/chapter-registry";

interface QuizVersionSummary {
  id: string;
  version: number;
  status: "published" | "archived";
  title: string;
  publishedAt: string | null;
}

interface OwnerActivityHistoryProps {
  sessionEvents: OwnerActivityEntry[];
}

export function OwnerActivityHistory({
  sessionEvents,
}: OwnerActivityHistoryProps) {
  const [entries, setEntries] = useState<PersistedActivityRow[]>([]);
  const [migrationPending, setMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [area, setArea] = useState("all");
  const [action, setAction] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "failed">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [quizVersions, setQuizVersions] = useState<QuizVersionSummary[]>([]);

  const loadActivity = useCallback(
    async (
      targetPage: number,
      targetArea: string,
      targetAction: string,
      targetStatus = statusFilter,
      targetQuery = searchQuery,
      targetFrom = dateFrom,
      targetTo = dateTo,
    ) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          pageSize: "20",
        });
        if (targetArea !== "all") params.set("area", targetArea);
        if (targetAction !== "all") params.set("action", targetAction);
        if (targetStatus === "failed") params.set("status", "failed");
        if (targetQuery.trim()) params.set("q", targetQuery.trim());
        if (targetFrom) params.set("from", targetFrom);
        if (targetTo) params.set("to", targetTo);

        const res = await fetch(`/api/owner/activity?${params.toString()}`);
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          migrationPending?: boolean;
          entries?: PersistedActivityRow[];
          pagination?: { page: number; totalPages: number; total: number };
          error?: string;
        } | null;

        if (!res.ok || !data?.ok) {
          setError(data?.error ?? "Unable to load persistent activity history.");
          return;
        }
        setMigrationPending(Boolean(data.migrationPending));
        setEntries(data.entries ?? []);
        setPage(data.pagination?.page ?? 1);
        setTotalPages(data.pagination?.totalPages ?? 1);
        setTotal(data.pagination?.total ?? 0);
      } catch {
        setError("Network error while loading activity history.");
      } finally {
        setLoading(false);
      }
    },
    [dateFrom, dateTo, searchQuery, statusFilter],
  );

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "20",
    });
    if (area !== "all") params.set("area", area);
    if (action !== "all") params.set("action", action);
    if (statusFilter === "failed") params.set("status", "failed");
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (dateFrom) params.set("from", dateFrom);
    if (dateTo) params.set("to", dateTo);

    fetch(`/api/owner/activity?${params.toString()}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          migrationPending?: boolean;
          entries?: PersistedActivityRow[];
          pagination?: { page: number; totalPages: number; total: number };
          error?: string;
        } | null;
        if (!active) return;
        if (!res.ok || !data?.ok) {
          setError(data?.error ?? "Unable to load persistent activity history.");
          return;
        }
        setError(null);
        setMigrationPending(Boolean(data.migrationPending));
        setEntries(data.entries ?? []);
        setPage(data.pagination?.page ?? 1);
        setTotalPages(data.pagination?.totalPages ?? 1);
        setTotal(data.pagination?.total ?? 0);
      })
      .catch(() => {
        if (active) setError("Network error while loading activity history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [action, area, dateFrom, dateTo, page, searchQuery, statusFilter]);

  useEffect(() => {
    let active = true;
    fetch("/api/owner/quiz/draft")
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          versions?: QuizVersionSummary[];
        } | null;
        if (active && res.ok && data?.ok) {
          setQuizVersions(data.versions ?? []);
        }
      })
      .catch(() => {
        // Non-blocking supplementary history
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-rose-500">
              <History className="h-4 w-4" />
              <p className="text-xs font-semibold uppercase tracking-[0.22em]">
                Activity History
              </p>
            </div>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Audit Trail &amp; Publications
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Append-only, sanitized log of successful owner actions across
              Timeline, Memories, Reasons, Quiz, Chapter Editors, and Media.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadActivity(page, area, action)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:border-rose-400/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setPage(1);
              setSearchQuery(e.target.value);
            }}
            placeholder="Search summaries…"
            aria-label="Search activity history"
            className="min-h-[44px] min-w-[180px] flex-1 rounded-full border border-rose-400/25 bg-cream-50 px-4 py-2 text-xs text-ink-900 focus:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
          />

          <select
            value={area}
            onChange={(e) => {
              setPage(1);
              setArea(e.target.value);
            }}
            aria-label="Filter activity by area"
            className="rounded-full border border-rose-400/25 bg-cream-50 px-4 py-2 text-xs font-medium text-ink-900"
          >
            <option value="all">All areas</option>
            <option value="timeline">Timeline</option>
            <option value="memories">Memories</option>
            <option value="reasons">Reasons</option>
            <option value="quiz">Quiz</option>
            <option value="chapter">Chapters</option>
            <option value="media">Media</option>
          </select>

          <select
            value={action}
            onChange={(e) => {
              setPage(1);
              setAction(e.target.value);
            }}
            aria-label="Filter activity by action"
            className="rounded-full border border-rose-400/25 bg-cream-50 px-4 py-2 text-xs font-medium text-ink-900"
          >
            <option value="all">All actions</option>
            <option value="create">Create</option>
            <option value="update">Update</option>
            <option value="delete">Delete</option>
            <option value="reorder">Reorder</option>
            <option value="save_draft">Save Draft</option>
            <option value="publish">Publish</option>
            <option value="restore">Restore</option>
            <option value="media_delete">Media Delete</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value === "failed" ? "failed" : "all");
            }}
            aria-label="Filter activity by outcome"
            className="rounded-full border border-rose-400/25 bg-cream-50 px-4 py-2 text-xs font-medium text-ink-900"
          >
            <option value="all">All outcomes</option>
            <option value="failed">Failed only</option>
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setPage(1);
              setDateFrom(e.target.value);
            }}
            aria-label="Activity from date"
            className="rounded-full border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setPage(1);
              setDateTo(e.target.value);
            }}
            aria-label="Activity to date"
            className="rounded-full border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
          />
        </div>

        {migrationPending ? (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-400/30 bg-warm-100/90 p-3.5 text-xs text-ink-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong>Migration pending:</strong> Apply{" "}
              <code>20261222100200_owner_activity_log.sql</code> after approval
              to persist cross-session activity history. Session activity and
              persisted Quiz publications are shown below in the meantime.
            </span>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 text-xs text-rose-600">
            {error}
          </p>
        ) : null}
      </GlassCard>

      <GlassCard className="p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-xl font-medium text-ink-900">
            Persisted Activity Log ({total})
          </h3>
          {totalPages > 1 ? (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer rounded-full border border-rose-400/30 bg-white px-3 py-1 disabled:opacity-40"
              >
                Prev
              </button>
              <span className="text-ink-700">
                Page {page}/{totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer rounded-full border border-rose-400/30 bg-white px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
        </div>

        {loading ? (
          <p className="mt-3 text-xs text-ink-500">Loading activity log…</p>
        ) : entries.length === 0 ? (
          <p className="mt-3 text-xs text-ink-500">
            No persisted activity entries match this filter yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/20 bg-cream-50/85 px-4 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className="rounded-full bg-blush-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-rose-600">
                    {entry.area}
                  </span>{" "}
                  <span className="font-semibold text-ink-900">
                    {entry.action}
                  </span>
                  <span className="text-ink-700"> — {entry.summary}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
                  <Clock className="h-3 w-3" />
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <GlassCard className="p-6">
        <h3 className="font-display text-xl font-medium text-ink-900">
          Current Session Activity
        </h3>
        {sessionEvents.length === 0 ? (
          <p className="mt-2 text-xs text-ink-500">
            No edits or publications recorded in this browser session yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {sessionEvents.map((event) => (
              <div
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/20 bg-cream-50/85 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-rose-600">
                    {event.area}
                  </span>{" "}
                  · <span className="font-medium text-ink-900">{event.action}</span>
                  {event.detail ? (
                    <span className="text-ink-700"> — {event.detail}</span>
                  ) : null}
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
                  <Clock className="h-3 w-3" />
                  {new Date(event.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      <GlassCard className="p-6">
        <h3 className="font-display text-xl font-medium text-ink-900">
          Persisted Quiz Publication History
        </h3>
        {quizVersions.length === 0 ? (
          <p className="mt-2 text-xs text-ink-500">
            No persisted quiz publications recorded yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {quizVersions.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/20 bg-cream-50/85 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-ink-900">
                    Quiz v{v.version} ({v.status})
                  </span>{" "}
                  · <span className="text-ink-700">{v.title}</span>
                </div>
                {v.publishedAt ? (
                  <span className="text-[11px] text-ink-500">
                    {new Date(v.publishedAt).toLocaleString()}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
