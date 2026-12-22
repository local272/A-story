import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { QuizContent, QuizQuestion } from "@/lib/adventures/types";
import { LOVE_QUIZ_CONTENT } from "@/lib/adventures/quiz-data";

export const QUIZ_CHAPTER_SLUG = "story-quiz";

export interface QuizDraftQuestion {
  prompt: string;
  options: {
    key: string;
    label: string;
    isCorrect: boolean;
  }[];
  isActive?: boolean;
}

export interface QuizDraftContent extends QuizContent {
  quizContentId: string;
  version: number;
  chapterSlug: string;
}

export interface QuizLoadResult {
  content: QuizContent | null;
  error: string | null;
}

export interface QuizDraftLoadResult {
  draft: QuizDraftContent | null;
  error: string | null;
}

export interface QuizMutationResult {
  ok: boolean;
  quizContentId: string | null;
  version: number | null;
  error: string | null;
}

export interface QuizPublishResult {
  ok: boolean;
  publishedQuizContentId: string | null;
  publishedVersion: number | null;
  draftQuizContentId: string | null;
  draftVersion: number | null;
  error: string | null;
}

export interface QuizRestoreResult {
  ok: boolean;
  quizContentId: string | null;
  version: number | null;
  error: string | null;
}

export interface QuizVersionSummary {
  id: string;
  version: number;
  status: "published" | "archived";
  title: string;
  isSampleContent: boolean;
  publishedAt: string | null;
}

interface QuizContentRow {
  id: string;
  chapter_slug: string;
  status: string;
  version: number;
  eyebrow: string;
  title: string;
  intro: string;
  closing_line: string;
  is_sample_content: boolean;
  published_at: string | null;
}

interface QuizQuestionRow {
  id: string;
  quiz_content_id: string;
  prompt: string;
  sort_order: number;
  is_active: boolean;
}

interface QuizOptionRow {
  id: string;
  question_id: string;
  option_key: string;
  label: string;
  sort_order: number;
  is_correct: boolean;
}

function toSampleJson(content: QuizContent): unknown {
  return content.questions.map((question) => ({
    prompt: question.prompt,
    options: question.options.map((option) => ({
      key: option.id,
      label: option.label,
      isCorrect: option.id === question.correctOptionId,
    })),
  }));
}

function safeString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function safeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function convertQuizRows(
  contentRow: QuizContentRow,
  questionRows: QuizQuestionRow[],
  optionRows: QuizOptionRow[],
): QuizContent | null {
  const questions: QuizQuestion[] = [];

  for (const questionRow of questionRows.sort(
    (a, b) => a.sort_order - b.sort_order,
  )) {
    const options = optionRows
      .filter((option) => option.question_id === questionRow.id)
      .sort((a, b) => a.sort_order - b.sort_order);

    if (options.length !== 4) {
      return null;
    }

    const optionKeys = new Set(options.map((option) => option.option_key));
    if (optionKeys.size !== 4) {
      return null;
    }

    const correctOptions = options.filter((option) => option.is_correct);
    if (correctOptions.length !== 1) {
      return null;
    }

    questions.push({
      id: questionRow.id,
      prompt: questionRow.prompt,
      options: options.map((option) => ({
        id: option.option_key,
        label: option.label,
      })),
      correctOptionId: correctOptions[0].option_key,
      isSample: contentRow.is_sample_content,
    });
  }

  if (questions.length === 0) {
    return null;
  }

  return {
    eyebrow: contentRow.eyebrow,
    title: contentRow.title,
    intro: contentRow.intro,
    closingLine: contentRow.closing_line,
    isSampleContent: contentRow.is_sample_content,
    questions,
  };
}

async function fetchQuizRows(quizContentId: string): Promise<{
  questions: QuizQuestionRow[];
  options: QuizOptionRow[];
  error: string | null;
}> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { questions: [], options: [], error: "Database is not configured." };
  }

  const { data: questionData, error: questionError } = await admin
    .from("quiz_questions")
    .select("id, quiz_content_id, prompt, sort_order, is_active")
    .eq("quiz_content_id", quizContentId)
    .order("sort_order", { ascending: true });

  if (questionError) {
    return { questions: [], options: [], error: questionError.message };
  }

  const questions = (questionData ?? []) as QuizQuestionRow[];
  const questionIds = questions.map((question) => question.id);

  if (questionIds.length === 0) {
    return { questions, options: [], error: null };
  }

  const { data: optionData, error: optionError } = await admin
    .from("quiz_options")
    .select("id, question_id, option_key, label, sort_order, is_correct")
    .in("question_id", questionIds)
    .order("sort_order", { ascending: true });

  if (optionError) {
    return { questions, options: [], error: optionError.message };
  }

  return {
    questions,
    options: (optionData ?? []) as QuizOptionRow[],
    error: null,
  };
}

