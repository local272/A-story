import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { listOwnerFeedback, setFeedbackReadState } from "@/lib/story/feedback";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
  }

  const result = await listOwnerFeedback(admin);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 500 });
  }

  return NextResponse.json({ ok: true, items: result.items });
}

export async function PATCH(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "owner-feedback" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const body = (await request.json().catch(() => null)) as {
    id?: unknown;
    isRead?: unknown;
  } | null;

  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id || typeof body?.isRead !== "boolean") {
    return NextResponse.json(
      { ok: false, error: "Feedback id and isRead boolean are required." },
      { status: 400 },
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ ok: false, error: "Database is not configured." }, { status: 503 });
  }

  const result = await setFeedbackReadState(admin, id, body.isRead);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error }, { status: 404 });
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "update",
    area: "chapter",
    entityType: "guest_feedback",
    entityId: id,
    summary: `Marked feedback note as ${body.isRead ? "read" : "unread"}.`,
  });

  return NextResponse.json({ ok: true, item: result.item });
}
