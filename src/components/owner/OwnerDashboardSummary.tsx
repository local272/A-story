"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CalendarHeart,
  CheckCircle2,
  Eye,
  Heart,
  HelpCircle,
  History,
  ImageIcon,
  Layers,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import type { PersistedActivityRow } from "@/lib/owner/activity-log";
import {
  OWNER_CHAPTER_REGISTRY,
  evaluateChapterReadiness,
  type OwnerActivityEntry,
} from "@/lib/owner/chapter-registry";
import type {
  LoveReasonItem,
  MemoryItem,
  StoryContentBundle,
  TimelineEventItem,
} from "@/lib/story/types";

interface OwnerDashboardSummaryProps {
  timeline: TimelineEventItem[];
  memories: MemoryItem[];
  reasons: LoveReasonItem[];
  storyContent: StoryContentBundle;
  hasPublishedQuiz: boolean;
  recentActivity: OwnerActivityEntry[];
  onOpenWorkspace: (workspace: string) => void;
}

function SummaryCard({
  title,
  total,
  published,
  icon: Icon,
  workspace,
  onOpenWorkspace,
}: {
  title: string;
  total: number;
  published: number;
  icon: typeof CalendarHeart;
  workspace: string;
  onOpenWorkspace: (workspace: string) => void;
}) {
  return (
    <GlassCard variant="editorial" className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-500">
            {title}
          </p>
          <p className="mt-2 font-display text-3xl font-medium text-ink-900">
            {total}
          </p>
          <p className="mt-1 text-xs text-ink-700">
            {published} published, {Math.max(0, total - published)} draft
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-rose-400/25 bg-white text-rose-500">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <button
        type="button"
        onClick={() => onOpenWorkspace(workspace)}
        className="mt-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:bg-cream-100"
      >
        Open workspace
      </button>
    </GlassCard>
  );
}

