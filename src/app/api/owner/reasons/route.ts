import { NextResponse } from "next/server";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { recordOwnerActivity } from "@/lib/owner/activity-log";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const MAX_TITLE_LENGTH = 200;
const MAX_MESSAGE_LENGTH = 2000;

function isValidIsoTimestamp(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) return false;
  return Number.isFinite(Date.parse(value));
}

export async function PUT(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "reasons-upsert" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  const reasonNumber =
    typeof body?.reasonNumber === "number" && Number.isFinite(body.reasonNumber)
      ? Math.floor(body.reasonNumber)
      : 0;
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const isPublished = Boolean(body?.isPublished);
  const rawExpected =
    typeof body?.expectedUpdatedAt === "string" ? body.expectedUpdatedAt.trim() : "";

  if (rawExpected && !isValidIsoTimestamp(rawExpected)) {
    return NextResponse.json(
      { ok: false, error: "Malformed expectedUpdatedAt timestamp." },
      { status: 400 },
    );
  }

  const expectedUpdatedAt = rawExpected || null;

  if (reasonNumber < 1 || reasonNumber > 10 || !title || !message) {
    return NextResponse.json(
      {
        ok: false,
        error: "Reason number (1–10), title, and message are required.",
      },
      { status: 400 },
    );
  }

  if (title.length > MAX_TITLE_LENGTH || message.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      {
        ok: false,
        error: "Reason title must be 200 characters or fewer and message 2,000 characters or fewer.",
      },
      { status: 400 },
    );
  }

  const { data: existingSlot, error: existingSlotError } = await admin
    .from("love_reasons")
    .select("id, updated_at")
    .eq("reason_number", reasonNumber)
    .maybeSingle();

  if (existingSlotError) {
    return NextResponse.json(
      { ok: false, error: "Could not verify reason slot before saving." },
      { status: 500 },
    );
  }

  if (existingSlot && !expectedUpdatedAt) {
    return NextResponse.json(
      {
        ok: false,
        code: "VERSION_CONFLICT",
        error: `Reason #${reasonNumber} already exists. expectedUpdatedAt is required to prevent overwriting newer edits.`,
      },
      { status: 400 },
    );
  }

  const nowIso = new Date().toISOString();

  if (existingSlot && expectedUpdatedAt) {
    const { data: updated, error: updateError } = await admin
      .from("love_reasons")
      .update({
        title,
        message,
        is_published: isPublished,
        updated_at: nowIso,
      })
      .eq("reason_number", reasonNumber)
      .eq("updated_at", expectedUpdatedAt)
      .select()
      .maybeSingle();

    if (updateError) {
      return NextResponse.json(
        { ok: false, error: "Could not save reason." },
        { status: 500 },
      );
    }

    if (!updated) {
      return NextResponse.json(
        {
          ok: false,
          code: "VERSION_CONFLICT",
          error: `Reason #${reasonNumber} was updated in another tab. Reload to get the latest version.`,
        },
        { status: 409 },
      );
    }

    await recordOwnerActivity(admin, {
      ownerId: owner.id,
      ownerEmail: owner.email,
      action: "update",
      area: "reasons",
      entityType: "love_reason",
      entityId: String(updated.reason_number),
      summary: `Updated reason #${updated.reason_number}: "${String(updated.title)}".`,
    });

    return NextResponse.json({
      ok: true,
      item: {
        id: String(updated.id),
        reasonNumber: Number(updated.reason_number),
        title: String(updated.title),
        message: String(updated.message),
        isPublished: Boolean(updated.is_published),
        updatedAt: updated.updated_at ? String(updated.updated_at) : null,
      },
    });
  }

  // Insert for a new slot (conflict returns 409 instead of silently overwriting).
  const { data, error } = await admin
    .from("love_reasons")
    .insert({
      reason_number: reasonNumber,
      title,
      message,
      is_published: isPublished,
      updated_at: nowIso,
    })
    .select()
    .single();

  if (error || !data) {
    if (error?.code === "23505") {
      return NextResponse.json(
        {
          ok: false,
          code: "VERSION_CONFLICT",
          error: `Reason #${reasonNumber} was created in another tab. Reload and try again.`,
        },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Could not save reason." },
      { status: 500 },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "create",
    area: "reasons",
    entityType: "love_reason",
    entityId: String(data.reason_number),
    summary: `Created reason #${data.reason_number}: "${String(data.title)}"${isPublished ? " (published)" : " (draft)"}.`,
  });

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      reasonNumber: Number(data.reason_number),
      title: String(data.title),
      message: String(data.message),
      isPublished: Boolean(data.is_published),
      updatedAt: data.updated_at ? String(data.updated_at) : null,
    },
  });
}

