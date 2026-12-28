"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import type { CmsEditorWorkspace } from "@/lib/owner/chapter-registry";
import {
  runContentQualityCheck,
  type QualitySeverity,
} from "@/lib/owner/content-quality";
import type { StoryContentBundle } from "@/lib/story/types";

interface OwnerQualityCheckerProps {
  storyContent: StoryContentBundle;
  hasPublishedQuiz: boolean;
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
}

export function OwnerQualityChecker({
  storyContent,
  hasPublishedQuiz,
  onOpenEditor,
}: OwnerQualityCheckerProps) {
  const [brokenMediaPaths, setBrokenMediaPaths] = useState<string[]>([]);
  const [severityFilter, setSeverityFilter] = useState<
    "all" | QualitySeverity
  >("all");

  useEffect(() => {
    let active = true;
    fetch("/api/owner/health")
      .then((r) => r.json().catch(() => null))
      .then((data) => {
        if (!active) return;
        const paths = data?.brokenReferences?.brokenPaths;
        if (Array.isArray(paths)) {
          setBrokenMediaPaths(paths.map(String));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const report = useMemo(
    () =>
      runContentQualityCheck({
        timeline: storyContent.timeline,
        memories: storyContent.memories,
        reasons: storyContent.reasons,
        quiz: storyContent.quiz,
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
        plannedChapterDrafts: storyContent.plannedChapterDrafts as
          | Record<string, unknown>
          | undefined,
        plannedChapterMeta: storyContent.plannedChapterMeta as
          | Record<string, { state?: string; isSampleContent?: boolean }>
          | undefined,
        brokenMediaPaths,
      }),
    [storyContent, hasPublishedQuiz, brokenMediaPaths],
  );

  const visibleIssues = report.issues.filter(
    (issue) => severityFilter === "all" || issue.severity === severityFilter,
  );

  return (
    <div className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              <ShieldAlert className="h-3.5 w-3.5" />
              Content Quality Checker
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Pre-Publish Content &amp; Media Audit
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Scans Chapters 1–12 &amp; 14–17 for missing required content,
              sample copy, duplicates, broken media, and unpublished chapters.
            </p>
          </div>

          <select
            aria-label="Filter quality issues by severity"
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as "all" | QualitySeverity)
            }
            className="rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2 text-xs font-semibold text-ink-900 focus:border-rose-400/60 focus:outline-none"
          >
            <option value="all">All issues ({report.issues.length})</option>
            <option value="error">Errors ({report.errorCount})</option>
            <option value="warning">Warnings ({report.warningCount})</option>
          </select>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-rose-400/20 bg-cream-50/85 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-500">
              Clean Chapters
            </p>
            <p className="mt-1 font-display text-2xl font-medium text-ink-900">
              {report.cleanCount}/{report.checkedChapters}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/20 bg-blush-100/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">
              Blocking Errors
            </p>
            <p className="mt-1 font-display text-2xl font-medium text-rose-600">
              {report.errorCount}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-400/20 bg-warm-200/50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-700">
              Warnings
            </p>
            <p className="mt-1 font-display text-2xl font-medium text-ink-900">
              {report.warningCount}
            </p>
          </div>
        </div>
      </GlassCard>

      {visibleIssues.length === 0 ? (
        <GlassCard className="p-8 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-rose-500" />
          <p className="mt-2 font-medium text-ink-900">
            No quality issues detected for this filter.
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {visibleIssues.map((issue) => (
            <GlassCard key={issue.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        issue.severity === "error"
                          ? "bg-rose-500 text-cream-50"
                          : "bg-warm-200 text-ink-900"
                      }`}
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {issue.severity}
                    </span>
                    <span className="text-xs font-semibold text-rose-600">
                      Ch {issue.chapterOrder}: {issue.chapterTitle}
                    </span>
                    <span className="rounded-full border border-rose-400/20 bg-white px-2 py-0.5 text-[10px] text-ink-500">
                      {issue.category}
                    </span>
                  </div>
                  <p className="text-xs text-ink-800">{issue.message}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenEditor(issue.workspace as CmsEditorWorkspace)
                  }
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-blush-100"
                >
                  Fix in Editor
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
