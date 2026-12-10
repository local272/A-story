import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function PUT(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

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
    typeof body?.reasonNumber === "number" ? Math.floor(body.reasonNumber) : 0;
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  const isPublished = Boolean(body?.isPublished);

  if (reasonNumber < 1 || reasonNumber > 10 || !title || !message) {
    return NextResponse.json(
      {
        ok: false,
        error: "Reason number (1–10), title, and message are required.",
      },
      { status: 400 },
    );
  }

  const { data, error } = await admin
    .from("love_reasons")
    .upsert(
      {
        reason_number: reasonNumber,
        title,
        message,
        is_published: isPublished,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "reason_number" },
    )
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: "Could not save reason." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      reasonNumber: Number(data.reason_number),
      title: String(data.title),
      message: String(data.message),
      isPublished: Boolean(data.is_published),
    },
  });
}

export async function PATCH(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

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
    typeof body?.fromNumber === "number" ? Math.floor(body.fromNumber) : 0;
  const toNum =
    typeof body?.toNumber === "number" ? Math.floor(body.toNumber) : 0;

  if (fromNum < 1 || fromNum > 10 || toNum < 1 || toNum > 10 || fromNum === toNum) {
    return NextResponse.json({ ok: false, error: "Invalid swap." }, { status: 400 });
  }

  const { data: rows } = await admin
    .from("love_reasons")
    .select("id, reason_number, title, message, is_published")
    .in("reason_number", [fromNum, toNum]);

  const a = rows?.find((r) => Number(r.reason_number) === fromNum);
  const b = rows?.find((r) => Number(r.reason_number) === toNum);

  if (!a) {
    return NextResponse.json({ ok: false, error: "Reason not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  if (b) {
    await admin
      .from("love_reasons")
      .update({
        title: b.title,
        message: b.message,
        is_published: b.is_published,
        updated_at: nowIso,
      })
      .eq("id", a.id);

    await admin
      .from("love_reasons")
      .update({
        title: a.title,
        message: a.message,
        is_published: a.is_published,
        updated_at: nowIso,
      })
      .eq("id", b.id);
  } else {
    await admin
      .from("love_reasons")
      .update({ reason_number: toNum, updated_at: nowIso })
      .eq("id", a.id);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Database is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    reasonNumber?: unknown;
  } | null;

  const reasonNumber =
    typeof body?.reasonNumber === "number" ? Math.floor(body.reasonNumber) : 0;

  if (reasonNumber < 1 || reasonNumber > 10) {
    return NextResponse.json(
      { ok: false, error: "Invalid reason number." },
      { status: 400 },
    );
  }

  const { error } = await admin
    .from("love_reasons")
    .delete()
    .eq("reason_number", reasonNumber);

  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not delete reason." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}
