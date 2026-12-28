"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Rocket,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { analyzeChangeImpact } from "@/lib/owner/change-impact";
import {
  OWNER_CHAPTER_REGISTRY,
  evaluateChapterReadiness,
  type CmsEditorWorkspace,
} from "@/lib/owner/chapter-registry";
import type { StoryContentBundle } from "@/lib/story/types";

interface OwnerPublishingCommandCentreProps {
  storyContent: StoryContentBundle;
  hasPublishedQuiz: boolean;
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
}

type PublishFilter =
  | "all"
  | "ready"
  | "attention"
  | "sample"
  | "published";

export function OwnerPublishingCommandCentre({
  storyContent,
  hasPublishedQuiz,
  onOpenEditor,
}: OwnerPublishingCommandCentreProps) {
  const [filter, setFilter] = useState<PublishFilter>("all");

  const rows = useMemo(() => {
    return OWNER_CHAPTER_REGISTRY.filter((ch) => ch.slug !== "birthday-cake").map(
      (chapter) => ({
        chapter,
        report: evaluateChapterReadiness(chapter, storyContent, {
          hasPublishedQuiz,
        }),
      }),
    );
  }, [storyContent, hasPublishedQuiz]);

  const counts = useMemo(
    () => ({
      all: rows.length,
      ready: rows.filter((r) => r.report.readyForLaunch).length,
      published: rows.filter((r) => r.report.contentPublished).length,
      attention: rows.filter((r) => r.report.level === "attention").length,
      sample: rows.filter((r) => r.report.isSampleContent).length,
    }),
    [rows],
  );

  const visible = rows.filter(({ report }) => {
    if (filter === "ready") return report.readyForLaunch;
    if (filter === "published") return report.contentPublished;
    if (filter === "attention") return report.level === "attention";
    if (filter === "sample") return report.isSampleContent;
    return true;
  });

  return (
    <div className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              <Rocket className="h-3.5 w-3.5" />
              Publishing Command Centre
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Publication Status Across Chapters 1–12 &amp; 14–17
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Inspect draft vs published states, validation blockers, and sample
              copy across all included chapters. Publishing remains an explicit
              per-chapter action inside each editor.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "ready", label: `Guest Ready (${counts.ready})` },
              { id: "published", label: `Published (${counts.published})` },
              { id: "attention", label: `Needs Attention (${counts.attention})` },
              { id: "sample", label: `Sample / Draft (${counts.sample})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[38px] cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                filter === item.id
                  ? "bg-rose-500 text-cream-50 shadow-sm"
                  : "border border-rose-400/25 bg-cream-50 text-ink-700 hover:bg-blush-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </GlassCard>

      <div className="space-y-3">
        {visible.map(({ chapter, report }) => (
          <GlassCard key={chapter.slug} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blush-100 text-xs font-semibold text-rose-600">
                    {chapter.order}
                  </span>
                  <h3 className="font-display text-lg font-medium text-ink-900">
                    {chapter.title}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      report.readyForLaunch
                        ? "bg-blush-100 text-rose-600"
                        : report.level === "attention"
                          ? "bg-warm-200 text-rose-600"
                          : "bg-ink-500/10 text-ink-700"
                    }`}
                  >
                    {report.readyForLaunch ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : report.level === "attention" ? (
                      <AlertTriangle className="h-3 w-3" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    {report.label}
                  </span>
                </div>
                <p className="text-xs text-ink-700">{report.summary}</p>
                {(() => {
                  const impact = analyzeChangeImpact({
                    kind: "chapter-content",
                    chapterSlug: chapter.slug,
                    chapterTitle: chapter.title,
                    hasPublishedVersion: report.contentPublished,
                  });
                  return (
                    <p className="text-[11px] text-ink-500">
                      <strong>Impact ({impact.impactLevel}):</strong> {impact.summary}
                    </p>
                  );
                })()}
                {report.blockers.length > 0 ? (
                  <p className="text-[11px] text-rose-600">
                    {report.blockers[0]}
                  </p>
                ) : null}
              </div>

              {chapter.editorWorkspace ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenEditor(chapter.editorWorkspace as CmsEditorWorkspace)
                  }
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-4 py-2 text-xs font-semibold text-cream-50 shadow-sm hover:brightness-105"
                >
                  Open Editor
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
