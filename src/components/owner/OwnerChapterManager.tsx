"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileCode2,
  Save,
  Search,
  SlidersHorizontal,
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
  const [settingsSlug, setSettingsSlug] = useState<string | null>(null);
  const [displayTitle, setDisplayTitle] = useState("");
  const [displaySubtitle, setDisplaySubtitle] = useState("");
  const [isVisible, setIsVisible] = useState(true);
  const [confirmHideSequential, setConfirmHideSequential] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsStatus, setSettingsStatus] = useState<string | null>(null);

  const openSettingsFor = async (chapter: OwnerChapterDefinition) => {
    if (settingsSlug === chapter.slug) {
      setSettingsSlug(null);
      return;
    }
    setSettingsSlug(chapter.slug);
    setSettingsStatus(null);
    setConfirmHideSequential(false);
    setDisplayTitle("");
    setDisplaySubtitle("");
    setIsVisible(true);
    try {
      const res = await fetch(`/api/owner/chapters/${chapter.slug}/settings`);
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        settings?: {
          displayTitle?: string | null;
          displaySubtitle?: string | null;
          isVisible?: boolean;
        };
      } | null;
      if (res.ok && data?.ok && data.settings) {
        setDisplayTitle(data.settings.displayTitle ?? "");
        setDisplaySubtitle(data.settings.displaySubtitle ?? "");
        setIsVisible(data.settings.isVisible !== false);
      }
    } catch {
      setSettingsStatus("Could not load saved chapter settings.");
    }
  };

  const saveSettingsFor = async (chapter: OwnerChapterDefinition) => {
    setSavingSettings(true);
    setSettingsStatus(null);
    try {
      const res = await fetch(`/api/owner/chapters/${chapter.slug}/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayTitle: displayTitle.trim() || null,
          displaySubtitle: displaySubtitle.trim() || null,
          isVisible,
          confirmHideSequential,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setSettingsStatus(data?.error ?? "Could not save chapter settings.");
        return;
      }
      setSettingsStatus(`Saved settings for "${chapter.title}".`);
    } catch {
      setSettingsStatus("Network error while saving settings.");
    } finally {
      setSavingSettings(false);
    }
  };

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
      <GlassCard variant="silk" className="p-6">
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
            <GlassCard key={chapter.slug} variant="editorial" className="p-5">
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
                  {chapter.slug === "birthday-cake" ? (
                    <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-rose-400/25 bg-blush-100/80 px-4 py-2 text-xs font-semibold text-rose-600">
                      Protected Chapter
                    </span>
                  ) : null}

                  {chapter.editorWorkspace && chapter.slug !== "birthday-cake" ? (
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

                  {chapter.slug !== "birthday-cake" &&
                  chapter.slug !== "future-chapter" &&
                  chapter.slug !== "will-you-marry-me" ? (
                    <button
                      type="button"
                      onClick={() => void openSettingsFor(chapter)}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-ink-800 transition hover:border-rose-400/60"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Settings
                    </button>
                  ) : null}
                </div>
              </div>

              {settingsSlug === chapter.slug ? (
                <div className="mt-4 space-y-3 rounded-2xl border border-rose-400/20 bg-cream-50/90 p-4 text-xs">
                  <p className="font-semibold text-ink-900">
                    Display Settings (order, group, and unlock rules remain code-owned)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block font-medium text-ink-700">
                      Display Title Override
                      <input
                        type="text"
                        maxLength={120}
                        value={displayTitle}
                        onChange={(e) => setDisplayTitle(e.target.value)}
                        placeholder={chapter.title}
                        className="mt-1 w-full rounded-xl border border-rose-400/25 bg-white px-3 py-2 text-xs text-ink-900"
                      />
                    </label>
                    <label className="block font-medium text-ink-700">
                      Display Subtitle Override
                      <input
                        type="text"
                        maxLength={200}
                        value={displaySubtitle}
                        onChange={(e) => setDisplaySubtitle(e.target.value)}
                        placeholder={chapter.subtitle}
                        className="mt-1 w-full rounded-xl border border-rose-400/25 bg-white px-3 py-2 text-xs text-ink-900"
                      />
                    </label>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink-800">
                    <input
                      type="checkbox"
                      checked={isVisible}
                      onChange={(e) => setIsVisible(e.target.checked)}
                      className="h-4 w-4 accent-rose-500"
                    />
                    Visible on Garden map
                  </label>
                  {!isVisible &&
                  chapter.contentStatus === "ready" &&
                  chapter.slug !== "birthday-cake" ? (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-50/80 p-3 text-[11px] text-rose-700">
                      <p className="font-semibold">
                        Warning: This is a live sequential chapter. Hiding it may affect guest progression.
                      </p>
                      <label className="mt-1.5 inline-flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={confirmHideSequential}
                          onChange={(e) => setConfirmHideSequential(e.target.checked)}
                          className="h-3.5 w-3.5 accent-rose-500"
                        />
                        I understand and confirm hiding this sequential chapter
                      </label>
                    </div>
                  ) : null}
                  {settingsStatus ? (
                    <p className="font-medium text-rose-600">{settingsStatus}</p>
                  ) : null}
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => void saveSettingsFor(chapter)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-cream-50 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingSettings ? "Saving…" : "Save Settings"}
                  </button>
                </div>
              ) : null}
            </GlassCard>
          );
        })}
      </div>
    </div>
  );
}
