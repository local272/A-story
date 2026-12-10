import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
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

  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const eventDate =
    typeof body?.eventDate === "string" ? body.eventDate.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";
  const imagePath =
    typeof body?.imagePath === "string" && body.imagePath.trim()
      ? body.imagePath.trim()
      : null;
  const sortOrder =
    typeof body?.sortOrder === "number" ? Math.floor(body.sortOrder) : 0;
  const isPublished = Boolean(body?.isPublished);

  if (!title || !eventDate) {
    return NextResponse.json(
      { ok: false, error: "Title and date are required." },
      { status: 400 },
    );
  }

  const { data, error } = await admin
    .from("timeline_events")
    .insert({
      title,
      event_date: eventDate,
      description,
      image_path: imagePath,
      sort_order: sortOrder,
      is_published: isPublished,
    })
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: "Could not save timeline event." },
      { status: 500 },
    );
  }

  let imageUrl: string | null = null;
  if (data.image_path) {
    const { data: signed } = await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .createSignedUrl(String(data.image_path), 3600);
    imageUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      title: String(data.title),
      eventDate: String(data.event_date),
      description: String(data.description ?? ""),
      imagePath: data.image_path ? String(data.image_path) : null,
      imageUrl,
      sortOrder: Number(data.sort_order ?? 0),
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

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;

  const id = typeof body?.id === "string" ? body.id.trim() : "";
  if (!id) {
    return NextResponse.json({ ok: false, error: "Missing event id." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof body?.title === "string") updates.title = body.title.trim();
  if (typeof body?.eventDate === "string")
    updates.event_date = body.eventDate.trim();
  if (typeof body?.description === "string")
    updates.description = body.description.trim();
  if (body && "imagePath" in body)
    updates.image_path =
      typeof body.imagePath === "string" && body.imagePath.trim()
        ? body.imagePath.trim()
        : null;
  if (typeof body?.sortOrder === "number")
    updates.sort_order = Math.floor(body.sortOrder);
  if (typeof body?.isPublished === "boolean")
    updates.is_published = body.isPublished;

  const { data, error } = await admin
    .from("timeline_events")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error || !data) {
    return NextResponse.json(
      { ok: false, error: "Could not update timeline event." },
      { status: 500 },
    );
  }

  let imageUrl: string | null = null;
  if (data.image_path) {
    const { data: signed } = await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .createSignedUrl(String(data.image_path), 3600);
    imageUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json({
    ok: true,
    item: {
      id: String(data.id),
      title: String(data.title),
      eventDate: String(data.event_date),
      description: String(data.description ?? ""),
      imagePath: data.image_path ? String(data.image_path) : null,
      imageUrl,
      sortOrder: Number(data.sort_order ?? 0),
      isPublished: Boolean(data.is_published),
    },
  });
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
    id?: unknown;
  } | null;
  const id = typeof body?.id === "string" ? body.id.trim() : "";

  if (!id) {
    return NextResponse.json({ ok: false, error: "Missing event id." }, { status: 400 });
  }

  const { data: existing } = await admin
    .from("timeline_events")
    .select("image_path")
    .eq("id", id)
    .maybeSingle();

  const { error } = await admin.from("timeline_events").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { ok: false, error: "Could not delete timeline event." },
      { status: 500 },
    );
  }

  if (existing?.image_path) {
    await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .remove([String(existing.image_path)]);
  }

  return NextResponse.json({ ok: true });
}
