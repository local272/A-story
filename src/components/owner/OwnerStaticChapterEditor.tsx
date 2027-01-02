"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Eye,
  GitCompare,
  History,
  Plus,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { OwnerMediaPickerField } from "@/components/owner/OwnerMediaPickerField";
import { OwnerChapter13MemoryEditor } from "@/components/owner/OwnerChapter13MemoryEditor";
import { OwnerRevisionDiffModal } from "@/components/owner/OwnerRevisionDiffModal";
import { Chapter13WorldHost } from "@/components/story/ch13-world/Chapter13WorldHost";
import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";
import { ConfettiFireworksExperience } from "@/components/story/ConfettiFireworksExperience";
import { LovePuzzleExperience } from "@/components/story/LovePuzzleExperience";
import { OpenWhenLettersExperience } from "@/components/story/OpenWhenLettersExperience";
import { OurConstellationExperience } from "@/components/story/OurConstellationExperience";
import { PhotoPuzzleExperience } from "@/components/story/PhotoPuzzleExperience";
import { ScratchCardsExperience } from "@/components/story/ScratchCardsExperience";
import { SurpriseWheelExperience } from "@/components/story/SurpriseWheelExperience";
import { TreasureHuntExperience } from "@/components/story/TreasureHuntExperience";
import { VirtualGiftsExperience } from "@/components/story/VirtualGiftsExperience";
import type { BirthdayCakeContent } from "@/lib/adventures/birthday-cake-data";
import type {
  ConfettiFireworksContent,
  VirtualGiftsContent,
} from "@/lib/adventures/planned-chapters-data";
import type {
  LovePuzzleContent,
  OpenWhenLettersContent,
  OurConstellationContent,
  PhotoPuzzleContent,
  ScratchCardsContent,
  SurpriseWheelContent,
  TreasureHuntContent,
  TreasureHuntIllustration,
} from "@/lib/adventures/types";
import { getChapterDefinition } from "@/lib/owner/chapter-registry";
import {
  getDefaultChapterContent,
  isPlaceholderImageSrc,
  validateChapterPayload,
  type AnyChapterPayload,
  type CmsManagedChapterSlug,
} from "@/lib/owner/chapter-schemas";

interface ChapterVersionItem {
  id: string;
  version: number;
  status: string;
  payload?: AnyChapterPayload | null;
  isSampleContent: boolean;
  publishedAt: string | null;
  updatedAt: string | null;
}

interface OwnerStaticChapterEditorProps {
  slug: CmsManagedChapterSlug;
  onBack: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onActivity?: (action: string, area: string, detail: string) => void;
  onContentSync?: (
    slug: CmsManagedChapterSlug,
    draft: AnyChapterPayload,
    published: AnyChapterPayload | null,
  ) => void;
}

const INPUT_CLASS =
  "w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-3.5 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none";

const TEXTAREA_CLASS =
  "w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-3.5 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none";

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold text-ink-900">{label}</span>
      {children}
      {hint ? <span className="block text-[11px] text-ink-500">{hint}</span> : null}
    </label>
  );
}

