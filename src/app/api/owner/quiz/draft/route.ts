import { NextResponse } from "next/server";

import { requireOwnerApiUser } from "@/lib/auth/guards";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getOwnerQuizContent,
  getPublishedQuizContent,
  listQuizVersions,
  saveQuizDraft,
} from "@/lib/quiz/content";
import { validateQuizDraftSave } from "@/lib/quiz/validation";

export async function GET() {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const [draftResult, publishedResult, versionsResult] = await Promise.all([
    getOwnerQuizContent(),
    getPublishedQuizContent(),
    listQuizVersions(),
  ]);

  if (draftResult.error || !draftResult.draft) {
    return NextResponse.json(
      {
        ok: false,
        error: draftResult.error ?? "Unable to load the quiz draft.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    draft: draftResult.draft,
    published: publishedResult.content ?? null,
    versions: versionsResult.versions,
    hasPublishedVersion: versionsResult.hasPublishedVersion,
  });
}

export async function PUT(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "quiz-draft" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as unknown;
  const validation = validateQuizDraftSave(body);

  if (!validation.ok || !validation.data) {
    return NextResponse.json(
      { ok: false, error: "Invalid quiz draft.", errors: validation.errors },
      { status: 400 },
    );
  }

  const result = await saveQuizDraft({
    quizContentId: validation.data.quizContentId,
    expectedVersion: validation.data.expectedVersion,
    eyebrow: validation.data.eyebrow,
    title: validation.data.title,
    intro: validation.data.intro,
    closingLine: validation.data.closingLine,
    questions: validation.data.questions,
  });

  if (!result.ok || !result.quizContentId || result.version === null) {
    const status =
      result.error ===
      "The quiz draft changed since it was loaded. Reload and try again."
        ? 409
        : result.error === "The requested quiz version was not found."
          ? 404
          : result.error === "Quiz content failed validation."
            ? 400
            : 500;

    return NextResponse.json(
      { ok: false, error: result.error ?? "Unable to save the quiz draft." },
      { status },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "save_draft",
    area: "quiz",
    entityType: "quiz_content",
    entityId: result.quizContentId,
    summary: `Saved quiz draft v${result.version} ("${validation.data.title}").`,
  });

  return NextResponse.json({
    ok: true,
    quizContentId: result.quizContentId,
    version: result.version,
  });
}
