"use client";

import { useMemo } from "react";
import { ArrowRight, CheckCircle2, ClipboardCheck, AlertTriangle } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import type { CmsEditorWorkspace } from "@/lib/owner/chapter-registry";
import { buildReleaseChecklist } from "@/lib/owner/release-checklist";
import type { StoryContentBundle } from "@/lib/story/types";

interface OwnerReleaseChecklistProps {
  storyContent: StoryContentBundle;
  hasPublishedQuiz: boolean;
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
}

export function OwnerReleaseChecklist({
  storyContent,
  hasPublishedQuiz,
  onOpenEditor,
}: OwnerReleaseChecklistProps) {
  const summary = useMemo(
    () =>
      buildReleaseChecklist({
        timeline: storyContent.timeline,
        memories: storyContent.memories,
        reasons: storyContent.reasons,
        hasPublishedQuiz,
        staticChapterDrafts: storyContent.staticChapterDrafts as
          | Record<string, unknown>
          | undefined,
        staticChapterMeta: storyContent.staticChapterMeta as
          | Record<
              string,
              { state?: string; isSampleContent?: boolean; error?: string | null }
            >
          | undefined,
        plannedChapterMeta: storyContent.plannedChapterMeta as
          | Record<string, { state?: string; isSampleContent?: boolean }>
          | undefined,
      }),
    [storyContent, hasPublishedQuiz],
  );

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              <ClipboardCheck className="h-3.5 w-3.5" />
              Chapter Readiness &amp; Release Checklist
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              16-Chapter Release Matrix (Chapters 1–12 &amp; 14–17)
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Tracks content completeness, media signing, design tokens,
              interactivity, mobile/accessibility readiness, and explicit
              publishing status.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-rose-400/20 bg-white/90 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Overall Readiness
            </p>
            <p className="mt-1 font-display text-2xl font-medium text-rose-600">
              {summary.averageScorePct}%
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/20 bg-white/90 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Published Chapters
            </p>
            <p className="mt-1 font-display text-2xl font-medium text-ink-900">
              {summary.publishedCount}/{summary.totalChapters}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/20 bg-white/90 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Zero-Warning Chapters
            </p>
            <p className="mt-1 font-display text-2xl font-medium text-ink-900">
              {summary.fullyReadyCount}/{summary.totalChapters}
            </p>
          </div>
        </div>
      </GlassCard>

      <div className="space-y-3">
        {summary.items.map((item) => (
          <GlassCard key={item.slug} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blush-100 text-xs font-semibold text-rose-600">
                    {item.order}
                  </span>
                  <h3 className="font-display text-lg font-medium text-ink-900">
                    {item.title}
                  </h3>
                  <span className="rounded-full bg-cream-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-600">
                    {item.scorePct}% ready
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                  {[
                    { label: "Content", ok: item.contentComplete },
                    { label: "Media", ok: item.mediaReady },
                    { label: "Design", ok: item.designReady },
                    { label: "Interactive", ok: item.interactiveReady },
                    { label: "Mobile", ok: item.mobileReady },
                    { label: "A11y", ok: item.accessibilityReady },
                    { label: "Published", ok: item.published },
                  ].map((dim) => (
                    <span
                      key={dim.label}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${
                        dim.ok
                          ? "bg-blush-100 text-rose-600"
                          : "bg-warm-200/80 text-ink-700"
                      }`}
                    >
                      {dim.ok ? (
                        <CheckCircle2 className="h-2.5 w-2.5" />
                      ) : (
                        <AlertTriangle className="h-2.5 w-2.5" />
                      )}
                      {dim.label}
                    </span>
                  ))}
                </div>

                {item.warnings.length > 0 ? (
                  <p className="text-[11px] text-rose-600">
                    {item.warnings.join(" ")}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() =>
                  onOpenEditor(item.workspace as CmsEditorWorkspace)
                }
                className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-blush-100"
              >
                Resolve in Editor
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
