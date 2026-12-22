"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  HelpCircle,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { LoveQuizExperience } from "@/components/story/LoveQuizExperience";
import type { QuizContent } from "@/lib/adventures/types";

type OptionKey = "a" | "b" | "c" | "d";
const OPTION_KEYS: OptionKey[] = ["a", "b", "c", "d"];

interface EditableOption {
  key: OptionKey;
  label: string;
  isCorrect: boolean;
}

interface EditableQuestion {
  localId: string;
  prompt: string;
  options: EditableOption[];
}

interface EditableQuizForm {
  eyebrow: string;
  title: string;
  intro: string;
  closingLine: string;
  questions: EditableQuestion[];
}

interface QuizVersionSummary {
  id: string;
  version: number;
  status: "published" | "archived";
  title: string;
  isSampleContent: boolean;
  publishedAt: string | null;
}

interface QuizDraftResponse {
  ok?: boolean;
  error?: string;
  draft?: QuizContent & {
    quizContentId: string;
    version: number;
    chapterSlug: string;
  };
  versions?: QuizVersionSummary[];
  hasPublishedVersion?: boolean;
}

interface OwnerQuizEditorProps {
  onDirtyChange?: (dirty: boolean) => void;
  onActivity?: (action: string, detail?: string) => void;
}

function makeLocalId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyQuestion(): EditableQuestion {
  return {
    localId: makeLocalId(),
    prompt: "",
    options: OPTION_KEYS.map((key, idx) => ({
      key,
      label: "",
      isCorrect: idx === 0,
    })),
  };
}

function serializeForm(form: EditableQuizForm): string {
  return JSON.stringify({
    eyebrow: form.eyebrow,
    title: form.title,
    intro: form.intro,
    closingLine: form.closingLine,
    questions: form.questions.map((q) => ({
      prompt: q.prompt,
      options: q.options.map((o) => ({
        key: o.key,
        label: o.label,
        isCorrect: o.isCorrect,
      })),
    })),
  });
}

function toEditableForm(
  draft: QuizContent & { quizContentId: string; version: number },
): EditableQuizForm {
  return {
    eyebrow: draft.eyebrow,
    title: draft.title,
    intro: draft.intro,
    closingLine: draft.closingLine,
    questions: draft.questions.map((q) => ({
      localId: q.id || makeLocalId(),
      prompt: q.prompt,
      options: OPTION_KEYS.map((key) => {
        const match = q.options.find((o) => o.id === key);
        return {
          key,
          label: match?.label ?? "",
          isCorrect: q.correctOptionId === key,
        };
      }),
    })),
  };
}

function validateForm(
  form: EditableQuizForm,
  options: { forPublish: boolean; hasPublishedVersion: boolean },
): string[] {
  const errors: string[] = [];

  if (!form.title.trim()) errors.push("Quiz title is required.");
  if (!form.intro.trim()) errors.push("Quiz introduction is required.");
  if (!form.closingLine.trim()) errors.push("Closing line is required.");

  if (options.forPublish && !options.hasPublishedVersion) {
    if (form.questions.length !== 6) {
      errors.push(
        `Initial publication requires exactly 6 questions (currently ${form.questions.length}).`,
      );
    }
  } else if (form.questions.length < 1 || form.questions.length > 10) {
    errors.push("Quiz must contain between 1 and 10 questions.");
  }

  form.questions.forEach((question, qIdx) => {
    if (!question.prompt.trim()) {
      errors.push(`Question ${qIdx + 1}: prompt is required.`);
    }
    if (question.options.length !== 4) {
      errors.push(`Question ${qIdx + 1}: must have 4 options.`);
    }
    question.options.forEach((opt, oIdx) => {
      if (!opt.label.trim()) {
        errors.push(
          `Question ${qIdx + 1}, Option ${OPTION_KEYS[oIdx]?.toUpperCase()}: label is required.`,
        );
      }
    });
    const correctCount = question.options.filter((o) => o.isCorrect).length;
    if (correctCount !== 1) {
      errors.push(
        `Question ${qIdx + 1}: select exactly one correct answer.`,
      );
    }
  });

  return errors;
}