export function OwnerDashboardSummary({
  timeline,
  memories,
  reasons,
  storyContent,
  hasPublishedQuiz,
  recentActivity,
  onOpenWorkspace,
}: OwnerDashboardSummaryProps) {
  const publishedTimeline = timeline.filter((item) => item.isPublished).length;
  const publishedMemories = memories.filter((item) => item.isPublished).length;
  const publishedReasons = reasons.filter((item) => item.isPublished).length;

  const readinessReports = OWNER_CHAPTER_REGISTRY.map((chapter) => ({
    chapter,
    report: evaluateChapterReadiness(chapter, storyContent, {
      hasPublishedQuiz,
    }),
  }));

  const readyCount = readinessReports.filter(
    (r) => r.report.level === "ready",
  ).length;
  const warnings = readinessReports.filter(
    (r) => r.report.level === "attention" || r.report.level === "sample",
  );

  const [liveHealth, setLiveHealth] = useState<{
    ok: boolean;
    dbConnected: boolean;
    storagePrivate: boolean;
    brokenCount: number;
  } | null>(null);
  const [persistedActivity, setPersistedActivity] = useState<
    PersistedActivityRow[]
  >([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/owner/health").then((r) => r.json().catch(() => null)),
      fetch("/api/owner/activity?page=1&pageSize=6").then((r) =>
        r.json().catch(() => null),
      ),
    ])
      .then(([healthData, actData]) => {
        if (!active) return;
        if (healthData && typeof healthData.ok === "boolean") {
          setLiveHealth({
            ok: Boolean(healthData.ok),
            dbConnected: Boolean(healthData.database?.connected),
            storagePrivate: Boolean(
              healthData.storage?.accessible && healthData.storage?.isPrivate,
            ),
            brokenCount: Number(healthData.brokenReferences?.brokenCount ?? 0),
          });
        }
        if (actData?.ok && Array.isArray(actData.entries)) {
          setPersistedActivity(actData.entries);
        }
      })
      .catch(() => {
        // Non-blocking dashboard enrichment
      });
    return () => {
      active = false;
    };
  }, []);

  const guestReadyCount = readinessReports.filter(
    (r) => r.report.guestAccessible && r.report.contentPublished,
  ).length;
  const failedPersistedCount = persistedActivity.filter((e) =>
    e.summary.startsWith("[FAILED]"),
  ).length;

  return (
    <div className="space-y-6">
      <GlassCard variant="silk" className="p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
          Owner Control Centre
        </p>
        <h2 className="mt-2 font-display text-2xl font-medium text-ink-900 sm:text-3xl">
          {readyCount} of {OWNER_CHAPTER_REGISTRY.length} Chapters Ready
        </h2>
        <p className="mt-2 text-sm text-ink-700">
          Manage live content, inspect all {OWNER_CHAPTER_REGISTRY.length}{" "}
          chapters, preview responsive guest states, and monitor system health.
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-rose-400/20 bg-white/80 px-3.5 py-2.5 text-xs">
            <p className="font-semibold text-ink-900">
              {guestReadyCount} Guest-Live
            </p>
            <p className="text-[11px] text-ink-600">
              Published &amp; guest-accessible
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/20 bg-white/80 px-3.5 py-2.5 text-xs">
            <p className="font-semibold text-ink-900">
              {liveHealth
                ? liveHealth.dbConnected && liveHealth.storagePrivate
                  ? "System Healthy"
                  : "Attention Needed"
                : "Checking…"}
            </p>
            <p className="text-[11px] text-ink-600">
              DB &amp; private Storage
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/20 bg-white/80 px-3.5 py-2.5 text-xs">
            <p className="font-semibold text-ink-900">
              {liveHealth ? `${liveHealth.brokenCount} Broken Refs` : "Scanning…"}
            </p>
            <p className="text-[11px] text-ink-600">Media integrity</p>
          </div>
          <div className="rounded-2xl border border-rose-400/20 bg-white/80 px-3.5 py-2.5 text-xs">
            <p className="font-semibold text-ink-900">
              {failedPersistedCount} Recent Failures
            </p>
            <p className="text-[11px] text-ink-600">Latest audit entries</p>
          </div>
        </div>
      </GlassCard>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Timeline"
          total={timeline.length}
          published={publishedTimeline}
          icon={CalendarHeart}
          workspace="timeline"
          onOpenWorkspace={onOpenWorkspace}
        />
        <SummaryCard
          title="Memories"
          total={memories.length}
          published={publishedMemories}
          icon={ImageIcon}
          workspace="memories"
          onOpenWorkspace={onOpenWorkspace}
        />
        <SummaryCard
          title="Love reasons"
          total={reasons.length}
          published={publishedReasons}
          icon={Heart}
          workspace="reasons"
          onOpenWorkspace={onOpenWorkspace}
        />
        <SummaryCard
          title="Chapter 4 Quiz"
          total={storyContent.quiz?.questions.length ?? 0}
          published={hasPublishedQuiz ? (storyContent.quiz?.questions.length ?? 0) : 0}
          icon={HelpCircle}
          workspace="quiz"
          onOpenWorkspace={onOpenWorkspace}
        />
      </div>

      {/* Warnings & Launch Blockers */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {warnings.length > 0 ? (
              <AlertTriangle className="h-4 w-4 text-rose-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-rose-500" />
            )}
            <h3 className="font-display text-xl font-medium text-ink-900">
              Launch Warnings &amp; Readiness
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onOpenWorkspace("birthday-readiness")}
            className="cursor-pointer text-xs font-semibold text-rose-600 hover:underline"
          >
            Full checklist
          </button>
        </div>

        {warnings.length === 0 ? (
          <p className="mt-2 text-xs text-ink-700">
            All built chapters have live content ready for guests.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {warnings.slice(0, 5).map(({ chapter, report }) => (
              <li
                key={chapter.slug}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/20 bg-cream-50/85 px-4 py-2.5 text-xs"
              >
                <span>
                  <strong className="text-ink-900">
                    {chapter.order}. {chapter.title}:
                  </strong>{" "}
                  <span className="text-ink-700">{report.summary}</span>
                </span>
                {chapter.editorWorkspace ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenWorkspace(chapter.editorWorkspace as string)
                    }
                    className="cursor-pointer font-semibold text-rose-600 hover:underline"
                  >
                    Fix now
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </GlassCard>

      {/* Quick Workspaces & Recent Activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard className="p-6">
          <h3 className="font-display text-xl font-medium text-ink-900">
            Studio Workspaces
          </h3>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {[
              { id: "chapters", label: "Chapter Management", icon: Layers },
              { id: "media-library", label: "Media Library", icon: ImageIcon },
              { id: "preview", label: "Preview Studio", icon: Eye },
              { id: "system-health", label: "System Health", icon: Activity },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenWorkspace(item.id)}
                  className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-2xl border border-rose-400/20 bg-white/80 px-4 py-2.5 text-left text-xs font-semibold text-ink-900 transition hover:bg-white"
                >
                  <Icon className="h-4 w-4 text-rose-500" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-medium text-ink-900">
              Recent Activity
            </h3>
            <button
              type="button"
              onClick={() => onOpenWorkspace("activity-history")}
              className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
            >
              <History className="h-3.5 w-3.5" />
              View all
            </button>
          </div>
          {persistedActivity.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {persistedActivity.slice(0, 4).map((entry) => {
                const isFailed = entry.summary.startsWith("[FAILED]");
                return (
                  <li
                    key={entry.id}
                    className={`rounded-2xl border px-3.5 py-2 text-xs ${
                      isFailed
                        ? "border-rose-500/35 bg-rose-50/80 text-rose-700"
                        : "border-rose-400/15 bg-cream-50/80 text-ink-700"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-rose-600">
                        {entry.area} · {entry.action}
                      </span>
                      {entry.ownerEmail ? (
                        <span className="text-[10px] text-ink-500">
                          {entry.ownerEmail}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate">{entry.summary}</p>
                  </li>
                );
              })}
            </ul>
          ) : recentActivity.length === 0 ? (
            <p className="mt-3 text-xs text-ink-500">
              No actions recorded yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {recentActivity.slice(0, 4).map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-2xl border border-rose-400/15 bg-cream-50/80 px-3.5 py-2 text-xs text-ink-700"
                >
                  <span className="font-semibold text-rose-600">
                    {entry.area}
                  </span>{" "}
                  · {entry.action}
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </div>
  );
}