function parseRpcRow(data: unknown): Record<string, unknown> | null {
  if (Array.isArray(data)) {
    const first = data[0];
    return first && typeof first === "object"
      ? (first as Record<string, unknown>)
      : null;
  }

  return data && typeof data === "object"
    ? (data as Record<string, unknown>)
    : null;
}

function mapRpcError(error: { code?: string; message?: string }): string {
  if (error.code === "P0001") {
    return "The quiz draft changed since it was loaded. Reload and try again.";
  }

  if (error.code === "P0002") {
    return "The requested quiz version was not found.";
  }

  if (error.code === "23514") {
    return "Quiz content failed validation.";
  }

  console.error("[quiz] unexpected RPC failure", { code: error.code ?? "unknown" });
  return "Unable to complete the quiz operation right now.";
}

export async function getPublishedQuizContent(): Promise<QuizLoadResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { content: null, error: "Database is not configured." };
  }

  const { data, error } = await admin
    .from("quiz_content")
    .select(
      "id, chapter_slug, status, version, eyebrow, title, intro, closing_line, is_sample_content, published_at",
    )
    .eq("chapter_slug", QUIZ_CHAPTER_SLUG)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    return { content: null, error: error.message };
  }

  if (!data) {
    return { content: null, error: null };
  }

  const row = data as QuizContentRow;
  const { questions, options, error: rowError } = await fetchQuizRows(row.id);

  if (rowError) {
    return { content: null, error: rowError };
  }

  const content = convertQuizRows(row, questions, options);
  if (!content) {
    return { content: null, error: "Published quiz content is invalid." };
  }

  return { content, error: null };
}

export async function getOwnerQuizContent(): Promise<QuizDraftLoadResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return { draft: null, error: "Database is not configured." };
  }

  const { data, error } = await admin
    .from("quiz_content")
    .select(
      "id, chapter_slug, status, version, eyebrow, title, intro, closing_line, is_sample_content, published_at",
    )
    .eq("chapter_slug", QUIZ_CHAPTER_SLUG)
    .eq("status", "draft")
    .maybeSingle();

  if (error) {
    return { draft: null, error: error.message };
  }

  let draftRow = data as QuizContentRow | null;

  if (!draftRow) {
    const ensured = await ensureQuizDraft();
    if (!ensured.ok || !ensured.quizContentId) {
      return { draft: null, error: ensured.error };
    }

    const { data: createdData, error: createdError } = await admin
      .from("quiz_content")
      .select(
        "id, chapter_slug, status, version, eyebrow, title, intro, closing_line, is_sample_content, published_at",
      )
      .eq("id", ensured.quizContentId)
      .maybeSingle();

    if (createdError || !createdData) {
      return {
        draft: null,
        error: createdError?.message ?? "Unable to load the quiz draft.",
      };
    }

    draftRow = createdData as QuizContentRow;
  }

  const { questions, options, error: rowError } = await fetchQuizRows(
    draftRow.id,
  );

  if (rowError) {
    return { draft: null, error: rowError };
  }

  const content = convertQuizRows(draftRow, questions, options);
  if (!content) {
    return { draft: null, error: "Draft quiz content is invalid." };
  }

  const draft: QuizDraftContent = {
    ...content,
    quizContentId: draftRow.id,
    version: draftRow.version,
    chapterSlug: draftRow.chapter_slug,
  };

  return { draft, error: null };
}

export async function ensureQuizDraft(): Promise<QuizMutationResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      quizContentId: null,
      version: null,
      error: "Database is not configured.",
    };
  }

  const { data, error } = await admin.rpc("ensure_quiz_draft", {
    p_chapter_slug: QUIZ_CHAPTER_SLUG,
    p_sample: toSampleJson(LOVE_QUIZ_CONTENT),
  });

  const row = parseRpcRow(data);
  if (error || !row) {
    return {
      ok: false,
      quizContentId: null,
      version: null,
      error: error ? mapRpcError(error) : "Unable to create the quiz draft.",
    };
  }

  return {
    ok: true,
    quizContentId: safeString(row.quiz_content_id),
    version: safeNumber(row.version),
    error: null,
  };
}