export async function PATCH(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "reasons-reorder" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    fromNumber?: unknown;
    toNumber?: unknown;
  } | null;

  const fromNum =
    typeof body?.fromNumber === "number" && Number.isFinite(body.fromNumber)
      ? Math.floor(body.fromNumber)
      : 0;
  const toNum =
    typeof body?.toNumber === "number" && Number.isFinite(body.toNumber)
      ? Math.floor(body.toNumber)
      : 0;

  if (fromNum < 1 || fromNum > 10 || toNum < 1 || toNum > 10 || fromNum === toNum) {
    return NextResponse.json({ ok: false, error: "Invalid swap." }, { status: 400 });
  }

  // Strictly atomic: never fall back to a non-atomic two-step swap.
  const rpcRes = await admin.rpc("swap_love_reasons", {
    p_from_number: fromNum,
    p_to_number: toNum,
  });

  if (rpcRes.error) {
    const rpcMsg = (rpcRes.error.message ?? "").toLowerCase();
    const rpcMissing =
      rpcRes.error.code === "PGRST202" ||
      rpcRes.error.code === "42883" ||
      (rpcMsg.includes("swap_love_reasons") && rpcMsg.includes("does not exist"));

    if (rpcMissing) {
      return NextResponse.json(
        {
          ok: false,
          migrationPending: true,
          error:
            "Atomic reorder requires applying migration 20261222100300_swap_love_reasons_rpc.sql. No changes were made.",
        },
        { status: 503 },
      );
    }

    const status = rpcRes.error.code === "P0002" ? 404 : 500;
    return NextResponse.json(
      { ok: false, error: rpcRes.error.message || "Could not reorder reasons." },
      { status },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "reorder",
    area: "reasons",
    entityType: "love_reason",
    entityId: `${fromNum}<->${toNum}`,
    summary: `Reordered reasons #${fromNum} and #${toNum}.`,
  });

  return NextResponse.json({ ok: true, atomic: true });
}

export async function DELETE(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "reasons-delete" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    reasonNumber?: unknown;
    expectedUpdatedAt?: unknown;
  } | null;

  const reasonNumber =
    typeof body?.reasonNumber === "number" && Number.isFinite(body.reasonNumber)
      ? Math.floor(body.reasonNumber)
      : 0;

  if (reasonNumber < 1 || reasonNumber > 10) {
    return NextResponse.json(
      { ok: false, error: "Invalid reason number." },
      { status: 400 },
    );
  }

  const rawExpected =
    typeof body?.expectedUpdatedAt === "string" ? body.expectedUpdatedAt.trim() : "";
  if (!rawExpected || !isValidIsoTimestamp(rawExpected)) {
    return NextResponse.json(
      {
        ok: false,
        error: "A valid expectedUpdatedAt timestamp is required to delete a reason.",
      },
      { status: 400 },
    );
  }

  const { data: deleted, error } = await admin
    .from("love_reasons")
    .delete()
    .eq("reason_number", reasonNumber)
    .eq("updated_at", rawExpected)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not delete reason." },
      { status: 500 },
    );
  }

  if (!deleted) {
    const { data: stillExists } = await admin
      .from("love_reasons")
      .select("id")
      .eq("reason_number", reasonNumber)
      .maybeSingle();

    if (stillExists) {
      return NextResponse.json(
        {
          ok: false,
          code: "VERSION_CONFLICT",
          error: `Reason #${reasonNumber} was updated in another tab. Reload before deleting.`,
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { ok: false, error: "Reason not found." },
      { status: 404 },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "delete",
    area: "reasons",
    entityType: "love_reason",
    entityId: String(reasonNumber),
    summary: `Cleared reason slot #${reasonNumber}.`,
  });

  return NextResponse.json({ ok: true });
}
