import { NextResponse } from "next/server";

import { requireOwnerApiUser } from "@/lib/auth/guards";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { restoreQuizVersion } from "@/lib/quiz/content";
import { validateQuizRestore } from "@/lib/quiz/validation";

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
  const validation = validateQuizRestore(body);

  if (!validation.ok || !validation.data) {
    return NextResponse.json(
      { ok: false, error: "Invalid restore request.", errors: validation.errors },
      { status: 400 },
    );
  }

  const result = await restoreQuizVersion({
    sourceId: validation.data.sourceId,
    expectedVersion: validation.data.expectedVersion,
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
      { ok: false, error: result.error ?? "Unable to restore the quiz version." },
      { status },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "restore",
    area: "quiz",
    entityType: "quiz_content",
    entityId: result.quizContentId,
    summary: `Restored archived quiz version into draft v${result.version}.`,
  });

  return NextResponse.json({
    ok: true,
    quizContentId: result.quizContentId,
    version: result.version,
  });
}
