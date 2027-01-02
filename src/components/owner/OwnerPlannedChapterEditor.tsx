"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Eye,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { Chapter16Placeholder } from "@/components/story/Chapter16Placeholder";
import { FinalBirthdayMessageExperience } from "@/components/story/FinalBirthdayMessageExperience";
import { ProposalExperience } from "@/components/story/ProposalExperience";
import { getChapterDefinition } from "@/lib/owner/chapter-registry";
import {
  DEFAULT_FUTURE_CHAPTER_CONTENT,
  getDefaultPlannedChapterContent,
  type AnyPlannedChapterPayload,
  type FutureChapterContent,
  type PlannedEditableSlug,
  type PlannedFinalBirthdayMessageContent,
  type PlannedProposalContent,
} from "@/lib/owner/planned-chapter-schemas";

interface OwnerPlannedChapterEditorProps {
  slug: PlannedEditableSlug;
  onBack: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  onActivity?: (action: string, detail?: string) => void;
  onSaved?: (
    slug: PlannedEditableSlug,
    draft: AnyPlannedChapterPayload,
    published: AnyPlannedChapterPayload | null,
  ) => void;
}

const inputCls =
  "w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 placeholder:text-ink-500/70 focus:border-rose-400/60 focus:outline-none";

const labelCls =
  "mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-ink-700";

