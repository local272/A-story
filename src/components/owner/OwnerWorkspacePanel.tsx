"use client";

import { useEffect, useState } from "react";
import { Bookmark, Check, Plus, Star, Trash2 } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import {
  OWNER_CHAPTER_REGISTRY,
  type CmsEditorWorkspace,
} from "@/lib/owner/chapter-registry";
import {
  DEFAULT_OWNER_WORKSPACE_PREFERENCES,
  PREFERRED_VIEWPORTS,
  type OwnerWorkspacePreferences,
  type PreferredViewport,
} from "@/lib/owner/workspace-prefs";

interface OwnerWorkspacePanelProps {
  recentChapters: string[];
  onOpenEditor: (workspace: CmsEditorWorkspace) => void;
  onOpenTab: (tab: string) => void;
}

const INCLUDED_CHAPTERS = OWNER_CHAPTER_REGISTRY.filter(
  (c) => c.slug !== "birthday-cake",
);

export function OwnerWorkspacePanel({
  recentChapters,
  onOpenEditor,
  onOpenTab,
}: OwnerWorkspacePanelProps) {
  const [prefs, setPrefs] = useState<OwnerWorkspacePreferences>(
    DEFAULT_OWNER_WORKSPACE_PREFERENCES,
  );
  const [newReminder, setNewReminder] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/owner/workspace")
      .then((r) => r.json().catch(() => null))
      .then((data) => {
        if (!active || !data?.ok || !data.preferences) return;
        setPrefs(data.preferences);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const persistPrefs = async (next: OwnerWorkspacePreferences, msg: string) => {
    setPrefs(next);
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/owner/workspace", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferences: next }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        preferences?: OwnerWorkspacePreferences;
      } | null;
      if (!res.ok || !data?.ok) {
        setStatus(data?.error ?? "Could not save preferences.");
        return;
      }
      if (data.preferences) setPrefs(data.preferences);
      setStatus(msg);
    } catch {
      setStatus("Network error while saving workspace preferences.");
    } finally {
      setSaving(false);
    }
  };

  const toggleFavorite = (slug: string) => {
    const exists = prefs.favoriteChapters.includes(slug);
    const next = {
      ...prefs,
      favoriteChapters: exists
        ? prefs.favoriteChapters.filter((s) => s !== slug)
        : [...prefs.favoriteChapters, slug],
    };
    void persistPrefs(next, "Updated favorite chapters.");
  };

  const addReminder = () => {
    const trimmed = newReminder.trim();
    if (!trimmed) return;
    const next = {
      ...prefs,
      publishingReminders: [...prefs.publishingReminders, trimmed].slice(0, 12),
    };
    setNewReminder("");
    void persistPrefs(next, "Saved publishing reminder.");
  };

  const removeReminder = (idx: number) => {
    const next = {
      ...prefs,
      publishingReminders: prefs.publishingReminders.filter((_, i) => i !== idx),
    };
    void persistPrefs(next, "Removed reminder.");
  };

  const combinedRecent = Array.from(
    new Set([...recentChapters, ...prefs.recentChapters]),
  ).slice(0, 6);

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              <Bookmark className="h-3.5 w-3.5" />
              Owner Workspace Personalization
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Your Studio Shortcuts, Favorites &amp; Reminders
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Persisted in your owner-only workspace settings. Never alters
              guest pages or guest progression.
            </p>
          </div>
          {status ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-rose-600">
              <Check className="h-3.5 w-3.5" />
              {status}
            </span>
          ) : null}
        </div>
      </GlassCard>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Favorite Chapters */}
        <GlassCard className="space-y-4 p-6">
          <h3 className="font-display text-xl font-medium text-ink-900">
            Favorite Chapters ({prefs.favoriteChapters.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {INCLUDED_CHAPTERS.map((ch) => {
              const fav = prefs.favoriteChapters.includes(ch.slug);
              return (
                <button
                  key={ch.slug}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleFavorite(ch.slug)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    fav
                      ? "bg-rose-500 text-cream-50"
                      : "border border-rose-400/25 bg-cream-50 text-ink-700 hover:bg-blush-100"
                  }`}
                >
                  <Star className={`h-3 w-3 ${fav ? "fill-cream-50" : ""}`} />
                  Ch {ch.order}: {ch.title}
                </button>
              );
            })}
          </div>
        </GlassCard>

        {/* Preferred Viewport & Pinned Shortcuts */}
        <GlassCard className="space-y-4 p-6">
          <h3 className="font-display text-xl font-medium text-ink-900">
            Preview Preference &amp; Quick Jumps
          </h3>
          <label className="block text-xs font-medium text-ink-700">
            Preferred Preview Viewport
            <select
              disabled={saving}
              value={prefs.preferredViewport}
              onChange={(e) =>
                void persistPrefs(
                  {
                    ...prefs,
                    preferredViewport: e.target.value as PreferredViewport,
                  },
                  "Saved preferred viewport.",
                )
              }
              className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
            >
              {PREFERRED_VIEWPORTS.map((vp) => (
                <option key={vp} value={vp}>
                  {vp}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-500">
              Pinned Tools
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { id: "publishing-command", label: "Publishing Command" },
                { id: "quality-checker", label: "Quality Checker" },
                { id: "visual-qa-lab", label: "Visual QA Lab" },
                { id: "release-checklist", label: "Release Checklist" },
                { id: "media-library", label: "Media Library" },
              ].map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTab(tool.id)}
                  className="cursor-pointer rounded-full border border-rose-400/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-blush-100"
                >
                  {tool.label}
                </button>
              ))}
            </div>
          </div>
        </GlassCard>

        {/* Recently Edited Chapters */}
        <GlassCard className="space-y-3 p-6">
          <h3 className="font-display text-xl font-medium text-ink-900">
            Recently Edited Chapters
          </h3>
          {combinedRecent.length === 0 ? (
            <p className="text-xs text-ink-500">
              Open any chapter editor to track it here.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {combinedRecent.map((slug) => {
                const ch = INCLUDED_CHAPTERS.find(
                  (c) => c.slug === slug || c.editorWorkspace === slug,
                );
                if (!ch?.editorWorkspace) return null;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() =>
                      onOpenEditor(ch.editorWorkspace as CmsEditorWorkspace)
                    }
                    className="cursor-pointer rounded-full border border-rose-400/25 bg-cream-50 px-3.5 py-1.5 text-xs font-semibold text-ink-900 hover:bg-blush-100"
                  >
                    Ch {ch.order}: {ch.title}
                  </button>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* Publishing Reminders */}
        <GlassCard className="space-y-3 p-6">
          <h3 className="font-display text-xl font-medium text-ink-900">
            Publishing Reminders
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={newReminder}
              onChange={(e) => setNewReminder(e.target.value)}
              placeholder="e.g. Upload real puzzle photo before Friday…"
              className="flex-1 rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900 focus:border-rose-400/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={addReminder}
              disabled={saving || !newReminder.trim()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-cream-50 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          {prefs.publishingReminders.length === 0 ? (
            <p className="text-xs text-ink-500">No reminders saved yet.</p>
          ) : (
            <ul className="space-y-2">
              {prefs.publishingReminders.map((rem, idx) => (
                <li
                  key={`${rem}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-rose-400/15 bg-cream-50/90 px-3 py-2 text-xs text-ink-800"
                >
                  <span>{rem}</span>
                  <button
                    type="button"
                    aria-label="Delete reminder"
                    onClick={() => removeReminder(idx)}
                    className="cursor-pointer text-ink-500 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