export async function saveQuizDraft(input: {
  quizContentId: string;
  expectedVersion: number;
  eyebrow: string;
  title: string;
  intro: string;
  closingLine: string;
  questions: QuizDraftQuestion[];
}): Promise<QuizMutationResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      quizContentId: null,
      version: null,
      error: "Database is not configured.",
    };
  }

  const { data, error } = await admin.rpc("save_quiz_draft", {
    p_quiz_content_id: input.quizContentId,
    p_expected_version: input.expectedVersion,
    p_eyebrow: input.eyebrow,
    p_title: input.title,
    p_intro: input.intro,
    p_closing_line: input.closingLine,
    p_questions: input.questions.map((question) => ({
      prompt: question.prompt,
      isActive: question.isActive ?? true,
      options: question.options.map((option) => ({
        key: option.key,
        label: option.label,
        isCorrect: option.isCorrect,
      })),
    })),
  });

  const row = parseRpcRow(data);
  if (error || !row) {
    return {
      ok: false,
      quizContentId: null,
      version: null,
      error: error ? mapRpcError(error) : "Unable to save the quiz draft.",
    };
  }

  return {
    ok: true,
    quizContentId: safeString(row.quiz_content_id),
    version: safeNumber(row.version),
    error: null,
  };
}

export async function publishQuiz(input: {
  quizContentId: string;
  expectedVersion: number;
}): Promise<QuizPublishResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      publishedQuizContentId: null,
      publishedVersion: null,
      draftQuizContentId: null,
      draftVersion: null,
      error: "Database is not configured.",
    };
  }

  const { data, error } = await admin.rpc("publish_quiz", {
    p_quiz_content_id: input.quizContentId,
    p_expected_version: input.expectedVersion,
  });

  const row = parseRpcRow(data);
  if (error || !row) {
    return {
      ok: false,
      publishedQuizContentId: null,
      publishedVersion: null,
      draftQuizContentId: null,
      draftVersion: null,
      error: error ? mapRpcError(error) : "Unable to publish the quiz.",
    };
  }

  return {
    ok: true,
    publishedQuizContentId: safeString(row.published_quiz_content_id),
    publishedVersion: safeNumber(row.published_version),
    draftQuizContentId: safeString(row.new_draft_quiz_content_id),
    draftVersion: safeNumber(row.new_draft_version),
    error: null,
  };
}

export async function restoreQuizVersion(input: {
  sourceId: string;
  expectedVersion: number;
}): Promise<QuizRestoreResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      ok: false,
      quizContentId: null,
      version: null,
      error: "Database is not configured.",
    };
  }

  const { data, error } = await admin.rpc("restore_quiz_version", {
    p_source_id: input.sourceId,
    p_expected_version: input.expectedVersion,
  });

  const row = parseRpcRow(data);
  if (error || !row) {
    return {
      ok: false,
      quizContentId: null,
      version: null,
      error: error ? mapRpcError(error) : "Unable to restore the quiz version.",
    };
  }

  return {
    ok: true,
    quizContentId: safeString(row.new_draft_quiz_content_id),
    version: safeNumber(row.new_draft_version),
    error: null,
  };
}

export async function listQuizVersions(): Promise<{
  versions: QuizVersionSummary[];
  hasPublishedVersion: boolean;
  error: string | null;
}> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    return {
      versions: [],
      hasPublishedVersion: false,
      error: "Database is not configured.",
    };
  }

  const { data, error } = await admin
    .from("quiz_content")
    .select("id, version, status, title, is_sample_content, published_at")
    .eq("chapter_slug", QUIZ_CHAPTER_SLUG)
    .in("status", ["published", "archived"])
    .order("version", { ascending: false })
    .limit(20);

  if (error) {
    return {
      versions: [],
      hasPublishedVersion: false,
      error: error.message,
    };
  }

  const versions: QuizVersionSummary[] = (data ?? []).map((row) => ({
    id: String(row.id),
    version: Number(row.version),
    status: row.status === "published" ? "published" : "archived",
    title: String(row.title ?? ""),
    isSampleContent: Boolean(row.is_sample_content),
    publishedAt: row.published_at ? String(row.published_at) : null,
  }));

  return {
    versions,
    hasPublishedVersion: versions.some((item) => item.status === "published"),
    error: null,
  };
}
