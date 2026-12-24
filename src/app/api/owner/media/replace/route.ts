import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { isMediaReservedForDeletion } from "@/lib/media/path-usage";
import {
  STORY_MEDIA_PATH_ERROR,
  isValidStoryMediaPath,
} from "@/lib/media/storage-path";
import { recordOwnerActivity, recordOwnerFailure } from "@/lib/owner/activity-log";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

interface ReplaceMediaRpcRow {
  updated_timeline: number;
  updated_memories: number;
  updated_chapters: number;
  updated_chapter_settings: number;
  updated_site_design: number;
}

export async function POST(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "media-replace" });
  if (!guard.ok) return guard.response;
  const { owner } = guard;

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Supabase storage is not configured." },
      { status: 503 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    oldPath?: unknown;
    newPath?: unknown;
  } | null;

  const oldPath = typeof body?.oldPath === "string" ? body.oldPath.trim() : "";
  const newPath = typeof body?.newPath === "string" ? body.newPath.trim() : "";

  if (!isValidStoryMediaPath(oldPath) || !isValidStoryMediaPath(newPath)) {
    return NextResponse.json(
      { ok: false, error: STORY_MEDIA_PATH_ERROR },
      { status: 400 },
    );
  }

  if (oldPath === newPath) {
    return NextResponse.json(
      { ok: false, error: "Replacement path must be different from the original path." },
      { status: 400 },
    );
  }

  const [oldReservation, newReservation] = await Promise.all([
    isMediaReservedForDeletion(admin, oldPath),
    isMediaReservedForDeletion(admin, newPath),
  ]);

  if (oldReservation.reserved) {
    return NextResponse.json(
      { ok: false, error: "Original image is reserved for deletion." },
      { status: oldReservation.checkFailed ? 503 : 409 },
    );
  }

  if (newReservation.reserved) {
    return NextResponse.json(
      { ok: false, error: "Replacement image is reserved for deletion." },
      { status: newReservation.checkFailed ? 503 : 409 },
    );
  }

  // Verify the replacement object actually exists in private storage before
  // starting the transactional database reference swap.
  const { data: signedNew, error: signErr } = await admin.storage
    .from(STORY_MEDIA_BUCKET)
    .createSignedUrl(newPath, 60);
  if (signErr || !signedNew?.signedUrl) {
    return NextResponse.json(
      { ok: false, error: "Replacement image was not found in private storage." },
      { status: 404 },
    );
  }

  const { data: rpcData, error: rpcError } = await admin
    .rpc("replace_media_path", {
      p_old_path: oldPath,
      p_new_path: newPath,
    })
    .single<ReplaceMediaRpcRow>();

  if (rpcError || !rpcData) {
    const code = rpcError?.code ?? "";
    const msg = (rpcError?.message ?? "").toLowerCase();
    const missingRpc =
      code === "42883" ||
      code === "PGRST202" ||
      (msg.includes("replace_media_path") &&
        (msg.includes("does not exist") || msg.includes("schema cache")));
    const reservationConflict =
      code === "P0001" || msg.includes("reserved for deletion");

    await recordOwnerFailure(admin, {
      ownerId: owner.id,
      ownerEmail: owner.email,
      action: "update",
      area: "media",
      entityType: "storage_object",
      entityId: oldPath,
      reason: `Transactional media replace failed for "${oldPath}".`,
    });

    if (missingRpc) {
      return NextResponse.json(
        {
          ok: false,
          migrationPending: true,
          error:
            "Atomic media replacement migration has not been applied yet.",
        },
        { status: 503 },
      );
    }

    if (reservationConflict) {
      return NextResponse.json(
        { ok: false, error: "Media path is currently reserved for deletion." },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { ok: false, error: "Could not replace media references transactionally." },
      { status: 500 },
    );
  }

  const updatedTimeline = rpcData.updated_timeline ?? 0;
  const updatedMemories = rpcData.updated_memories ?? 0;
  const updatedChapters = rpcData.updated_chapters ?? 0;
  const updatedChapterSettings = rpcData.updated_chapter_settings ?? 0;
  const updatedSiteDesign = rpcData.updated_site_design ?? 0;

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "update",
    area: "media",
    entityType: "storage_object",
    entityId: oldPath,
    summary: `Replaced "${oldPath}" with "${newPath}" (${updatedTimeline} timeline, ${updatedMemories} memories, ${updatedChapters} chapters, ${updatedChapterSettings} chapter settings, ${updatedSiteDesign} site design).`,
  });

  revalidatePath("/garden");
  revalidatePath("/owner");

  return NextResponse.json({
    ok: true,
    updatedTimeline,
    updatedMemories,
    updatedChapters,
    updatedChapterSettings,
    updatedSiteDesign,
  });
}
