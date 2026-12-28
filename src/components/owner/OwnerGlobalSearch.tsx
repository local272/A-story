"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import type { CmsEditorWorkspace } from "@/lib/owner/chapter-registry";
import {
  searchOwnerContent,
  type SearchableBundleInput,
} from "@/lib/owner/content-search";
import type { StoryContentBundle } from "@/lib/story/types";

interface OwnerGlobalSearchProps {
  storyContent: StoryContentBundle;
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
}

export function OwnerGlobalSearch({
  storyContent,
  onOpenEditor,
}: OwnerGlobalSearchProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "published" | "draft"
  >("all");

  const results = useMemo(() => {
    const input: SearchableBundleInput = {
      timeline: storyContent.timeline,
      memories: storyContent.memories,
      reasons: storyContent.reasons,
      quiz: storyContent.quiz,
      publishedQuiz: storyContent.publishedQuiz,
      staticChapters: storyContent.staticChapters as
        | Record<string, unknown>
        | undefined,
      staticChapterDrafts: storyContent.staticChapterDrafts as
        | Record<string, unknown>
        | undefined,
      plannedChapters: storyContent.plannedChapters as
        | Record<string, unknown>
        | undefined,
      plannedChapterDrafts: storyContent.plannedChapterDrafts as
        | Record<string, unknown>
        | undefined,
    };
    return searchOwnerContent(input, query, { statusFilter, limit: 60 });
  }, [storyContent, query, statusFilter]);

  return (
    <div className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              <Search className="h-3.5 w-3.5" />
              Global Content Search
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Search Across Chapters 1–12 &amp; 14–17
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Search chapter titles, timeline milestones, memories, reasons,
              quiz questions, interactive copy, and birthday notes across both
              drafts and published versions.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-400" />
            <input
              type="search"
              aria-label="Search all chapter content"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, messages, clues, letters, or quiz prompts…"
              className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 py-2.5 pl-10 pr-4 text-sm text-ink-900 placeholder:text-ink-500/70 focus:border-rose-400/60 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter search by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "published" | "draft")
            }
            className="rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
          >
            <option value="all">Draft &amp; Published</option>
            <option value="published">Published only</option>
            <option value="draft">Drafts only</option>
          </select>
        </div>
      </GlassCard>

      {!query.trim() ? (
        <GlassCard className="p-8 text-center">
          <p className="text-sm text-ink-700">
            Enter a keyword above to search across all 16 supported chapters.
          </p>
        </GlassCard>
      ) : results.length === 0 ? (
        <GlassCard className="p-8 text-center">
          <p className="text-sm font-medium text-ink-900">
            No matching content found for &ldquo;{query.trim()}&rdquo;.
          </p>
          <p className="mt-1 text-xs text-ink-500">
            Try a shorter keyword or switch the status filter to Draft &amp;
            Published.
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          <p className="px-1 text-xs font-medium text-ink-500">
            Showing {results.length} matching{" "}
            {results.length === 1 ? "result" : "results"}
          </p>
          {results.map((item) => (
            <GlassCard key={item.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blush-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-600">
                      Ch {item.chapterOrder}: {item.chapterTitle}
                    </span>
                    <span className="rounded-full border border-rose-400/20 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-ink-700">
                      {item.contentType}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        item.status === "published"
                          ? "bg-blush-200/70 text-rose-600"
                          : "bg-warm-200/80 text-ink-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p className="font-medium text-ink-900">{item.title}</p>
                  <p className="text-xs text-ink-700">{item.snippet}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenEditor(item.workspace as CmsEditorWorkspace)
                  }
                  className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-4 py-2 text-xs font-semibold text-cream-50 shadow-sm hover:brightness-105"
                >
                  Open Editor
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
