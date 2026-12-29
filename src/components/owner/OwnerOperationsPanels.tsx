"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  HardDrive,
  Image as ImageIcon,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import {
  OWNER_CHAPTER_REGISTRY,
  evaluateChapterReadiness,
  type CmsEditorWorkspace,
} from "@/lib/owner/chapter-registry";
import type { StoryContentBundle } from "@/lib/story/types";

interface MediaAsset {
  path: string;
  folder: "memories" | "timeline";
  name: string;
  createdAt: string | null;
  sizeBytes: number | null;
  signedUrl: string | null;
  signedUrlError?: boolean;
  usedBy: Array<{
    type: "timeline" | "memory" | "chapter" | "chapter_settings" | "site_design";
    id: string;
    title: string;
  }>;
}

interface MediaLibrarySummary {
  total: number;
  used: number;
  unused: number;
  filteredTotal: number;
  signedUrlFailures: number;
  maybeTruncated: boolean;
}

interface HealthResponse {
  ok: boolean;
  checkedAt?: string;
  config: {
    supabaseConfigured: boolean;
    serviceRoleConfigured: boolean;
    guestAuthConfigured: boolean;
    sessionSecretConfigured: boolean;
    ownerGuardConfigured: boolean;
  };
  database: { connected: boolean; error: string | null };
  storage: {
    accessible: boolean;
    bucket?: string;
    isPrivate?: boolean | null;
    error: string | null;
  };
  migrations?: {
    chapterContentReady: boolean;
    ownerActivityLogReady: boolean;
    swapReasonsRpcReady?: boolean;
    chapterContentState?: string;
    ownerActivityLogState?: string;
    swapReasonsRpcState?: string;
    chapterSaveRpcState?: string;
    chapterPublishRpcState?: string;
    chapterRestoreRpcState?: string;
  };
  counts: {
    timelineTotal: number;
    timelinePublished: number;
    memoriesTotal: number;
    memoriesPublished: number;
    reasonsTotal: number;
    reasonsPublished: number;
    quizHasPublished: boolean;
    quizHasDraft: boolean;
  } | null;
  mediaSampleCheck?: {
    checked: boolean;
    ok: boolean;
    detail: string;
  };
  brokenReferences?: {
    checked: boolean;
    totalReferenced: number;
    brokenCount: number;
    brokenPaths: string[];
  };
}

function formatAspectRatio(w: number, h: number): string {
  if (!w || !h) return "";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(w, h);
  return `${Math.round(w / d)}:${Math.round(h / d)}`;
}