export function OwnerPlannedChapterEditor({
  slug,
  onBack,
  onDirtyChange,
  onActivity,
  onSaved,
}: OwnerPlannedChapterEditorProps) {
  const chapter = getChapterDefinition(slug);
  const [payload, setPayload] = useState<AnyPlannedChapterPayload>(() =>
    getDefaultPlannedChapterContent(slug),
  );
  const [publishedPayload, setPublishedPayload] =
    useState<AnyPlannedChapterPayload | null>(null);
  const [baselineJson, setBaselineJson] = useState<string>(() =>
    JSON.stringify(getDefaultPlannedChapterContent(slug)),
  );
  const [draftVersion, setDraftVersion] = useState<number>(0);
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null);
  const [hasPublishedVersion, setHasPublishedVersion] =
    useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [publishing, setPublishing] = useState<boolean>(false);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [recoverableDraft, setRecoverableDraft] =
    useState<AnyPlannedChapterPayload | null>(null);

  const recoveryKey = `ascu:owner-draft-recovery:v1:${slug}`;
  const dirty = JSON.stringify(payload) !== baselineJson;

  useEffect(() => {
    onDirtyChange?.(dirty);
    if (dirty && typeof window !== "undefined") {
      try {
        window.sessionStorage.setItem(recoveryKey, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [dirty, onDirtyChange, payload, recoveryKey]);

  const loadChapter = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/planned-chapters/${slug}`, {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        draft?: AnyPlannedChapterPayload;
        published?: AnyPlannedChapterPayload | null;
        draftVersion?: number;
        publishedVersion?: number | null;
        hasPublishedVersion?: boolean;
      } | null;

      if (!res.ok || !data?.ok || !data.draft) {
        setError(data?.error ?? "Could not load chapter content.");
        return;
      }

      setPayload(data.draft);
      setPublishedPayload(data.published ?? null);
      setBaselineJson(JSON.stringify(data.draft));
      setDraftVersion(data.draftVersion ?? 0);
      setPublishedVersion(data.publishedVersion ?? null);
      setHasPublishedVersion(Boolean(data.hasPublishedVersion));
    } catch {
      setError("Network error while loading chapter content.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    let active = true;
    fetch(`/api/owner/planned-chapters/${slug}`, {
      cache: "no-store",
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        const parsed = data as {
          ok?: boolean;
          error?: string;
          draft?: AnyPlannedChapterPayload;
          published?: AnyPlannedChapterPayload | null;
          draftVersion?: number;
          publishedVersion?: number | null;
          hasPublishedVersion?: boolean;
        } | null;

        if (!ok || !parsed?.ok || !parsed.draft) {
          setError(parsed?.error ?? "Could not load chapter content.");
          return;
        }

        setPayload(parsed.draft);
        setPublishedPayload(parsed.published ?? null);
        setBaselineJson(JSON.stringify(parsed.draft));
        setDraftVersion(parsed.draftVersion ?? 0);
        setPublishedVersion(parsed.publishedVersion ?? null);
        setHasPublishedVersion(Boolean(parsed.hasPublishedVersion));

        if (typeof window !== "undefined") {
          try {
            const rawSnap = window.sessionStorage.getItem(
              `ascu:owner-draft-recovery:v1:${slug}`,
            );
            if (rawSnap && rawSnap !== JSON.stringify(parsed.draft)) {
              setRecoverableDraft(JSON.parse(rawSnap) as AnyPlannedChapterPayload);
            }
          } catch {
            // ignore
          }
        }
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
  }, [slug]);

  const handleSaveDraft = async () => {
    setError(null);
    setStatusMessage(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/owner/planned-chapters/${slug}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          expectedVersion: draftVersion,
          payload,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        version?: number;
        draft?: AnyPlannedChapterPayload;
      } | null;

      if (!res.ok || !data?.ok || !data.draft) {
        setError(data?.error ?? "Could not save draft.");
        return;
      }

      setPayload(data.draft);
      setBaselineJson(JSON.stringify(data.draft));
      setDraftVersion(data.version ?? draftVersion + 1);
      setStatusMessage(`Saved draft v${data.version ?? draftVersion + 1}.`);
      onActivity?.(
        "Saved draft",
        `${chapter?.title ?? slug} (v${data.version ?? draftVersion + 1})`,
      );
      onSaved?.(slug, data.draft, publishedPayload);
    } catch {
      setError("Network error while saving draft.");
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setError(null);
    setStatusMessage(null);
    if (dirty || draftVersion === 0) {
      setError("Save your draft changes before publishing.");
      return;
    }
    if (payload.isSampleContent) {
      setError(
        "Uncheck 'Mark as sample content' after replacing temporary copy before publishing.",
      );
      return;
    }

    setPublishing(true);
    try {
      const res = await fetch(`/api/owner/planned-chapters/${slug}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expectedVersion: draftVersion }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        publishedVersion?: number;
        newDraftVersion?: number;
        published?: AnyPlannedChapterPayload;
      } | null;

      if (!res.ok || !data?.ok || !data.published) {
        setError(data?.error ?? "Could not publish chapter.");
        return;
      }

      setPublishedPayload(data.published);
      setPublishedVersion(data.publishedVersion ?? draftVersion);
      setDraftVersion(data.newDraftVersion ?? draftVersion + 1);
      setHasPublishedVersion(true);
      setStatusMessage(
        `Published v${data.publishedVersion}. Next draft ready at v${data.newDraftVersion}.`,
      );
      onActivity?.(
        "Published",
        `${chapter?.title ?? slug} (v${data.publishedVersion})`,
      );
      onSaved?.(slug, payload, data.published);
    } catch {
      setError("Network error while publishing.");
    } finally {
      setPublishing(false);
    }
  };

  const renderFields = () => {
    if (slug === "final-birthday-message") {
      const d = payload as PlannedFinalBirthdayMessageContent;
      return (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Eyebrow</label>
              <input
                type="text"
                className={inputCls}
                value={d.eyebrow}
                onChange={(e) => setPayload({ ...d, eyebrow: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Title</label>
              <input
                type="text"
                className={inputCls}
                value={d.title}
                onChange={(e) => setPayload({ ...d, title: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Sealed Envelope Prompt</label>
            <textarea
              rows={2}
              className={inputCls}
              value={d.sealedPrompt}
              onChange={(e) =>
                setPayload({ ...d, sealedPrompt: e.target.value })
              }
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>Open Button Label</label>
              <input
                type="text"
                className={inputCls}
                value={d.openLabel}
                onChange={(e) => setPayload({ ...d, openLabel: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Salutation</label>
              <input
                type="text"
                className={inputCls}
                value={d.salutation}
                onChange={(e) =>
                  setPayload({ ...d, salutation: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>Closing Signature</label>
              <input
                type="text"
                className={inputCls}
                value={d.closingSignature}
                onChange={(e) =>
                  setPayload({ ...d, closingSignature: e.target.value })
                }
              />
            </div>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className={labelCls}>Letter Paragraphs (1–8)</label>
              {d.paragraphs.length < 8 ? (
                <button
                  type="button"
                  onClick={() =>
                    setPayload({ ...d, paragraphs: [...d.paragraphs, ""] })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/30 bg-white px-3 py-1 text-xs font-semibold text-rose-600 hover:bg-blush-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Paragraph
                </button>
              ) : null}
            </div>
            {d.paragraphs.map((para, idx) => (
              <div key={idx} className="flex items-start gap-2">
                <textarea
                  rows={3}
                  className={inputCls}
                  value={para}
                  onChange={(e) => {
                    const next = [...d.paragraphs];
                    next[idx] = e.target.value;
                    setPayload({ ...d, paragraphs: next });
                  }}
                />
                {d.paragraphs.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove paragraph ${idx + 1}`}
                    onClick={() =>
                      setPayload({
                        ...d,
                        paragraphs: d.paragraphs.filter((_, i) => i !== idx),
                      })
                    }
                    className="mt-1 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-rose-600 hover:bg-blush-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          <div>
            <label className={labelCls}>Replay Button Label</label>
            <input
              type="text"
              className={inputCls}
              value={d.replayLabel}
              onChange={(e) => setPayload({ ...d, replayLabel: e.target.value })}
            />
          </div>
        </div>
      );
    }

    if (slug === "future-chapter") {
      const d = payload as FutureChapterContent;
      const sections = d.sections ?? DEFAULT_FUTURE_CHAPTER_CONTENT.sections ?? [];
      return (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Eyebrow</label>
              <input
                type="text"
                className={inputCls}
                value={d.eyebrow}
                onChange={(e) => setPayload({ ...d, eyebrow: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Title</label>
              <input
                type="text"
                className={inputCls}
                value={d.title}
                onChange={(e) => setPayload({ ...d, title: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              rows={3}
              className={inputCls}
              value={d.description}
              onChange={(e) =>
                setPayload({ ...d, description: e.target.value })
              }
            />
          </div>
          <div>
            <label className={labelCls}>Badge Label</label>
            <input
              type="text"
              className={inputCls}
              value={d.badgeLabel}
              onChange={(e) => setPayload({ ...d, badgeLabel: e.target.value })}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className={labelCls}>
                Future Horizon Cards ({sections.length}/6)
              </span>
              {sections.length < 6 ? (
                <button
                  type="button"
                  onClick={() =>
                    setPayload({
                      ...d,
                      sections: [
                        ...sections,
                        {
                          id: `future-${Date.now()}`,
                          horizon: "Someday",
                          heading: "New Chapter Ahead",
                          note: "Write your future note here.",
                        },
                      ],
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-400/30 bg-white px-3 py-1 text-xs font-semibold text-rose-600"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Section
                </button>
              ) : null}
            </div>
            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="space-y-2 rounded-2xl border border-rose-400/20 bg-cream-50/80 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-rose-600">
                    Section {idx + 1}
                  </span>
                  {sections.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPayload({
                          ...d,
                          sections: sections.filter((_, i) => i !== idx),
                        })
                      }
                      className="cursor-pointer text-xs text-rose-600 hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={sec.horizon}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx] = { ...sec, horizon: e.target.value };
                      setPayload({ ...d, sections: next });
                    }}
                    placeholder="Horizon (e.g. Next Season)"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx] = { ...sec, heading: e.target.value };
                      setPayload({ ...d, sections: next });
                    }}
                    placeholder="Heading"
                    className={inputCls}
                  />
                </div>
                <textarea
                  rows={2}
                  value={sec.note}
                  onChange={(e) => {
                    const next = [...sections];
                    next[idx] = { ...sec, note: e.target.value };
                    setPayload({ ...d, sections: next });
                  }}
                  placeholder="Future note"
                  className={inputCls}
                />
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Closing Eyebrow</label>
              <input
                type="text"
                className={inputCls}
                value={d.completedEyebrow ?? ""}
                onChange={(e) =>
                  setPayload({ ...d, completedEyebrow: e.target.value })
                }
              />
            </div>
            <div>
              <label className={labelCls}>Closing Title</label>
              <input
                type="text"
                className={inputCls}
                value={d.completedTitle ?? ""}
                onChange={(e) =>
                  setPayload({ ...d, completedTitle: e.target.value })
                }
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Closing Message</label>
            <textarea
              rows={2}
              className={inputCls}
              value={d.completedLine ?? ""}
              onChange={(e) =>
                setPayload({ ...d, completedLine: e.target.value })
              }
            />
          </div>
        </div>
      );
    }

    const d = payload as PlannedProposalContent;
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Eyebrow</label>
            <input
              type="text"
              className={inputCls}
              value={d.eyebrow}
              onChange={(e) => setPayload({ ...d, eyebrow: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>Main Question</label>
            <input
              type="text"
              className={inputCls}
              value={d.question}
              onChange={(e) => setPayload({ ...d, question: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Introduction</label>
          <textarea
            rows={3}
            className={inputCls}
            value={d.intro}
            onChange={(e) => setPayload({ ...d, intro: e.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Yes Button Label</label>
            <input
              type="text"
              className={inputCls}
              value={d.yesLabel}
              onChange={(e) => setPayload({ ...d, yesLabel: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>No Button Label</label>
            <input
              type="text"
              className={inputCls}
              value={d.noLabel}
              onChange={(e) => setPayload({ ...d, noLabel: e.target.value })}
            />
          </div>
          <div>
            <label className={labelCls}>No Whisper Text</label>
            <input
              type="text"
              className={inputCls}
              value={d.noWhisper}
              onChange={(e) => setPayload({ ...d, noWhisper: e.target.value })}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Accepted Eyebrow</label>
            <input
              type="text"
              className={inputCls}
              value={d.acceptedEyebrow}
              onChange={(e) =>
                setPayload({ ...d, acceptedEyebrow: e.target.value })
              }
            />
          </div>
          <div>
            <label className={labelCls}>Accepted Title</label>
            <input
              type="text"
              className={inputCls}
              value={d.acceptedTitle}
              onChange={(e) =>
                setPayload({ ...d, acceptedTitle: e.target.value })
              }
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Accepted Celebration Message</label>
          <textarea
            rows={2}
            className={inputCls}
            value={d.acceptedLine}
            onChange={(e) => setPayload({ ...d, acceptedLine: e.target.value })}
          />
        </div>
        <div>
          <label className={labelCls}>Replay Button Label</label>
          <input
            type="text"
            className={inputCls}
            value={d.replayLabel}
            onChange={(e) => setPayload({ ...d, replayLabel: e.target.value })}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-500"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Chapters
            </button>
            <h2 className="font-display text-2xl font-medium text-ink-900">
              {chapter?.order ? `Chapter ${chapter.order}: ` : ""}
              {chapter?.title ?? slug}
            </h2>
            <p className="text-xs text-ink-700">
              Draft v{draftVersion} ·{" "}
              {hasPublishedVersion
                ? `Published v${publishedVersion ?? 1}`
                : "Not published yet"}{" "}
              · {dirty ? "Unsaved changes." : "All edits synced."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadChapter()}
              disabled={loading || saving}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-ink-700 hover:border-rose-400/60 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload
            </button>
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:border-rose-400/60"
            >
              <Eye className="h-3.5 w-3.5" />
              {showPreview ? "Hide Preview" : "Live Preview"}
            </button>
            <button
              type="button"
              disabled={saving || loading}
              onClick={() => void handleSaveDraft()}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/40 bg-blush-100 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-blush-200 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving…" : "Save Draft"}
            </button>
            <button
              type="button"
              disabled={publishing || saving || loading}
              onClick={() => void handlePublish()}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-4 py-2 text-xs font-semibold text-cream-50 shadow-sm disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {publishing ? "Publishing…" : "Publish"}
            </button>
          </div>
        </div>

        {error ? (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-400/35 bg-blush-100/90 px-4 py-3 text-xs font-medium text-rose-600">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {statusMessage ? (
          <div className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-3 text-xs font-medium text-ink-900">
            <Check className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {recoverableDraft ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/30 bg-warm-100/80 px-4 py-3 text-xs text-ink-900">
            <span>
              <strong>Draft Recovery (Local Browser Snapshot):</strong> A newer
              unsaved draft snapshot was found from this session.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPayload(recoverableDraft);
                  setRecoverableDraft(null);
                  setStatusMessage(
                    "Recovered local draft snapshot. Click Save Draft to persist.",
                  );
                }}
                className="cursor-pointer rounded-full bg-rose-500 px-3 py-1 font-semibold text-cream-50"
              >
                Recover Snapshot
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoverableDraft(null);
                  if (typeof window !== "undefined") {
                    window.sessionStorage.removeItem(recoveryKey);
                  }
                }}
                className="cursor-pointer rounded-full border border-rose-400/30 bg-white px-3 py-1 font-semibold text-ink-700"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        {loading ? (
          <p className="mt-6 text-sm text-ink-700">Loading chapter editor…</p>
        ) : (
          <div className="mt-6 space-y-6">
            {renderFields()}
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700">
              <input
                type="checkbox"
                checked={payload.isSampleContent}
                onChange={(e) =>
                  setPayload({ ...payload, isSampleContent: e.target.checked })
                }
                className="h-4 w-4 accent-rose-500"
              />
              Mark as sample content (prevents accidental publishing of temporary copy)
            </label>
          </div>
        )}
      </GlassCard>

      {showPreview ? (
        <GlassCard className="p-6">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-rose-500">
            Isolated Interactive Preview (Draft)
          </p>
          {slug === "final-birthday-message" ? (
            <FinalBirthdayMessageExperience
              content={payload as PlannedFinalBirthdayMessageContent}
            />
          ) : slug === "future-chapter" ? (
            <Chapter16Placeholder content={payload as FutureChapterContent} />
          ) : (
            <ProposalExperience content={payload as PlannedProposalContent} />
          )}
        </GlassCard>
      ) : null}
    </div>
  );
}
