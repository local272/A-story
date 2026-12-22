import { NextResponse } from "next/server";

import { requireOwnerApiUser } from "@/lib/auth/guards";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publishQuiz } from "@/lib/quiz/content";
import { validateQuizPublish } from "@/lib/quiz/validation";

export async function POST(request: Request) {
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

  const body = (await request.json().catch(() => null)) as unknown;
  const validation = validateQuizPublish(body);

  if (!validation.ok || !validation.data) {
    return NextResponse.json(
      { ok: false, error: "Invalid publish request.", errors: validation.errors },
      { status: 400 },
    );
  }

  const result = await publishQuiz({
    quizContentId: validation.data.quizContentId,
    expectedVersion: validation.data.expectedVersion,
  });

  if (
    !result.ok ||
    !result.publishedQuizContentId ||
    result.publishedVersion === null ||
    !result.draftQuizContentId ||
    result.draftVersion === null
  ) {
    const status =
      result.error ===
      "The quiz draft changed since it was loaded. Reload and try again."
        ? 409
        : result.error === "The requested quiz version was not found."
          ? 404
          : result.error === "Quiz content failed validation." ||
              result.error === "Sample quiz content cannot be published."
            ? 400
            : 500;

    return NextResponse.json(
      { ok: false, error: result.error ?? "Unable to publish the quiz." },
      { status },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "publish",
    area: "quiz",
    entityType: "quiz_content",
    entityId: result.publishedQuizContentId,
    summary: `Published Story Quiz v${result.publishedVersion}.`,
  });

  return NextResponse.json({
    ok: true,
    publishedQuizContentId: result.publishedQuizContentId,
    publishedVersion: result.publishedVersion,
    draftQuizContentId: result.draftQuizContentId,
    draftVersion: result.draftVersion,
  });
}