export function OwnerMediaLibrary() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [summary, setSummary] = useState<MediaLibrarySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [replacingPath, setReplacingPath] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<
    Record<string, { w: number; h: number }>
  >({});
  const [filter, setFilter] = useState<"all" | "unused" | "used">("all");
  const [folder, setFolder] = useState<"all" | "memories" | "timeline">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadAssets = useCallback(
    async (
      targetPage: number,
      targetFilter: "all" | "unused" | "used",
      targetFolder: "all" | "memories" | "timeline",
      targetQuery = searchQuery,
    ) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          pageSize: "24",
          filter: targetFilter,
          folder: targetFolder,
        });
        if (targetQuery.trim()) params.set("q", targetQuery.trim());
        const res = await fetch(`/api/owner/media/library?${params.toString()}`);
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          usageChecked?: boolean;
          assets?: MediaAsset[];
          summary?: MediaLibrarySummary;
          pagination?: { page: number; totalPages: number };
          error?: string;
        } | null;
        if (!res.ok || !data?.ok || data.usageChecked === false) {
          setAssets([]);
          setError(data?.error ?? "Unable to load media library safely.");
          return;
        }
        setAssets(data.assets ?? []);
        setSummary(data.summary ?? null);
        setPage(data.pagination?.page ?? 1);
        setTotalPages(data.pagination?.totalPages ?? 1);
      } catch {
        setError("Network error while loading media library.");
      } finally {
        setLoading(false);
      }
    },
    [searchQuery],
  );

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "24",
      filter,
      folder,
    });
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    fetch(`/api/owner/media/library?${params.toString()}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          usageChecked?: boolean;
          assets?: MediaAsset[];
          summary?: MediaLibrarySummary;
          pagination?: { page: number; totalPages: number };
          error?: string;
        } | null;
        if (!active) return;
        if (!res.ok || !data?.ok || data.usageChecked === false) {
          setAssets([]);
          setError(data?.error ?? "Unable to load media library safely.");
          return;
        }
        setError(null);
        setAssets(data.assets ?? []);
        setSummary(data.summary ?? null);
        setPage(data.pagination?.page ?? 1);
        setTotalPages(data.pagination?.totalPages ?? 1);
      })
      .catch(() => {
        if (active) setError("Network error while loading media library.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filter, folder, page, searchQuery]);

  const handleReplace = async (asset: MediaAsset, file: File) => {
    setReplacingPath(asset.path);
    setError(null);
    setStatus(null);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", asset.folder);
      const upRes = await fetch("/api/owner/media", {
        method: "POST",
        body: form,
      });
      const upData = (await upRes.json().catch(() => null)) as {
        ok?: boolean;
        path?: string;
        error?: string;
      } | null;
      if (!upRes.ok || !upData?.ok || !upData.path) {
        setError(upData?.error ?? "Replacement upload failed.");
        return;
      }

      const swapRes = await fetch("/api/owner/media/replace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPath: asset.path, newPath: upData.path }),
      });
      const swapData = (await swapRes.json().catch(() => null)) as {
        ok?: boolean;
        updatedTimeline?: number;
        updatedMemories?: number;
        updatedChapters?: number;
        error?: string;
      } | null;
      if (!swapRes.ok || !swapData?.ok) {
        setError(swapData?.error ?? "Uploaded replacement, but reference swap failed.");
        return;
      }
      setStatus(
        `Replaced "${asset.name}" across ${swapData.updatedTimeline ?? 0} timeline, ${swapData.updatedMemories ?? 0} memories, and ${swapData.updatedChapters ?? 0} chapters.`,
      );
      await loadAssets(page, filter, folder, searchQuery);
    } catch {
      setError("Network error while replacing image.");
    } finally {
      setReplacingPath(null);
    }
  };

  const handleDelete = async (asset: MediaAsset) => {
    if (deletingPath || asset.usedBy.length > 0) return;
    if (
      !window.confirm(
        `Delete unused image "${asset.name}" permanently from private storage?`,
      )
    ) {
      return;
    }

    setDeletingPath(asset.path);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch("/api/owner/media/library", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: asset.path }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "Unable to delete image.");
        return;
      }
      setStatus(`Removed unused image "${asset.name}".`);
      await loadAssets(page, filter, folder);
    } catch {
      setError("Network error while deleting image.");
    } finally {
      setDeletingPath(null);
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="silk" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
              Media Library
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Private Storage Assets
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              {summary
                ? `${summary.total} scanned files · ${summary.used} in use · ${summary.unused} unused.`
                : "Checking private storage usage…"}{" "}
              Assets referenced by any timeline event or memory are protected
              from deletion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAssets(page, filter, folder)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:border-rose-400/60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `All (${summary?.total ?? assets.length})` },
                { id: "used", label: `In Use (${summary?.used ?? 0})` },
                { id: "unused", label: `Unused (${summary?.unused ?? 0})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPage(1);
                  setFilter(tab.id);
                }}
                className={`min-h-[44px] cursor-pointer rounded-full px-4 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 ${
                  filter === tab.id
                    ? "bg-rose-500 text-cream-50"
                    : "bg-cream-50 text-ink-700 hover:bg-blush-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setPage(1);
                setSearchQuery(e.target.value);
              }}
              placeholder="Search filename or usage…"
              aria-label="Search media library"
              className="min-h-[44px] rounded-full border border-rose-400/25 bg-cream-50 px-4 py-2 text-xs text-ink-900 focus:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
            />
            <select
              value={folder}
              onChange={(e) => {
                setPage(1);
                setFolder(e.target.value as "all" | "memories" | "timeline");
              }}
              aria-label="Filter media by folder"
              className="min-h-[44px] rounded-full border border-rose-400/25 bg-cream-50 px-4 py-2 text-xs font-medium text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
            >
              <option value="all">All folders</option>
              <option value="memories">Memories</option>
              <option value="timeline">Timeline</option>
            </select>
          </div>
        </div>

        {summary && summary.signedUrlFailures > 0 ? (
          <p className="mt-3 rounded-2xl border border-rose-400/30 bg-warm-100/90 px-4 py-2 text-xs text-rose-600">
            {summary.signedUrlFailures} preview URL(s) could not be signed. The
            files remain safely stored.
          </p>
        ) : null}

        {summary?.maybeTruncated ? (
          <p className="mt-3 rounded-2xl border border-rose-400/30 bg-warm-100/90 px-4 py-2 text-xs text-ink-800">
            Storage scan reached the per-folder scan cap (200 files). Filter by
            folder to inspect specific assets.
          </p>
        ) : null}

        {(() => {
          const sizeCounts = new Map<number, string[]>();
          for (const a of assets) {
            if (a.sizeBytes && a.sizeBytes > 0) {
              const list = sizeCounts.get(a.sizeBytes) ?? [];
              list.push(a.name);
              sizeCounts.set(a.sizeBytes, list);
            }
          }
          const dupGroups = Array.from(sizeCounts.values()).filter(
            (g) => g.length > 1,
          );
          if (dupGroups.length === 0) return null;
          return (
            <div className="mt-3 rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-xs text-ink-800">
              <span className="font-semibold text-rose-600">
                Duplicate-size candidates detected:
              </span>{" "}
              {dupGroups.map((g) => g.join(" & ")).join("; ")}. Consider
              consolidating with <strong>Replace</strong> before deleting unused
              copies.
            </div>
          );
        })()}

        {status ? (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-xs text-rose-600"
          >
            {status}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-rose-500/35 bg-white/95 px-4 py-2.5 text-xs text-rose-600"
          >
            {error}
          </p>
        ) : null}
      </GlassCard>

      {loading ? (
        <GlassCard className="p-6">
          <p className="text-sm text-ink-700">Loading private storage assets…</p>
        </GlassCard>
      ) : assets.length === 0 ? (
        <GlassCard className="p-6 text-center">
          <ImageIcon className="mx-auto h-7 w-7 text-rose-400" />
          <p className="mt-2 text-sm text-ink-700">
            No media files match this filter.
          </p>
        </GlassCard>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => {
              const inUse = asset.usedBy.length > 0;
              return (
                <GlassCard
                  key={asset.path}
                  className="flex flex-col overflow-hidden p-4"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-rose-400/15 bg-cream-100">
                    {asset.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={asset.signedUrl}
                        alt={asset.name}
                        onLoad={(e) => {
                          const img = e.currentTarget;
                          if (img.naturalWidth && img.naturalHeight) {
                            setDimensions((prev) => ({
                              ...prev,
                              [asset.path]: {
                                w: img.naturalWidth,
                                h: img.naturalHeight,
                              },
                            }));
                          }
                        }}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center px-3 text-center text-xs text-ink-500">
                        {asset.signedUrlError
                          ? "Signed URL failed"
                          : "Preview unavailable"}
                      </div>
                    )}
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-cream-50/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-rose-600">
                      {asset.folder}
                    </span>
                  </div>

                  <div className="mt-3 flex-1 space-y-1">
                    <p className="truncate text-xs font-semibold text-ink-900">
                      {asset.name}
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {asset.sizeBytes
                        ? `${Math.round(asset.sizeBytes / 1024)} KB`
                        : "Size unknown"}
                      {dimensions[asset.path]
                        ? ` · ${dimensions[asset.path].w}×${dimensions[asset.path].h} (${formatAspectRatio(dimensions[asset.path].w, dimensions[asset.path].h)})`
                        : ""}
                    </p>
                    {inUse ? (
                      <ul className="mt-1 space-y-0.5 text-[11px] text-ink-700">
                        {asset.usedBy.map((ref) => (
                          <li key={`${ref.type}-${ref.id}`}>
                            Used in {ref.type}:{" "}
                            <span className="font-medium">{ref.title}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[11px] font-medium text-rose-500">
                        Verified unused in database
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex gap-2 pt-2">
                    <label className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center rounded-full border border-rose-400/30 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 transition hover:bg-cream-100">
                      {replacingPath === asset.path ? "Replacing…" : "Replace"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        disabled={replacingPath === asset.path}
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) void handleReplace(asset, file);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={inUse || deletingPath === asset.path}
                      onClick={() => void handleDelete(asset)}
                      className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-400/30 bg-cream-50 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-blush-100 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {inUse
                        ? "Protected"
                        : deletingPath === asset.path
                          ? "Deleting…"
                          : "Delete"}
                    </button>
                  </div>
                </GlassCard>
              );
            })}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 text-xs">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="cursor-pointer rounded-full border border-rose-400/30 bg-white px-4 py-2 font-semibold text-rose-600 disabled:opacity-40"
              >
                Previous Page
              </button>
              <span className="text-ink-700">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="cursor-pointer rounded-full border border-rose-400/30 bg-white px-4 py-2 font-semibold text-rose-600 disabled:opacity-40"
              >
                Next Page
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export function OwnerSystemHealth() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const runCheck = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/health");
      const data = (await res.json().catch(() => null)) as HealthResponse | null;
      if (!res.ok || !data) {
        setError("Unable to complete system health check.");
        return;
      }
      setHealth(data);
    } catch {
      setError("Network error during health check.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/owner/health")
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as HealthResponse | null;
        if (!active) return;
        if (!res.ok || !data) {
          setError("Unable to complete system health check.");
          return;
        }
        setError(null);
        setHealth(data);
      })
      .catch(() => {
        if (active) setError("Network error during health check.");
      })
      .finally(() => {
        if (active) setLoading(false);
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
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
              System Health
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Live Diagnostics &amp; Configuration
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Checks database connectivity, private storage, signed URL probe,
              required configuration flags, and migration status without
              exposing secrets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void runCheck()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:border-rose-400/60"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-check
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-4 text-xs text-rose-600">
            {error}
          </p>
        ) : null}
      </GlassCard>

      {loading || !health ? (
        <GlassCard className="p-6">
          <p className="text-sm text-ink-700">Running diagnostics…</p>
        </GlassCard>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <GlassCard className="p-5">
            <div className="flex items-center gap-2 text-rose-500">
              <Database className="h-4 w-4" />
              <h3 className="font-display text-xl font-medium text-ink-900">
                Database
              </h3>
            </div>
            <p className="mt-2 text-sm text-ink-700">
              {health.database.connected
                ? "Connected and responding normally."
                : `Error: ${health.database.error ?? "Unavailable"}`}
            </p>
            {health.counts ? (
              <p className="mt-2 text-xs text-ink-500">
                Timeline: {health.counts.timelinePublished}/
                {health.counts.timelineTotal} · Memories:{" "}
                {health.counts.memoriesPublished}/{health.counts.memoriesTotal} ·
                Reasons: {health.counts.reasonsPublished}/10 · Quiz Published:{" "}
                {health.counts.quizHasPublished ? "Yes" : "No"}
              </p>
            ) : null}
          </GlassCard>

          <GlassCard className="p-5">
            <div className="flex items-center gap-2 text-rose-500">
              <HardDrive className="h-4 w-4" />
              <h3 className="font-display text-xl font-medium text-ink-900">
                Private Storage
              </h3>
            </div>
            <p className="mt-2 text-sm text-ink-700">
              {health.storage.accessible
                ? `Bucket "${health.storage.bucket}" accessible (${health.storage.isPrivate ? "private" : "WARNING: not private"}).`
                : `Error: ${health.storage.error ?? "Unavailable"}`}
            </p>
            {health.mediaSampleCheck ? (
              <p className="mt-2 text-xs text-ink-500">
                Signed URL probe: {health.mediaSampleCheck.detail}
              </p>
            ) : null}
            {health.brokenReferences ? (
              <div className="mt-2 text-xs">
                <p
                  className={
                    health.brokenReferences.brokenCount > 0
                      ? "font-semibold text-rose-600"
                      : "text-ink-600"
                  }
                >
                  Reference scan:{" "}
                  {health.brokenReferences.checked
                    ? `${health.brokenReferences.brokenCount} broken of ${health.brokenReferences.totalReferenced} referenced paths`
                    : "Not completed"}
                </p>
                {health.brokenReferences.brokenPaths.length > 0 ? (
                  <ul className="mt-1 list-disc pl-4 text-[11px] text-rose-600">
                    {health.brokenReferences.brokenPaths.map((p) => (
                      <li key={p}>
                        <code>{p}</code>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </GlassCard>

          {health.migrations ? (
            <GlassCard className="p-5 sm:col-span-2">
              <h3 className="font-display text-xl font-medium text-ink-900">
                Owner Studio 2.0 Migrations
              </h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {[
                  {
                    label: "chapter_content + RPCs",
                    state:
                      health.migrations.chapterContentState ??
                      (health.migrations.chapterContentReady ? "ready" : "missing"),
                  },
                  {
                    label: "owner_activity_log",
                    state:
                      health.migrations.ownerActivityLogState ??
                      (health.migrations.ownerActivityLogReady ? "ready" : "missing"),
                  },
                  {
                    label: "swap_love_reasons RPC",
                    state:
                      health.migrations.swapReasonsRpcState ??
                      (health.migrations.swapReasonsRpcReady ? "ready" : "missing"),
                  },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="flex items-center justify-between rounded-2xl border border-rose-400/20 bg-cream-50/85 px-3.5 py-2.5 text-xs"
                  >
                    <code className="font-medium text-ink-900">{m.label}</code>
                    <span className="font-semibold text-rose-600">
                      {m.state === "ready"
                        ? "Applied"
                        : m.state === "permission-denied"
                          ? "Permission Denied"
                          : m.state === "error"
                            ? "Error"
                            : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ) : null}

          <GlassCard className="p-5 sm:col-span-2">
            <div className="flex items-center gap-2 text-rose-500">
              <ShieldCheck className="h-4 w-4" />
              <h3 className="font-display text-xl font-medium text-ink-900">
                Required Configuration Flags
              </h3>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {[
                { label: "Supabase URL & Key", ok: health.config.supabaseConfigured },
                { label: "Service Role Key", ok: health.config.serviceRoleConfigured },
                { label: "Guest Passcode Hash", ok: health.config.guestAuthConfigured },
                { label: "Session Signing Secret", ok: health.config.sessionSecretConfigured },
                { label: "Owner Auth Guard", ok: health.config.ownerGuardConfigured },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-2 rounded-2xl border border-rose-400/20 bg-cream-50/85 px-3.5 py-2.5 text-xs"
                >
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-rose-500" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span className="font-medium text-ink-900">{item.label}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>
      )}
    </div>
  );
}

export function OwnerBirthdayReadiness({
  storyContent,
  hasPublishedQuiz,
  onOpenEditor,
}: {
  storyContent: StoryContentBundle;
  hasPublishedQuiz: boolean;
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
}) {
  const reports = OWNER_CHAPTER_REGISTRY.map((chapter) => ({
    chapter,
    report: evaluateChapterReadiness(chapter, storyContent, {
      hasPublishedQuiz,
    }),
  }));

  const launchReadyCount = reports.filter((r) => r.report.readyForLaunch).length;
  const publishedCount = reports.filter((r) => r.report.contentPublished).length;
  const guestAccessibleCount = reports.filter(
    (r) => r.report.guestAccessible,
  ).length;
  const sampleCount = reports.filter(
    (r) => r.report.isSampleContent && r.chapter.contentStatus !== "planned",
  ).length;
  const plannedCount = reports.filter(
    (r) => r.chapter.contentStatus === "planned",
  ).length;

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex items-center gap-2 text-rose-500">
          <Activity className="h-4 w-4" />
          <p className="text-xs font-semibold uppercase tracking-[0.22em]">
            Birthday Readiness
          </p>
        </div>
        <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
          {launchReadyCount} of {OWNER_CHAPTER_REGISTRY.length} Chapters
          Launch-Ready
        </h2>
        <p className="mt-1 text-xs text-ink-700">
          Only chapters that are configured, published, guest-accessible, and
          free of sample content or placeholder images count as launch-ready.
        </p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-5">
          {[
            { label: "Launch Ready", value: launchReadyCount },
            { label: "Published", value: publishedCount },
            { label: "Guest Open", value: guestAccessibleCount },
            { label: "Sample / Placeholder", value: sampleCount },
            { label: "Planned", value: plannedCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-rose-400/20 bg-cream-50/90 px-3.5 py-2.5"
            >
              <p className="text-lg font-semibold text-ink-900">{stat.value}</p>
              <p className="text-[11px] text-ink-600">{stat.label}</p>
            </div>
          ))}
        </div>
      </GlassCard>

      <div className="space-y-3">
        {reports.map(({ chapter, report }) => (
          <GlassCard key={chapter.slug} className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink-900">
                  {chapter.order}. {chapter.title}
                  <span
                    className={`ml-2 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      report.readyForLaunch
                        ? "bg-blush-200 text-rose-600"
                        : "bg-warm-100 text-rose-600"
                    }`}
                  >
                    {report.label}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-ink-700">{report.summary}</p>

                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-medium">
                  <span className="rounded-full bg-cream-100 px-2 py-0.5 text-ink-700">
                    Configured: {report.contentConfigured ? "Yes" : "No"}
                  </span>
                  <span className="rounded-full bg-cream-100 px-2 py-0.5 text-ink-700">
                    Published: {report.contentPublished ? "Yes" : "No"}
                  </span>
                  <span className="rounded-full bg-cream-100 px-2 py-0.5 text-ink-700">
                    Guest Open: {report.guestAccessible ? "Yes" : "No"}
                  </span>
                  <span className="rounded-full bg-cream-100 px-2 py-0.5 text-ink-700">
                    Content: {report.isSampleContent ? "Sample" : "Real"}
                  </span>
                  {report.hasPlaceholderImage ? (
                    <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-rose-600">
                      Placeholder Image
                    </span>
                  ) : null}
                </div>

                {report.blockers.length > 0 ? (
                  <ul className="mt-2 list-disc pl-5 text-[11px] text-rose-600">
                    {report.blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {chapter.editorWorkspace ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenEditor(chapter.editorWorkspace as CmsEditorWorkspace)
                  }
                  className="inline-flex min-h-[40px] cursor-pointer items-center rounded-full border border-rose-400/30 bg-white px-4 py-1.5 text-xs font-semibold text-rose-600 hover:border-rose-400/60"
                >
                  Edit Chapter
                </button>
              ) : null}
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