export function OwnerQuizEditor({
  onDirtyChange,
  onActivity,
}: OwnerQuizEditorProps) {
  const [loading, setLoading] = useState(true);
  const [quizContentId, setQuizContentId] = useState<string | null>(null);
  const [version, setVersion] = useState<number>(1);
  const [hasPublishedVersion, setHasPublishedVersion] = useState(false);
  const [versions, setVersions] = useState<QuizVersionSummary[]>([]);

  const [form, setForm] = useState<EditableQuizForm>({
    eyebrow: "",
    title: "",
    intro: "",
    closingLine: "",
    questions: [],
  });
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessages, setErrorMessages] = useState<string[]>([]);
  const [conflictDetected, setConflictDetected] = useState(false);

  const isDirty = useMemo(() => {
    if (!savedSnapshot) return false;
    return serializeForm(form) !== savedSnapshot;
  }, [form, savedSnapshot]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const applyDraftResponse = useCallback((data: QuizDraftResponse) => {
    if (!data.draft) return;
    const nextForm = toEditableForm(data.draft);
    setQuizContentId(data.draft.quizContentId);
    setVersion(data.draft.version);
    setHasPublishedVersion(Boolean(data.hasPublishedVersion));
    setVersions(data.versions ?? []);
    setForm(nextForm);
    setSavedSnapshot(serializeForm(nextForm));
    setConfirmPublish(false);
  }, []);

  const loadDraft = useCallback(async () => {
    setLoading(true);
    setErrorMessages([]);
    setConflictDetected(false);

    try {
      const res = await fetch("/api/owner/quiz/draft", { method: "GET" });
      const data = (await res.json().catch(() => null)) as QuizDraftResponse | null;

      if (!res.ok || !data?.ok || !data.draft) {
        setErrorMessages([
          data?.error ?? "Unable to load the Chapter 4 quiz draft.",
        ]);
        return;
      }

      applyDraftResponse(data);
    } catch {
      setErrorMessages(["Network error while loading the quiz draft."]);
    } finally {
      setLoading(false);
    }
  }, [applyDraftResponse]);

  useEffect(() => {
    let active = true;
    fetch("/api/owner/quiz/draft", { method: "GET" })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as QuizDraftResponse | null;
        if (!active) return;
        if (!res.ok || !data?.ok || !data.draft) {
          setErrorMessages([
            data?.error ?? "Unable to load the Chapter 4 quiz draft.",
          ]);
          return;
        }
        applyDraftResponse(data);
      })
      .catch(() => {
        if (active) {
          setErrorMessages(["Network error while loading the quiz draft."]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applyDraftResponse]);

  const handleSaveDraft = async (): Promise<boolean> => {
    if (!quizContentId || saving) return false;

    const clientErrors = validateForm(form, {
      forPublish: false,
      hasPublishedVersion,
    });
    if (clientErrors.length > 0) {
      setErrorMessages(clientErrors);
      setStatusMessage(null);
      return false;
    }

    setSaving(true);
    setErrorMessages([]);
    setStatusMessage(null);
    setConflictDetected(false);

    try {
      const res = await fetch("/api/owner/quiz/draft", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizContentId,
          expectedVersion: version,
          eyebrow: form.eyebrow,
          title: form.title,
          intro: form.intro,
          closingLine: form.closingLine,
          questions: form.questions.map((q) => ({
            prompt: q.prompt,
            isActive: true,
            options: q.options.map((o) => ({
              key: o.key,
              label: o.label,
              isCorrect: o.isCorrect,
            })),
          })),
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        quizContentId?: string;
        version?: number;
        error?: string;
        errors?: string[];
      } | null;

      if (res.status === 409) {
        setConflictDetected(true);
        setErrorMessages([
          data?.error ??
            "This draft was updated elsewhere. Reload the latest draft before saving.",
        ]);
        return false;
      }

      if (!res.ok || !data?.ok || !data.quizContentId || !data.version) {
        setErrorMessages(
          data?.errors && data.errors.length > 0
            ? data.errors
            : [data?.error ?? "Unable to save quiz draft."],
        );
        return false;
      }

      setQuizContentId(data.quizContentId);
      setVersion(data.version);
      setSavedSnapshot(serializeForm(form));
      setStatusMessage(`Draft saved (v${data.version}).`);
      onActivity?.("Saved quiz draft", `v${data.version}`);
      return true;
    } catch {
      setErrorMessages(["Network error while saving the quiz draft."]);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!quizContentId || publishing) return;

    const publishErrors = validateForm(form, {
      forPublish: true,
      hasPublishedVersion,
    });
    if (publishErrors.length > 0) {
      setErrorMessages(publishErrors);
      setConfirmPublish(false);
      return;
    }

    if (isDirty) {
      setErrorMessages([
        "Please save your draft changes before publishing to guests.",
      ]);
      setConfirmPublish(false);
      return;
    }

    setPublishing(true);
    setErrorMessages([]);
    setStatusMessage(null);
    setConflictDetected(false);

    try {
      const res = await fetch("/api/owner/quiz/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizContentId,
          expectedVersion: version,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        publishedVersion?: number;
        draftQuizContentId?: string;
        draftVersion?: number;
        error?: string;
        errors?: string[];
      } | null;

      if (res.status === 409) {
        setConflictDetected(true);
        setConfirmPublish(false);
        setErrorMessages([
          data?.error ??
            "The quiz draft changed since it was loaded. Reload and try again.",
        ]);
        return;
      }

      if (!res.ok || !data?.ok) {
        setConfirmPublish(false);
        setErrorMessages(
          data?.errors && data.errors.length > 0
            ? data.errors
            : [data?.error ?? "Unable to publish the quiz."],
        );
        return;
      }

      setConfirmPublish(false);
      await loadDraft();
      setStatusMessage(
        `Published quiz v${data.publishedVersion ?? ""} to guests.`,
      );
      onActivity?.(
        "Published quiz",
        `v${data.publishedVersion ?? ""}`,
      );
    } catch {
      setErrorMessages(["Network error while publishing the quiz."]);
    } finally {
      setPublishing(false);
    }
  };

  const handleRestore = async (sourceId: string) => {
    if (restoringId) return;
    if (
      isDirty &&
      !window.confirm(
        "You have unsaved draft edits. Restoring a past version will replace the current draft. Continue?",
      )
    ) {
      return;
    }

    setRestoringId(sourceId);
    setErrorMessages([]);
    setStatusMessage(null);
    setConflictDetected(false);

    try {
      const res = await fetch("/api/owner/quiz/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceId,
          expectedVersion: version,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        version?: number;
        error?: string;
      } | null;

      if (res.status === 409) {
        setConflictDetected(true);
        setErrorMessages([
          data?.error ??
            "The quiz draft changed since it was loaded. Reload and try again.",
        ]);
        return;
      }

      if (!res.ok || !data?.ok) {
        setErrorMessages([data?.error ?? "Unable to restore that quiz version."]);
        return;
      }

      await loadDraft();
      setStatusMessage(`Restored version into draft v${data.version ?? ""}.`);
      onActivity?.("Restored quiz version", `into draft v${data.version ?? ""}`);
    } catch {
      setErrorMessages(["Network error while restoring quiz version."]);
    } finally {
      setRestoringId(null);
    }
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= form.questions.length) return;
    setForm((prev) => {
      const next = [...prev.questions];
      const [moved] = next.splice(index, 1);
      if (!moved) return prev;
      next.splice(target, 0, moved);
      return { ...prev, questions: next };
    });
  };

  const deleteQuestion = (index: number) => {
    if (form.questions.length <= 1) return;
    setForm((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== index),
    }));
  };

  const addQuestion = () => {
    if (form.questions.length >= 10) return;
    setForm((prev) => ({
      ...prev,
      questions: [...prev.questions, createEmptyQuestion()],
    }));
  };

  const previewContent: QuizContent = useMemo(
    () => ({
      eyebrow: form.eyebrow || "Chapter 4",
      title: form.title || "The Story of Us Quiz",
      intro: form.intro,
      closingLine: form.closingLine,
      isSampleContent: false,
      questions: form.questions.map((q) => {
        const correct = q.options.find((o) => o.isCorrect);
        return {
          id: q.localId,
          prompt: q.prompt || "Untitled question",
          options: q.options.map((o) => ({
            id: o.key,
            label: o.label || `Option ${o.key.toUpperCase()}`,
          })),
          correctOptionId: correct?.key ?? "a",
          isSample: false,
        };
      }),
    }),
    [form],
  );

  if (loading) {
    return (
      <GlassCard className="p-6">
        <p className="text-sm text-ink-700">Loading Chapter 4 Quiz draft…</p>
      </GlassCard>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-500">
              Chapter 4 · Quiz CMS
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900 sm:text-3xl">
              The Story of Us Quiz
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Draft v{version} · {form.questions.length}{" "}
              {form.questions.length === 1 ? "question" : "questions"}
              {!hasPublishedVersion
                ? " (initial publish requires 6 questions)"
                : " (1–10 questions allowed)"}
              {isDirty ? " · Unsaved changes" : " · All changes saved"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowPreview((prev) => !prev)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white/90 px-4 py-2 text-xs font-semibold text-rose-600 transition hover:border-rose-400/60 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              <Eye className="h-3.5 w-3.5" />
              {showPreview ? "Hide Preview" : "Preview Draft"}
            </button>

            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving || publishing}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/35 bg-cream-50 px-5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-white disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving…" : "Save Draft"}
            </button>

            <button
              type="button"
              onClick={() => setConfirmPublish(true)}
              disabled={saving || publishing}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-2 text-xs font-semibold text-cream-50 shadow-sm transition hover:brightness-105 disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
            >
              <Send className="h-3.5 w-3.5" />
              Publish Quiz
            </button>
          </div>
        </div>

        {/* Publish Confirmation */}
        {confirmPublish ? (
          <div
            role="alertdialog"
            aria-label="Confirm quiz publication"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/35 bg-white/95 p-4"
          >
            <p className="text-xs leading-relaxed text-ink-900">
              Publish draft <strong>v{version}</strong> to guests? Existing
              published content will be archived and can be restored anytime.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmPublish(false)}
                disabled={publishing}
                className="inline-flex min-h-[40px] cursor-pointer items-center rounded-full border border-rose-400/30 bg-cream-50 px-4 py-1.5 text-xs font-medium text-ink-700 hover:bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-cream-50 hover:bg-rose-600 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" />
                {publishing ? "Publishing…" : "Confirm Publish"}
              </button>
            </div>
          </div>
        ) : null}

        {/* Status & Validation Feedback */}
        {statusMessage ? (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-xs font-medium text-rose-600"
          >
            {statusMessage}
          </p>
        ) : null}

        {errorMessages.length > 0 ? (
          <div
            role="alert"
            className="mt-4 space-y-2 rounded-2xl border border-rose-500/35 bg-white/95 p-4 text-xs text-rose-600"
          >
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Please review the following:</span>
            </div>
            <ul className="list-disc space-y-1 pl-5">
              {errorMessages.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
            {conflictDetected ? (
              <button
                type="button"
                onClick={() => void loadDraft()}
                className="mt-2 inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/40 bg-blush-100/70 px-4 py-1.5 text-xs font-semibold text-rose-600 hover:bg-blush-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reload Latest Draft
              </button>
            ) : null}
          </div>
        ) : null}
      </GlassCard>

      {/* Inline Draft Preview (isolated from guest progression) */}
      {showPreview ? (
        <GlassCard className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between border-b border-rose-400/15 pb-3">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              Draft Preview (Owner Only · Does Not Affect Guest Progress)
            </p>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="cursor-pointer text-xs font-medium text-rose-600 hover:underline"
            >
              Close Preview
            </button>
          </div>
          <LoveQuizExperience content={previewContent} />
        </GlassCard>
      ) : null}

      {/* Introduction & Closing Copy */}
      <GlassCard className="p-6">
        <h3 className="font-display text-xl font-medium text-ink-900">
          Introduction &amp; Closing Copy
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="quiz-eyebrow"
              className="mb-1.5 block text-xs font-medium text-ink-700"
            >
              Eyebrow
            </label>
            <input
              id="quiz-eyebrow"
              type="text"
              value={form.eyebrow}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, eyebrow: e.target.value }))
              }
              placeholder="e.g. Chapter 4 · how well you know us"
              className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="quiz-title"
              className="mb-1.5 block text-xs font-medium text-ink-700"
            >
              Quiz Title
            </label>
            <input
              id="quiz-title"
              type="text"
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="The Story of Us Quiz"
              className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="quiz-intro"
              className="mb-1.5 block text-xs font-medium text-ink-700"
            >
              Introduction Copy
            </label>
            <textarea
              id="quiz-intro"
              rows={2}
              value={form.intro}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, intro: e.target.value }))
              }
              className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="quiz-closing"
              className="mb-1.5 block text-xs font-medium text-ink-700"
            >
              Closing Result Line
            </label>
            <textarea
              id="quiz-closing"
              rows={2}
              value={form.closingLine}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, closingLine: e.target.value }))
              }
              className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-ink-500">
              Shown at the end of the quiz alongside the automatic score-based
              closing tone.
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Questions Editor */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-medium text-ink-900">
              Questions ({form.questions.length}/10)
            </h3>
            <p className="text-xs text-ink-700">
              Each question requires 4 options and exactly 1 correct answer.
            </p>
          </div>

          <button
            type="button"
            onClick={addQuestion}
            disabled={form.questions.length >= 10}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2 text-xs font-semibold text-rose-600 shadow-sm transition hover:border-rose-400/60 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Question
          </button>
        </div>

        {form.questions.map((question, qIndex) => (
          <GlassCard key={question.localId} className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blush-100 text-xs font-semibold text-rose-600">
                  {qIndex + 1}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.16em] text-rose-500">
                  <HelpCircle className="h-3.5 w-3.5" />
                  Question {qIndex + 1}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => moveQuestion(qIndex, -1)}
                  disabled={qIndex === 0}
                  aria-label={`Move question ${qIndex + 1} up`}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-cream-50 text-ink-700 transition hover:bg-white disabled:opacity-40"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => moveQuestion(qIndex, 1)}
                  disabled={qIndex === form.questions.length - 1}
                  aria-label={`Move question ${qIndex + 1} down`}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-cream-50 text-ink-700 transition hover:bg-white disabled:opacity-40"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteQuestion(qIndex)}
                  disabled={form.questions.length <= 1}
                  aria-label={`Delete question ${qIndex + 1}`}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-cream-50 text-rose-600 transition hover:bg-blush-100 disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor={`q-prompt-${question.localId}`}
                className="mb-1.5 block text-xs font-medium text-ink-700"
              >
                Question Prompt
              </label>
              <input
                id={`q-prompt-${question.localId}`}
                type="text"
                value={question.prompt}
                onChange={(e) => {
                  const value = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    questions: prev.questions.map((item, idx) =>
                      idx === qIndex ? { ...item, prompt: value } : item,
                    ),
                  }));
                }}
                placeholder="Write your question…"
                className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
              />
            </div>

            <fieldset className="mt-4">
              <legend className="mb-2 text-xs font-medium text-ink-700">
                Answer Options (select the one correct answer)
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {question.options.map((opt, optIdx) => (
                  <div
                    key={opt.key}
                    className={`flex items-center gap-2.5 rounded-2xl border p-2.5 transition ${
                      opt.isCorrect
                        ? "border-rose-400/60 bg-blush-100/55"
                        : "border-rose-400/20 bg-cream-50/75"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`correct-${question.localId}`}
                      id={`correct-${question.localId}-${opt.key}`}
                      checked={opt.isCorrect}
                      onChange={() => {
                        setForm((prev) => ({
                          ...prev,
                          questions: prev.questions.map((item, idx) =>
                            idx === qIndex
                              ? {
                                  ...item,
                                  options: item.options.map((o) => ({
                                    ...o,
                                    isCorrect: o.key === opt.key,
                                  })),
                                }
                              : item,
                          ),
                        }));
                      }}
                      aria-label={`Mark option ${opt.key.toUpperCase()} as correct for question ${qIndex + 1}`}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-rose-500"
                    />
                    <label
                      htmlFor={`opt-label-${question.localId}-${opt.key}`}
                      className="text-xs font-semibold uppercase text-rose-500"
                    >
                      {opt.key.toUpperCase()}
                    </label>
                    <input
                      id={`opt-label-${question.localId}-${opt.key}`}
                      type="text"
                      value={opt.label}
                      onChange={(e) => {
                        const value = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          questions: prev.questions.map((item, idx) =>
                            idx === qIndex
                              ? {
                                  ...item,
                                  options: item.options.map((o, i) =>
                                    i === optIdx ? { ...o, label: value } : o,
                                  ),
                                }
                              : item,
                          ),
                        }));
                      }}
                      placeholder={`Option ${opt.key.toUpperCase()}`}
                      className="min-w-0 flex-1 rounded-xl border border-rose-400/20 bg-white/90 px-3 py-1.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          </GlassCard>
        ))}
      </div>

      {/* Published & Archived Version History */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-rose-500" />
          <h3 className="font-display text-xl font-medium text-ink-900">
            Published &amp; Archived Versions
          </h3>
        </div>
        {versions.length === 0 ? (
          <p className="mt-2 text-xs text-ink-500">
            No published or archived versions yet. Publish your first 6-question
            quiz to create a version history.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {versions.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/20 bg-cream-50/85 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-ink-900">
                    v{item.version} · {item.title || "Untitled Quiz"}
                    <span
                      className={`ml-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        item.status === "published"
                          ? "bg-blush-200 text-rose-600"
                          : "bg-ink-500/10 text-ink-500"
                      }`}
                    >
                      {item.status}
                    </span>
                  </p>
                  {item.publishedAt ? (
                    <p className="text-[11px] text-ink-500">
                      Published {new Date(item.publishedAt).toLocaleString()}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => void handleRestore(item.id)}
                  disabled={restoringId !== null}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-4 py-1.5 text-xs font-semibold text-rose-600 transition hover:border-rose-400/60 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {restoringId === item.id ? "Restoring…" : "Restore to Draft"}
                </button>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
