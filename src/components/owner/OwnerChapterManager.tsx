"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileCode2,
  Search,
  Sparkles,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import type { ChapterDestinationSlug } from "@/lib/garden/types";
import {
  OWNER_CHAPTER_REGISTRY,
  evaluateChapterReadiness,
  type CmsEditorWorkspace,
  type OwnerChapterDefinition,
} from "@/lib/owner/chapter-registry";
import type { StoryContentBundle } from "@/lib/story/types";

interface OwnerChapterManagerProps {
  storyContent: StoryContentBundle;
  hasPublishedQuiz: boolean;
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
  onOpenPreview: (slug: ChapterDestinationSlug) => void;
}

export function OwnerChapterManager({
  storyContent,
  hasPublishedQuiz,
  onOpenEditor,
  onOpenPreview,
}: OwnerChapterManagerProps) {
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [editabilityFilter, setEditabilityFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OWNER_CHAPTER_REGISTRY.filter((chapter) => {
      if (groupFilter !== "all" && chapter.group !== groupFilter) return false;
      if (
        editabilityFilter !== "all" &&
        chapter.editability !== editabilityFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        chapter.title.toLowerCase().includes(q) ||
        chapter.subtitle.toLowerCase().includes(q) ||
        chapter.slug.toLowerCase().includes(q) ||
        String(chapter.order).includes(q)
      );
    });
  }, [editabilityFilter, groupFilter, query]);

  const counts = useMemo(() => {
    const full = OWNER_CHAPTER_REGISTRY.filter(
      (c) => c.editability === "full",
    ).length;
    const migrationPending = OWNER_CHAPTER_REGISTRY.filter(
      (c) => c.editability === "editor-migration-pending",
    ).length;
    const planned = OWNER_CHAPTER_REGISTRY.filter(
      (c) => c.editability === "planned",
    ).length;
    return { full, migrationPending, planned };
  }, []);

  const renderEditabilityBadge = (chapter: OwnerChapterDefinition) => {
    if (chapter.editability === "full") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blush-200/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-600">
          <Edit3 className="h-3 w-3" />
          Live CMS
        </span>
      );
    }
    if (chapter.editability === "editor-migration-pending") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-warm-200/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-700">
          <FileCode2 className="h-3 w-3" />
          Editor Ready (Migration Pending)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-ink-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
        <Clock className="h-3 w-3" />
        Planned
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
          Chapter Management
        </p>
        <h2 className="mt-1 font-display text-2xl font-medium text-ink-900 sm:text-3xl">
          All {OWNER_CHAPTER_REGISTRY.length} Garden Chapters
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-ink-700 sm:text-sm">
          {counts.full} chapters have live Supabase persistence,{" "}
          {counts.migrationPending} have dedicated chapter-specific editors
          awaiting the <code>chapter_content</code> migration for persistence,
          and {counts.planned} are planned placeholders awaiting implementation.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chapters…"
              aria-label="Search chapters"
              className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 py-2.5 pl-10 pr-4 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
            />
          </div>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            aria-label="Filter by chapter group"
            className="rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
          >
            <option value="all">All groups</option>
            <option value="Our Story">Our Story</option>
            <option value="Just for Fun">Just for Fun</option>
            <option value="Love & Surprises">Love &amp; Surprises</option>
            <option value="Birthday Celebration">Birthday Celebration</option>
          </select>

          <select
            value={editabilityFilter}
            onChange={(e) => setEditabilityFilter(e.target.value)}
            aria-label="Filter by editability"
            className="rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
          >
            <option value="all">
              All levels ({OWNER_CHAPTER_REGISTRY.length})
            </option>
            <option value="full">Live CMS ({counts.full})</option>
            <option value="editor-migration-pending">
              Editor Ready / Migration Pending ({counts.migrationPending})
            </option>
            <option value="planned">Planned ({counts.planned})</option>
          </select>
        </div>
      </GlassCard>

      <div className="space-y-3">
        {filtered.map((chapter) => {
          const readiness = evaluateChapterReadiness(chapter, storyContent, {
            hasPublishedQuiz,
          });
          return (
            <GlassCard key={chapter.slug} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blush-100 text-xs font-semibold text-rose-600">
                      {chapter.order}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-500">
                      {chapter.group}
                    </span>
                    {renderEditabilityBadge(chapter)}
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        readiness.readyForLaunch
                          ? "bg-blush-100 text-rose-600"
                          : readiness.level === "attention"
                            ? "bg-warm-200 text-rose-600"
                            : "bg-ink-500/10 text-ink-500"
                      }`}
                    >
                      {readiness.readyForLaunch ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      {readiness.label}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-medium text-ink-900">
                    {chapter.title}
                  </h3>
                  <p className="text-xs text-ink-700">{chapter.subtitle}</p>

                  <div className="space-y-0.5 pt-1 text-[11px] text-ink-500">
                    <p>
                      <strong className="font-semibold text-ink-700">
                        Source:
                      </strong>{" "}
                      <code>{chapter.sourceLocation}</code> ·{" "}
                      <strong className="font-semibold text-ink-700">
                        Readiness:
                      </strong>{" "}
                      {readiness.summary}
                    </p>
                    <p>
                      <strong className="font-semibold text-ink-700">
                        Media:
                      </strong>{" "}
                      {chapter.mediaDependencies}
                    </p>
                    {chapter.specialAccessNote ? (
                      <p className="text-rose-600">
                        {chapter.specialAccessNote}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {chapter.editorWorkspace ? (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenEditor(chapter.editorWorkspace as CmsEditorWorkspace)
                      }
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-4 py-2 text-xs font-semibold text-cream-50 shadow-sm transition hover:brightness-105"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Open Editor
                    </button>
                  ) : null}

                  {chapter.supportsPreview ? (
                    <button
                      type="button"
                      onClick={() => onOpenPreview(chapter.slug)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-rose-600 transition hover:border-rose-400/60"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                  ) : null}
                </div>
              </div>
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
