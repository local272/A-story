"use client";

import { CalendarHeart, Eye, Heart, ImageIcon } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import type { LoveReasonItem, MemoryItem, TimelineEventItem } from "@/lib/story/types";

interface OwnerDashboardSummaryProps {
  timeline: TimelineEventItem[];
  memories: MemoryItem[];
  reasons: LoveReasonItem[];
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
    <GlassCard className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-500">
            {title}
          </p>
          <p className="mt-2 font-display text-3xl font-medium text-ink-900">
            {total}
          </p>
          <p className="mt-1 text-xs text-ink-600">
            {published} published, {total - published} draft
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
  onOpenWorkspace,
}: OwnerDashboardSummaryProps) {
  const publishedTimeline = timeline.filter((item) => item.isPublished).length;
  const publishedMemories = memories.filter((item) => item.isPublished).length;
  const publishedReasons = reasons.filter((item) => item.isPublished).length;

  const comingSoon = [
    "Progression Testing",
    "Preview Tools",
    "Media Library",
    "System Health",
    "Activity History",
    "Birthday Readiness",
  ];

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
          Owner Dashboard
        </p>
        <h2 className="mt-2 font-display text-2xl font-medium text-ink-900">
          Studio overview
        </h2>
        <p className="mt-2 text-sm text-ink-700">
          Review content counts, open existing workspaces, and see which advanced
          tools are planned.
        </p>
      </GlassCard>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          title="Timeline milestones"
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
      </div>

      <GlassCard className="p-6">
        <h3 className="font-display text-xl font-medium text-ink-900">
          Available workspaces
        </h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onOpenWorkspace("preview")}
            className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-2xl border border-rose-400/20 bg-white/80 px-4 py-3 text-left transition hover:bg-white"
          >
            <Eye className="h-4 w-4 text-rose-500" />
            <span className="text-sm font-medium text-ink-900">
              Guest Preview
            </span>
          </button>
        </div>
      </GlassCard>

      <GlassCard className="p-6">
        <h3 className="font-display text-xl font-medium text-ink-900">
          Coming soon
        </h3>
        <p className="mt-2 text-sm text-ink-700">
          These workspaces are planned but are not available yet.
        </p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {comingSoon.map((item) => (
            <li
              key={item}
              className="rounded-2xl border border-rose-400/15 bg-white/60 px-4 py-3 text-sm text-ink-600"
            >
              {item}
            </li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
}