export function OwnerStaticChapterEditor({
  slug,
  onBack,
  onDirtyChange,
  onActivity,
  onContentSync,
}: OwnerStaticChapterEditorProps) {
  const chapter = getChapterDefinition(slug);
  const [payload, setPayload] = useState<AnyChapterPayload>(() =>
    getDefaultChapterContent(slug),
  );
  const [draftVersion, setDraftVersion] = useState<number>(0);
  const [isSampleContent, setIsSampleContent] = useState<boolean>(true);
  const [hasPublishedVersion, setHasPublishedVersion] = useState<boolean>(false);
  const [publishedPayload, setPublishedPayload] = useState<AnyChapterPayload | null>(null);
  const [showDiff, setShowDiff] = useState<boolean>(false);
  const [compareLeftId, setCompareLeftId] = useState<string>("published");
  const [compareRightId, setCompareRightId] = useState<string>("current-draft");
  const [migrationPending, setMigrationPending] = useState<boolean>(false);
  const [versions, setVersions] = useState<ChapterVersionItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [dirty, setDirty] = useState<boolean>(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const markDirty = useCallback(
    (next: boolean) => {
      setDirty(next);
      onDirtyChange?.(next);
    },
    [onDirtyChange],
  );

  const loadChapter = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/chapters/${slug}`);
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        migrationPending?: boolean;
        draft?: AnyChapterPayload;
        published?: AnyChapterPayload | null;
        draftVersion?: number;
        isSampleContent?: boolean;
        hasPublishedVersion?: boolean;
        versions?: ChapterVersionItem[];
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "Unable to load chapter editor data.");
        return;
      }
      setMigrationPending(Boolean(data.migrationPending));
      const nextDraft = data.draft ?? getDefaultChapterContent(slug);
      setPayload(nextDraft);
      setPublishedPayload(data.published ?? null);
      setDraftVersion(data.draftVersion ?? 0);
      setIsSampleContent(Boolean(data.isSampleContent ?? true));
      setHasPublishedVersion(Boolean(data.hasPublishedVersion));
      setVersions(data.versions ?? []);
      markDirty(false);
      onContentSync?.(
        slug,
        nextDraft,
        (data as { published?: AnyChapterPayload | null }).published ?? null,
      );
    } catch {
      setError("Network error while loading chapter content.");
    } finally {
      setLoading(false);
    }
  }, [markDirty, onContentSync, slug]);

  useEffect(() => {
    let active = true;
    fetch(`/api/owner/chapters/${slug}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          migrationPending?: boolean;
          draft?: AnyChapterPayload;
          draftVersion?: number;
          isSampleContent?: boolean;
          hasPublishedVersion?: boolean;
          versions?: ChapterVersionItem[];
          error?: string;
        } | null;
        if (!active) return;
        if (!res.ok || !data?.ok) {
          setError(data?.error ?? "Unable to load chapter editor data.");
          return;
        }
        setError(null);
        setMigrationPending(Boolean(data.migrationPending));
        setPayload(data.draft ?? getDefaultChapterContent(slug));
        setDraftVersion(data.draftVersion ?? 0);
        setIsSampleContent(Boolean(data.isSampleContent ?? true));
        setHasPublishedVersion(Boolean(data.hasPublishedVersion));
        setVersions(data.versions ?? []);
        markDirty(false);
      })
      .catch(() => {
        if (active) setError("Network error while loading chapter content.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [markDirty, onContentSync, slug]);

  const updatePayload = (next: AnyChapterPayload) => {
    setPayload(next);
    markDirty(true);
    setStatus(null);
  };

  const handleSaveDraft = async () => {
    setError(null);
    setStatus(null);
    const validation = validateChapterPayload(slug, {
      ...payload,
      isSampleContent,
    });
    if (!validation.ok) {
      setError(validation.errors.join(" "));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/owner/chapters/${slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: validation.data,
          expectedVersion: draftVersion,
          isSampleContent,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        version?: number;
        migrationPending?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        if (data?.migrationPending) setMigrationPending(true);
        setError(data?.error ?? "Could not save draft.");
        return;
      }

      setDraftVersion(data.version ?? draftVersion + 1);
      markDirty(false);
      onContentSync?.(slug, validation.data as AnyChapterPayload, null);
      setStatus(`Saved draft v${data.version ?? draftVersion + 1}.`);
      onActivity?.(
        "Saved draft",
        chapter?.title ?? slug,
        `Draft v${data.version ?? draftVersion + 1}`,
      );
    } catch {
      setError("Network error while saving draft.");
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setError(null);
    setStatus(null);
    if (isSampleContent) {
      setError(
        "Uncheck 'Mark as sample content' after replacing temporary copy before publishing.",
      );
      return;
    }
    if (dirty) {
      setError("Save your draft changes before publishing.");
      return;
    }
    if (
      slug === "birthday-cake" &&
      typeof window !== "undefined" &&
      !window.confirm(
        "Publish Chapter 13 (19-photo Memory Collection & Dedication) to the live guest experience?",
      )
    ) {
      return;
    }

    setPublishing(true);
    try {
      const res = await fetch(`/api/owner/chapters/${slug}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedVersion: draftVersion }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        publishedVersion?: number;
        newDraftVersion?: number;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "Could not publish chapter.");
        return;
      }

      setStatus(
        `Published v${data.publishedVersion}. Next draft ready at v${data.newDraftVersion}.`,
      );
      onActivity?.(
        "Published",
        chapter?.title ?? slug,
        `Version v${data.publishedVersion}`,
      );
      await loadChapter();
    } catch {
      setError("Network error while publishing.");
    } finally {
      setPublishing(false);
    }
  };

  const handleRestore = async (sourceId: string, version: number) => {
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(`/api/owner/chapters/${slug}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceId, expectedVersion: draftVersion }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        newDraftVersion?: number;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setError(data?.error ?? "Could not restore version.");
        return;
      }

      setStatus(`Restored v${version} into new draft v${data.newDraftVersion}.`);
      onActivity?.(
        "Restored version",
        chapter?.title ?? slug,
        `v${version} → draft v${data.newDraftVersion}`,
      );
      await loadChapter();
    } catch {
      setError("Network error while restoring version.");
    }
  };

  const renderFields = () => {
    switch (slug) {
      case "treasure-hunt": {
        const c = payload as TreasureHuntContent;
        return (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.intro}
                onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
              />
            </Field>
            <Field label="Invitation">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.invitation}
                onChange={(e) => updatePayload({ ...c, invitation: e.target.value })}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Begin Button Label">
                <input
                  className={INPUT_CLASS}
                  value={c.beginLabel}
                  onChange={(e) =>
                    updatePayload({ ...c, beginLabel: e.target.value })
                  }
                />
              </Field>
              <Field label="Instruction">
                <input
                  className={INPUT_CLASS}
                  value={c.instruction}
                  onChange={(e) =>
                    updatePayload({ ...c, instruction: e.target.value })
                  }
                />
              </Field>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-lg font-medium text-ink-900">
                Clues ({c.clues.length})
              </h3>
              {c.clues.map((clue, idx) => (
                <div
                  key={clue.id}
                  className="space-y-3 rounded-2xl border border-rose-400/20 bg-white/80 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-[0.16em] text-rose-500">
                      Step {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move clue ${idx + 1} up`}
                        onClick={() => {
                          const clues = [...c.clues];
                          const [item] = clues.splice(idx, 1);
                          clues.splice(idx - 1, 0, item);
                          updatePayload({ ...c, clues });
                        }}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === c.clues.length - 1}
                        aria-label={`Move clue ${idx + 1} down`}
                        onClick={() => {
                          const clues = [...c.clues];
                          const [item] = clues.splice(idx, 1);
                          clues.splice(idx + 1, 0, item);
                          updatePayload({ ...c, clues });
                        }}
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={`Clue ${idx + 1} Label`}>
                      <input
                        className={INPUT_CLASS}
                        value={clue.label}
                        onChange={(e) => {
                          const clues = [...c.clues];
                          clues[idx] = { ...clue, label: e.target.value, isSample: false };
                          updatePayload({ ...c, clues });
                        }}
                      />
                    </Field>
                    <Field label="Illustration">
                      <select
                        className={INPUT_CLASS}
                        value={clue.illustration}
                        onChange={(e) => {
                          const clues = [...c.clues];
                          clues[idx] = {
                            ...clue,
                            illustration: e.target.value as TreasureHuntIllustration,
                            isSample: false,
                          };
                          updatePayload({ ...c, clues });
                        }}
                      >
                        {(["flower", "star", "key", "moon", "heart"] as const).map(
                          (ill) => (
                            <option key={ill} value={ill}>
                              {ill}
                            </option>
                          ),
                        )}
                      </select>
                    </Field>
                  </div>
                  <Field label="Riddle">
                    <textarea
                      rows={2}
                      className={TEXTAREA_CLASS}
                      value={clue.riddle}
                      onChange={(e) => {
                        const clues = [...c.clues];
                        clues[idx] = { ...clue, riddle: e.target.value, isSample: false };
                        updatePayload({ ...c, clues });
                      }}
                    />
                  </Field>
                  <Field label="Hint">
                    <input
                      className={INPUT_CLASS}
                      value={clue.hint}
                      onChange={(e) => {
                        const clues = [...c.clues];
                        clues[idx] = { ...clue, hint: e.target.value, isSample: false };
                        updatePayload({ ...c, clues });
                      }}
                    />
                  </Field>
                  <Field
                    label="Accepted Answers"
                    hint="Comma-separated (case-insensitive)."
                  >
                    <input
                      className={INPUT_CLASS}
                      value={clue.answers.join(", ")}
                      onChange={(e) => {
                        const clues = [...c.clues];
                        clues[idx] = {
                          ...clue,
                          isSample: false,
                          answers: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        };
                        updatePayload({ ...c, clues });
                      }}
                    />
                  </Field>
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Treasure Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.treasureEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...c, treasureEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Treasure Title">
                <input
                  className={INPUT_CLASS}
                  value={c.treasureTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, treasureTitle: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Final Treasure Message">
              <textarea
                rows={3}
                className={TEXTAREA_CLASS}
                value={c.treasureLine}
                onChange={(e) =>
                  updatePayload({ ...c, treasureLine: e.target.value })
                }
              />
            </Field>
            <Field label="Replay Label">
              <input
                className={INPUT_CLASS}
                value={c.replayLabel}
                onChange={(e) =>
                  updatePayload({ ...c, replayLabel: e.target.value })
                }
              />
            </Field>
          </div>
        );
      }

      case "photo-puzzle": {
        const c = payload as PhotoPuzzleContent;
        const placeholder = isPlaceholderImageSrc(c.photoSrc);
        return (
          <div className="space-y-4">
            {placeholder ? (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-400/35 bg-warm-100/90 p-3.5 text-xs text-rose-600">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Currently using placeholder image <code>{c.photoSrc}</code>.
                  Replace with a real photo before birthday launch.
                </span>
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.intro}
                onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start Button Label">
                <input
                  className={INPUT_CLASS}
                  value={c.startLabel}
                  onChange={(e) =>
                    updatePayload({ ...c, startLabel: e.target.value })
                  }
                />
              </Field>
              <Field label="Puzzle Difficulty">
                <select
                  className={INPUT_CLASS}
                  value={c.gridSize === 4 ? "4" : "3"}
                  onChange={(e) =>
                    updatePayload({
                      ...c,
                      gridSize: e.target.value === "4" ? 4 : 3,
                    })
                  }
                >
                  <option value="3">3×3 (9 pieces — Classic)</option>
                  <option value="4">4×4 (16 pieces — Challenge)</option>
                </select>
              </Field>
            </div>
            <Field label="Instruction">
              <input
                className={INPUT_CLASS}
                value={c.instruction}
                onChange={(e) =>
                  updatePayload({ ...c, instruction: e.target.value })
                }
              />
            </Field>
            <Field label="Hint / Wrong-Piece Feedback">
              <input
                className={INPUT_CLASS}
                value={c.hintLabel}
                onChange={(e) =>
                  updatePayload({ ...c, hintLabel: e.target.value })
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <OwnerMediaPickerField
                label="Puzzle Photo"
                value={c.photoSrc}
                hint="Upload a private photo, pick from Media Library, or enter memories/... / /images/..."
                onChange={(nextPath) => updatePayload({ ...c, photoSrc: nextPath })}
              />
              <div className="space-y-4">
                <Field label="Photo Alt Text">
                  <input
                    className={INPUT_CLASS}
                    value={c.photoAlt}
                    onChange={(e) => updatePayload({ ...c, photoAlt: e.target.value })}
                  />
                </Field>
                <Field label="Photo Caption (optional)">
                  <input
                    className={INPUT_CLASS}
                    value={c.photoCaption ?? ""}
                    onChange={(e) =>
                      updatePayload({ ...c, photoCaption: e.target.value })
                    }
                  />
                </Field>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Completed Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.completedEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...c, completedEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Title">
                <input
                  className={INPUT_CLASS}
                  value={c.completedTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, completedTitle: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Completed Message">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.completedLine}
                onChange={(e) =>
                  updatePayload({ ...c, completedLine: e.target.value })
                }
              />
            </Field>
            <Field label="Replay Label">
              <input
                className={INPUT_CLASS}
                value={c.replayLabel}
                onChange={(e) =>
                  updatePayload({ ...c, replayLabel: e.target.value })
                }
              />
            </Field>
          </div>
        );
      }

      case "scratch-cards": {
        const c = payload as ScratchCardsContent;
        return (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Intro">
                <input
                  className={INPUT_CLASS}
                  value={c.intro}
                  onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
                />
              </Field>
              <Field label="Start Button Label">
                <input
                  className={INPUT_CLASS}
                  value={c.startLabel}
                  onChange={(e) =>
                    updatePayload({ ...c, startLabel: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Instruction">
              <input
                className={INPUT_CLASS}
                value={c.instruction}
                onChange={(e) =>
                  updatePayload({ ...c, instruction: e.target.value })
                }
              />
            </Field>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-medium text-ink-900">
                  Scratch Cards ({c.cards.length}/10)
                </h3>
                {c.cards.length < 10 ? (
                  <button
                    type="button"
                    onClick={() =>
                      updatePayload({
                        ...c,
                        cards: [
                          ...c.cards,
                          {
                            id:
                              typeof crypto !== "undefined" && crypto.randomUUID
                                ? `card-${crypto.randomUUID()}`
                                : `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                            message: "",
                            isSample: false,
                          },
                        ],
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/30 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Card
                  </button>
                ) : null}
              </div>
              {c.cards.map((card, idx) => (
                <div
                  key={card.id}
                  className="flex flex-col gap-2 rounded-2xl border border-rose-300/25 bg-white/70 p-3 sm:flex-row sm:items-start"
                >
                  <div className="flex flex-1 flex-col gap-2 sm:grid sm:grid-cols-[180px_1fr]">
                    <input
                      className={INPUT_CLASS}
                      placeholder={`Card ${idx + 1} title (optional)`}
                      value={card.title ?? ""}
                      onChange={(e) => {
                        const cards = [...c.cards];
                        cards[idx] = { ...card, title: e.target.value, isSample: false };
                        updatePayload({ ...c, cards });
                      }}
                    />
                    <input
                      className={INPUT_CLASS}
                      placeholder={`Card ${idx + 1} promise…`}
                      value={card.message}
                      onChange={(e) => {
                        const cards = [...c.cards];
                        cards[idx] = { ...card, message: e.target.value, isSample: false };
                        updatePayload({ ...c, cards });
                      }}
                    />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move card ${idx + 1} up`}
                      onClick={() => {
                        const cards = [...c.cards];
                        const [item] = cards.splice(idx, 1);
                        cards.splice(idx - 1, 0, item);
                        updatePayload({ ...c, cards });
                      }}
                      className="inline-flex h-[42px] w-[36px] cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === c.cards.length - 1}
                      aria-label={`Move card ${idx + 1} down`}
                      onClick={() => {
                        const cards = [...c.cards];
                        const [item] = cards.splice(idx, 1);
                        cards.splice(idx + 1, 0, item);
                        updatePayload({ ...c, cards });
                      }}
                      className="inline-flex h-[42px] w-[36px] cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {c.cards.length > 3 ? (
                      <button
                        type="button"
                        aria-label={`Remove card ${idx + 1}`}
                        onClick={() =>
                          updatePayload({
                            ...c,
                            cards: c.cards.filter((_, i) => i !== idx),
                          })
                        }
                        className="inline-flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-rose-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Completed Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.completedEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...c, completedEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Replay Label">
                <input
                  className={INPUT_CLASS}
                  value={c.replayLabel}
                  onChange={(e) =>
                    updatePayload({ ...c, replayLabel: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Completed Title">
                <input
                  className={INPUT_CLASS}
                  value={c.completedTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, completedTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Line">
                <input
                  className={INPUT_CLASS}
                  value={c.completedLine}
                  onChange={(e) =>
                    updatePayload({ ...c, completedLine: e.target.value })
                  }
                />
              </Field>
            </div>
          </div>
        );
      }

      case "wheel-of-wishes": {
        const c = payload as SurpriseWheelContent;
        return (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.intro}
                onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
              />
            </Field>
            <div className="space-y-3">
              <h3 className="font-display text-lg font-medium text-ink-900">
                Wheel Segments ({c.segments.length})
              </h3>
              {c.segments.map((seg, idx) => (
                <div
                  key={seg.id}
                  className="grid gap-3 rounded-2xl border border-rose-400/20 bg-white/80 p-3.5 sm:grid-cols-3"
                >
                  <Field label={`Segment ${idx + 1} Label`}>
                    <input
                      className={INPUT_CLASS}
                      value={seg.label}
                      onChange={(e) => {
                        const segments = [...c.segments];
                        segments[idx] = { ...seg, label: e.target.value, isSample: false };
                        updatePayload({ ...c, segments });
                      }}
                    />
                  </Field>
                  <Field label="Headline">
                    <input
                      className={INPUT_CLASS}
                      value={seg.title}
                      onChange={(e) => {
                        const segments = [...c.segments];
                        segments[idx] = { ...seg, title: e.target.value, isSample: false };
                        updatePayload({ ...c, segments });
                      }}
                    />
                  </Field>
                  <Field label="Note">
                    <input
                      className={INPUT_CLASS}
                      value={seg.note}
                      onChange={(e) => {
                        const segments = [...c.segments];
                        segments[idx] = { ...seg, note: e.target.value, isSample: false };
                        updatePayload({ ...c, segments });
                      }}
                    />
                  </Field>
                </div>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Completed Title">
                <input
                  className={INPUT_CLASS}
                  value={c.completedTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, completedTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Message">
                <input
                  className={INPUT_CLASS}
                  value={c.completedLine}
                  onChange={(e) =>
                    updatePayload({ ...c, completedLine: e.target.value })
                  }
                />
              </Field>
            </div>
          </div>
        );
      }

      case "our-constellation": {
        const c = payload as OurConstellationContent;
        return (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.intro}
                onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
              />
            </Field>
            <Field label="Instruction">
              <input
                className={INPUT_CLASS}
                value={c.instruction}
                onChange={(e) =>
                  updatePayload({ ...c, instruction: e.target.value })
                }
              />
            </Field>
            <div className="space-y-2.5">
              <h3 className="font-display text-lg font-medium text-ink-900">
                Stars ({c.stars.length})
              </h3>
              {c.stars.map((star, idx) => (
                <div
                  key={star.id}
                  className="grid gap-3 rounded-2xl border border-rose-400/20 bg-white/80 p-3 sm:grid-cols-3"
                >
                  <Field label={`Star ${idx + 1} Label`}>
                    <input
                      className={INPUT_CLASS}
                      value={star.label}
                      onChange={(e) => {
                        const stars = [...c.stars];
                        stars[idx] = { ...star, label: e.target.value, isSample: false };
                        updatePayload({ ...c, stars });
                      }}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Message">
                      <input
                        className={INPUT_CLASS}
                        value={star.message}
                        onChange={(e) => {
                          const stars = [...c.stars];
                          stars[idx] = { ...star, message: e.target.value, isSample: false };
                          updatePayload({ ...c, stars });
                        }}
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Completed Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.completedEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...c, completedEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Title">
                <input
                  className={INPUT_CLASS}
                  value={c.completedTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, completedTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Message">
                <input
                  className={INPUT_CLASS}
                  value={c.completedLine}
                  onChange={(e) =>
                    updatePayload({ ...c, completedLine: e.target.value })
                  }
                />
              </Field>
            </div>
          </div>
        );
      }

      case "personal-letter": {
        const c = payload as LovePuzzleContent;
        return (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.intro}
                onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
              />
            </Field>
            <Field label="Instruction">
              <input
                className={INPUT_CLASS}
                value={c.instruction}
                onChange={(e) =>
                  updatePayload({ ...c, instruction: e.target.value })
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Completed Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.completedEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...c, completedEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Title">
                <input
                  className={INPUT_CLASS}
                  value={c.completedTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, completedTitle: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Completed Message">
              <textarea
                rows={3}
                className={TEXTAREA_CLASS}
                value={c.completedLine}
                onChange={(e) =>
                  updatePayload({ ...c, completedLine: e.target.value })
                }
              />
            </Field>
          </div>
        );
      }

      case "open-when-letters": {
        const c = payload as OpenWhenLettersContent;
        return (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.intro}
                onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
              />
            </Field>
            <Field label="Invitation">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.invitation}
                onChange={(e) =>
                  updatePayload({ ...c, invitation: e.target.value })
                }
              />
            </Field>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-medium text-ink-900">
                  Envelopes ({c.envelopes.length}/10)
                </h3>
                {c.envelopes.length < 10 ? (
                  <button
                    type="button"
                    onClick={() =>
                      updatePayload({
                        ...c,
                        envelopes: [
                          ...c.envelopes,
                          {
                            id:
                              typeof crypto !== "undefined" && crypto.randomUUID
                                ? `env-${crypto.randomUUID()}`
                                : `env-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                            theme: "Open when...",
                            heading: "Open when...",
                            body: "",
                            isSample: false,
                          },
                        ],
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/30 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Envelope
                  </button>
                ) : null}
              </div>
              {c.envelopes.map((env, idx) => (
                <div
                  key={env.id}
                  className="space-y-3 rounded-2xl border border-rose-400/20 bg-white/80 p-4"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={`Envelope ${idx + 1} Theme`}>
                      <input
                        className={INPUT_CLASS}
                        value={env.theme}
                        onChange={(e) => {
                          const envelopes = [...c.envelopes];
                          envelopes[idx] = { ...env, theme: e.target.value, isSample: false };
                          updatePayload({ ...c, envelopes });
                        }}
                      />
                    </Field>
                    <Field label="Letter Heading">
                      <input
                        className={INPUT_CLASS}
                        value={env.heading}
                        onChange={(e) => {
                          const envelopes = [...c.envelopes];
                          envelopes[idx] = { ...env, heading: e.target.value, isSample: false };
                          updatePayload({ ...c, envelopes });
                        }}
                      />
                    </Field>
                  </div>
                  <Field label="Letter Body">
                    <textarea
                      rows={5}
                      className={TEXTAREA_CLASS}
                      value={env.body}
                      onChange={(e) => {
                        const envelopes = [...c.envelopes];
                        envelopes[idx] = { ...env, body: e.target.value, isSample: false };
                        updatePayload({ ...c, envelopes });
                      }}
                    />
                  </Field>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case "birthday-cake": {
        const c = payload as BirthdayCakeContent;
        return (
          <div className="space-y-6">
            <OwnerChapter13MemoryEditor
              journeyPhotos={c.journeyPhotos}
              onChange={(journeyPhotos) => updatePayload({ ...c, journeyPhotos })}
            />

            <div className="space-y-4">
              <div className="rounded-2xl border border-rose-300/35 bg-blush-50/70 px-4 py-2.5 text-xs text-ink-700">
                <strong>Dedication Publish Guard:</strong> Finale Title and Finale
                Message must be customized away from sample copy before publishing.
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.eyebrow}
                  onChange={(e) => updatePayload({ ...c, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Loved One Name">
                <input
                  className={INPUT_CLASS}
                  value={c.lovedOneName}
                  onChange={(e) =>
                    updatePayload({ ...c, lovedOneName: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Title">
                <input
                  className={INPUT_CLASS}
                  value={c.title}
                  onChange={(e) => updatePayload({ ...c, title: e.target.value })}
                />
              </Field>
              <Field label="Subtitle">
                <input
                  className={INPUT_CLASS}
                  value={c.subtitle}
                  onChange={(e) =>
                    updatePayload({ ...c, subtitle: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.intro}
                onChange={(e) => updatePayload({ ...c, intro: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Wish Prompt">
                <input
                  className={INPUT_CLASS}
                  value={c.wishPrompt}
                  onChange={(e) =>
                    updatePayload({ ...c, wishPrompt: e.target.value })
                  }
                />
              </Field>
              <Field label="Wish Placeholder">
                <input
                  className={INPUT_CLASS}
                  value={c.wishPlaceholder}
                  onChange={(e) =>
                    updatePayload({ ...c, wishPlaceholder: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Celebration Title">
                <input
                  className={INPUT_CLASS}
                  value={c.celebrationTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, celebrationTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Celebration Subtitle">
                <input
                  className={INPUT_CLASS}
                  value={c.celebrationSubtitle}
                  onChange={(e) =>
                    updatePayload({ ...c, celebrationSubtitle: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Celebration Message">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.celebrationLine}
                onChange={(e) =>
                  updatePayload({ ...c, celebrationLine: e.target.value })
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Candle Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.candleEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...c, candleEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Blow Hint">
                <input
                  className={INPUT_CLASS}
                  value={c.blowHint}
                  onChange={(e) =>
                    updatePayload({ ...c, blowHint: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Candle Line">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.candleLine}
                onChange={(e) =>
                  updatePayload({ ...c, candleLine: e.target.value })
                }
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Finale Eyebrow">
                <input
                  className={INPUT_CLASS}
                  value={c.finaleEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...c, finaleEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Finale Title">
                <input
                  className={INPUT_CLASS}
                  value={c.finaleTitle}
                  onChange={(e) =>
                    updatePayload({ ...c, finaleTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Finale Signature">
                <input
                  className={INPUT_CLASS}
                  value={c.finaleSignature}
                  onChange={(e) =>
                    updatePayload({ ...c, finaleSignature: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Finale Message">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={c.finaleLine}
                onChange={(e) =>
                  updatePayload({ ...c, finaleLine: e.target.value })
                }
              />
            </Field>
            </div>
          </div>
        );
      }
      case "virtual-gifts": {
        const d = payload as VirtualGiftsContent;
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.eyebrow}
                  onChange={(e) => updatePayload({ ...d, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.title}
                  onChange={(e) => updatePayload({ ...d, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={d.intro}
                onChange={(e) => updatePayload({ ...d, intro: e.target.value })}
              />
            </Field>
            <Field label="Instruction">
              <input
                type="text"
                className={INPUT_CLASS}
                value={d.instruction}
                onChange={(e) =>
                  updatePayload({ ...d, instruction: e.target.value })
                }
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Completed Eyebrow">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.completedEyebrow}
                  onChange={(e) =>
                    updatePayload({ ...d, completedEyebrow: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Title">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.completedTitle}
                  onChange={(e) =>
                    updatePayload({ ...d, completedTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Completed Message">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.completedLine}
                  onChange={(e) =>
                    updatePayload({ ...d, completedLine: e.target.value })
                  }
                />
              </Field>
              <Field label="Replay Label">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.replayLabel}
                  onChange={(e) =>
                    updatePayload({ ...d, replayLabel: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-rose-500">
                  Gift Boxes ({d.gifts.length}/6)
                </p>
                {d.gifts.length < 6 ? (
                  <button
                    type="button"
                    onClick={() =>
                      updatePayload({
                        ...d,
                        gifts: [
                          ...d.gifts,
                          {
                            id: `gift-${Date.now()}`,
                            ribbonLabel: "New Ribbon",
                            title: "New Gift",
                            message: "Write your gift note here.",
                            tone: "blush",
                            isSample: false,
                          },
                        ],
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/30 bg-white px-3 py-1 text-xs font-semibold text-rose-600"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Gift
                  </button>
                ) : null}
              </div>
              {d.gifts.map((gift, idx) => (
                <div
                  key={gift.id}
                  className="space-y-2 rounded-2xl border border-rose-400/20 bg-cream-50/80 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-600">
                      Gift {idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`Move gift ${idx + 1} up`}
                        onClick={() => {
                          const next = [...d.gifts];
                          const [item] = next.splice(idx, 1);
                          next.splice(idx - 1, 0, item);
                          updatePayload({ ...d, gifts: next });
                        }}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 disabled:opacity-40"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === d.gifts.length - 1}
                        aria-label={`Move gift ${idx + 1} down`}
                        onClick={() => {
                          const next = [...d.gifts];
                          const [item] = next.splice(idx, 1);
                          next.splice(idx + 1, 0, item);
                          updatePayload({ ...d, gifts: next });
                        }}
                        className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 disabled:opacity-40"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      {d.gifts.length > 1 ? (
                        <button
                          type="button"
                          onClick={() =>
                            updatePayload({
                              ...d,
                              gifts: d.gifts.filter((_, i) => i !== idx),
                            })
                          }
                          className="cursor-pointer text-xs text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      value={gift.ribbonLabel}
                      onChange={(e) => {
                        const next = [...d.gifts];
                        next[idx] = { ...gift, ribbonLabel: e.target.value, isSample: false };
                        updatePayload({ ...d, gifts: next });
                      }}
                      placeholder="Ribbon label"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={gift.title}
                      onChange={(e) => {
                        const next = [...d.gifts];
                        next[idx] = { ...gift, title: e.target.value, isSample: false };
                        updatePayload({ ...d, gifts: next });
                      }}
                      placeholder="Gift title"
                      className={INPUT_CLASS}
                    />
                    <select
                      value={gift.tone}
                      onChange={(e) => {
                        const next = [...d.gifts];
                        next[idx] = {
                          ...gift,
                          tone: e.target.value as "blush" | "peach" | "rose",
                          isSample: false,
                        };
                        updatePayload({ ...d, gifts: next });
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="blush">Blush</option>
                      <option value="peach">Peach</option>
                      <option value="rose">Rose</option>
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    value={gift.message}
                    onChange={(e) => {
                      const next = [...d.gifts];
                      next[idx] = { ...gift, message: e.target.value, isSample: false };
                      updatePayload({ ...d, gifts: next });
                    }}
                    placeholder="Gift message"
                    className={TEXTAREA_CLASS}
                  />
                  <OwnerMediaPickerField
                    label="Gift Photo (optional)"
                    value={gift.imagePath ?? ""}
                    placeholder="memories/... or /images/..."
                    onChange={(nextPath) => {
                      const next = [...d.gifts];
                      next[idx] = { ...gift, imagePath: nextPath, isSample: false };
                      updatePayload({ ...d, gifts: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      }
      case "confetti-fireworks": {
        const d = payload as ConfettiFireworksContent;
        return (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Eyebrow">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.eyebrow}
                  onChange={(e) => updatePayload({ ...d, eyebrow: e.target.value })}
                />
              </Field>
              <Field label="Title">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.title}
                  onChange={(e) => updatePayload({ ...d, title: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Intro">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={d.intro}
                onChange={(e) => updatePayload({ ...d, intro: e.target.value })}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Launch Button Label">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.launchLabel}
                  onChange={(e) => updatePayload({ ...d, launchLabel: e.target.value })}
                />
              </Field>
              <Field label="Sky Hint">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.skyHint}
                  onChange={(e) => updatePayload({ ...d, skyHint: e.target.value })}
                />
              </Field>
              <Field label="Celebration Effect Style">
                <select
                  className={INPUT_CLASS}
                  value={d.effectStyle ?? "mixed"}
                  onChange={(e) =>
                    updatePayload({
                      ...d,
                      effectStyle: e.target.value as
                        | "mixed"
                        | "petals"
                        | "sparkles"
                        | "skyline",
                    })
                  }
                >
                  <option value="mixed">Mixed Petals &amp; Sparkles</option>
                  <option value="petals">Rose Petals</option>
                  <option value="sparkles">Warm Sparkles</option>
                  <option value="skyline">ASCII Fireworks Over City Skyline</option>
                </select>
              </Field>
              <Field label="Bursts to Unlock Finale (3–12)">
                <input
                  type="number"
                  min={3}
                  max={12}
                  className={INPUT_CLASS}
                  value={d.burstTarget ?? 5}
                  onChange={(e) =>
                    updatePayload({
                      ...d,
                      burstTarget: Math.min(12, Math.max(3, Number(e.target.value) || 5)),
                    })
                  }
                />
              </Field>
              <Field label="Celebration Title">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.celebrationTitle}
                  onChange={(e) =>
                    updatePayload({ ...d, celebrationTitle: e.target.value })
                  }
                />
              </Field>
              <Field label="Replay Label">
                <input
                  type="text"
                  className={INPUT_CLASS}
                  value={d.replayLabel ?? "Celebrate again"}
                  onChange={(e) =>
                    updatePayload({ ...d, replayLabel: e.target.value })
                  }
                />
              </Field>
            </div>
            <Field label="Celebration Message">
              <textarea
                rows={2}
                className={TEXTAREA_CLASS}
                value={d.celebrationLine}
                onChange={(e) =>
                  updatePayload({ ...d, celebrationLine: e.target.value })
                }
              />
            </Field>
          </div>
        );
      }
    }
  };

  const renderPreview = () => {
    switch (slug) {
      case "treasure-hunt":
        return <TreasureHuntExperience content={payload as TreasureHuntContent} />;
      case "photo-puzzle":
        return <PhotoPuzzleExperience content={payload as PhotoPuzzleContent} />;
      case "scratch-cards":
        return <ScratchCardsExperience content={payload as ScratchCardsContent} />;
      case "wheel-of-wishes":
        return <SurpriseWheelExperience content={payload as SurpriseWheelContent} />;
      case "our-constellation":
        return (
          <div className="overflow-hidden rounded-3xl bg-[#1b0e15] p-4 text-cream-50">
            <OurConstellationExperience
              content={payload as OurConstellationContent}
            />
          </div>
        );
      case "personal-letter":
        return <LovePuzzleExperience content={payload as LovePuzzleContent} />;
      case "open-when-letters":
        return (
          <OpenWhenLettersExperience
            content={payload as OpenWhenLettersContent}
          />
        );
      case "virtual-gifts":
        return <VirtualGiftsExperience content={payload as VirtualGiftsContent} />;
      case "confetti-fireworks":
        return (
          <ConfettiFireworksExperience
            content={payload as ConfettiFireworksContent}
          />
        );
      case "birthday-cake": {
        const bc = payload as BirthdayCakeContent;
        const bcPhotos: Chapter13MemoryPhoto[] | undefined =
          bc.journeyPhotos?.map((slot) => ({
            id: slot.id,
            order: slot.order,
            signedUrl: slot.signedUrl ?? "",
            alt: slot.alt,
            caption: slot.caption || undefined,
            enabled: slot.enabled,
          }));
        return (
          <div className="overflow-hidden rounded-3xl border border-rose-300/40">
            <Chapter13WorldHost
              photos={bcPhotos}
              dedication={{
                eyebrow: bc.finaleEyebrow,
                heading: bc.finaleTitle,
                message: bc.finaleLine,
                closing: bc.finaleSignature,
              }}
              previewDraft
              localDraftPreview
              ownerPreview
            />
          </div>
        );
      }
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-2 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to All Chapters
            </button>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
              Chapter {chapter?.order} Editor · Draft v{draftVersion || 0}
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              {chapter?.title ?? slug}
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              {hasPublishedVersion
                ? "A published version exists."
                : "No published database version yet."}{" "}
              {dirty ? "Unsaved changes." : "All edits synced."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((prev) => !prev)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-rose-600"
            >
              <Eye className="h-3.5 w-3.5" />
              {showPreview ? "Hide Preview" : "Preview Draft"}
            </button>
            <button
              type="button"
              onClick={() => setShowDiff(true)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-ink-800"
            >
              <GitCompare className="h-3.5 w-3.5" />
              Compare Changes
            </button>
            <button
              type="button"
              disabled={saving || loading}
              onClick={() => void handleSaveDraft()}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-cream-50 px-4 py-2 text-xs font-semibold text-ink-900 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving…" : "Save Draft"}
            </button>
            <button
              type="button"
              disabled={publishing || saving || loading || migrationPending}
              onClick={() => void handlePublish()}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-4 py-2 text-xs font-semibold text-cream-50 shadow-sm disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {publishing ? "Publishing…" : "Publish"}
            </button>
          </div>
        </div>

        {migrationPending ? (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-400/30 bg-warm-100/90 p-3.5 text-xs text-ink-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong>Migration pending:</strong> The{" "}
              <code>chapter_content</code> table is not applied to the connected
              database yet. You can edit and preview live right now; apply{" "}
              <code>20261222100000_chapter_content_versions.sql</code> after
              approval to enable persistent draft saving and publishing.
            </span>
          </div>
        ) : null}

        {status ? (
          <p
            role="status"
            className="mt-4 flex items-center gap-1.5 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-xs text-rose-600"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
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

      {showPreview ? (
        <GlassCard className="p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
            Live Unsaved Draft Preview
          </p>
          {renderPreview()}
        </GlassCard>
      ) : null}

      {(() => {
        const resolveCompareSide = (
          sideId: string,
        ): { label: string; value: unknown | null; note?: string } => {
          if (sideId === "current-draft") {
            return {
              label: `Current Draft (v${draftVersion})`,
              value: payload,
            };
          }
          if (sideId === "published") {
            return {
              label: "Currently Published",
              value: publishedPayload,
            };
          }
          const found = versions.find((v) => v.id === sideId);
          if (!found) {
            return { label: "Selected Version", value: null };
          }
          const ts = found.publishedAt ?? found.updatedAt;
          return {
            label: `v${found.version} (${found.status})`,
            value: found.payload ?? null,
            note: ts ? new Date(ts).toLocaleString() : undefined,
          };
        };
        const leftSide = resolveCompareSide(compareLeftId);
        const rightSide = resolveCompareSide(compareRightId);
        const noteParts = [leftSide.note, rightSide.note].filter(Boolean);
        return (
          <OwnerRevisionDiffModal
            open={showDiff}
            title={chapter?.title ?? slug}
            published={leftSide.value}
            draft={rightSide.value}
            leftLabel={leftSide.label}
            rightLabel={rightSide.label}
            metadataNote={
              noteParts.length > 0 ? noteParts.join(" vs ") : undefined
            }
            onClose={() => setShowDiff(false)}
          />
        );
      })()}

      <GlassCard className="p-6">
        {loading ? (
          <p className="text-sm text-ink-700">Loading chapter editor…</p>
        ) : (
          <div className="space-y-5">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-rose-400/20 bg-cream-50 px-3.5 py-2 text-xs font-medium text-ink-900">
              <input
                type="checkbox"
                checked={isSampleContent}
                onChange={(e) => {
                  setIsSampleContent(e.target.checked);
                  markDirty(true);
                }}
                className="h-4 w-4 accent-rose-500"
              />
              Mark as sample content (prevents accidental publishing of temporary copy)
            </label>
            {renderFields()}
          </div>
        )}
      </GlassCard>

      {versions.length > 0 ? (
        <GlassCard className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-rose-500">
              <History className="h-4 w-4" />
              <h3 className="font-display text-xl font-medium text-ink-900">
                Version History
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Compare left version"
                value={compareLeftId}
                onChange={(e) => setCompareLeftId(e.target.value)}
                className="rounded-full border border-rose-400/25 bg-cream-50 px-3 py-1.5 text-xs text-ink-900"
              >
                <option value="published">Currently Published</option>
                {versions.map((v) => (
                  <option key={`l-${v.id}`} value={v.id}>
                    v{v.version} ({v.status})
                  </option>
                ))}
              </select>
              <span className="text-ink-500">vs</span>
              <select
                aria-label="Compare right version"
                value={compareRightId}
                onChange={(e) => setCompareRightId(e.target.value)}
                className="rounded-full border border-rose-400/25 bg-cream-50 px-3 py-1.5 text-xs text-ink-900"
              >
                <option value="current-draft">Current Draft (v{draftVersion})</option>
                {versions.map((v) => (
                  <option key={`r-${v.id}`} value={v.id}>
                    v{v.version} ({v.status})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setShowDiff(true)}
                className="cursor-pointer rounded-full bg-rose-500 px-3.5 py-1.5 font-semibold text-cream-50 hover:brightness-105"
              >
                Compare Selected
              </button>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            {versions.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-400/20 bg-cream-50/85 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-ink-900">
                    v{v.version} ({v.status})
                  </span>
                  {v.isSampleContent ? (
                    <span className="ml-2 text-rose-500">sample</span>
                  ) : null}
                  {v.publishedAt ? (
                    <span className="ml-2 text-ink-500">
                      {new Date(v.publishedAt).toLocaleString()}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => void handleRestore(v.id, v.version)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/30 bg-white px-3 py-1 text-[11px] font-semibold text-rose-600"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore to Draft
                </button>
              </div>
            ))}
          </div>
        </GlassCard>
      ) : null}
    </div>
  );
}
