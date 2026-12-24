import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { getServerEnv, isSupabaseConfigured } from "@/lib/env";
import { extractMediaPathsFromPayload } from "@/lib/media/path-usage";
import { isValidStoryMediaPath } from "@/lib/media/storage-path";
import { STORY_MEDIA_BUCKET } from "@/lib/story/data";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

type ProbeState = "ready" | "missing" | "permission-denied" | "error" | "not-verified";

function classifyProbeError(
  error: { code?: string; message?: string } | null,
): ProbeState {
  if (!error) return "ready";
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  if (
    code === "42501" ||
    msg.includes("permission denied") ||
    msg.includes("not authorized")
  ) {
    return "permission-denied";
  }
  if (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "PGRST202" ||
    code === "42883" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  ) {
    return "missing";
  }
  return "error";
}

interface HealthMetadataPayload {
  tables?: Record<string, boolean>;
  triggers?: Record<string, boolean>;
  functions?: Record<string, { exists: boolean; executable: boolean }>;
}

function fnState(
  meta: HealthMetadataPayload | null,
  name: string,
  metaProbeState: ProbeState,
): ProbeState {
  if (!meta) {
    return metaProbeState === "missing" ? "not-verified" : metaProbeState;
  }
  const entry = meta.functions?.[name];
  if (!entry || !entry.exists) return "missing";
  if (!entry.executable) return "permission-denied";
  return "ready";
}

/**
 * Strictly non-mutating system health diagnostics.
 * Uses table SELECT probes and `owner_studio_health_metadata()` (which reads
 * pg_proc / to_regclass / has_function_privilege). Never invokes mutation RPCs.
 */
export async function GET() {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  const env = getServerEnv();
  const config = {
    supabaseConfigured: isSupabaseConfigured(),
    serviceRoleConfigured: Boolean(env.supabaseServiceRoleKey),
    guestAuthConfigured: Boolean(env.guestAccessPasswordHash),
    sessionSecretConfigured: Boolean(env.sessionSigningSecret),
    ownerGuardConfigured: Boolean(env.ownerEmail || env.ownerUserId),
  };

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({
      ok: false,
      checkedAt: new Date().toISOString(),
      config,
      database: { connected: false, error: "Database admin client is not configured." },
      storage: { accessible: false, bucket: STORY_MEDIA_BUCKET, isPrivate: null, error: "Storage client is not configured." },
      migrations: {
        metadataRpcState: "error" as ProbeState,
        chapterContentReady: false,
        ownerActivityLogReady: false,
        swapReasonsRpcReady: false,
        mediaReservationReady: false,
        chapterContentState: "error" as ProbeState,
        ownerActivityLogState: "error" as ProbeState,
        swapReasonsRpcState: "error" as ProbeState,
        chapterSaveRpcState: "error" as ProbeState,
        chapterPublishRpcState: "error" as ProbeState,
        chapterRestoreRpcState: "error" as ProbeState,
        mediaReservationState: "error" as ProbeState,
      },
      counts: null,
      mediaSampleCheck: { checked: false, ok: false, detail: "Database unavailable." },
    });
  }

  const [
    timelineRes,
    memoriesRes,
    reasonsRes,
    quizRes,
    bucketRes,
    chapterContentProbe,
    activityLogProbe,
    metadataProbe,
  ] = await Promise.all([
    admin.from("timeline_events").select("id, is_published, image_path"),
    admin.from("memories").select("id, is_published, image_path"),
    admin.from("love_reasons").select("id, is_published"),
    admin.from("quiz_content").select("id, status").eq("chapter_slug", "story-quiz"),
    admin.storage.getBucket(STORY_MEDIA_BUCKET),
    admin.from("chapter_content").select("id").limit(1),
    admin.from("owner_activity_log").select("id").limit(1),
    admin.rpc("owner_studio_health_metadata"),
  ]);

  const dbErrors = [
    timelineRes.error?.message,
    memoriesRes.error?.message,
    reasonsRes.error?.message,
    quizRes.error?.message,
  ].filter(Boolean);

  const chapterTableState = classifyProbeError(chapterContentProbe.error);
  const ownerActivityLogState = classifyProbeError(activityLogProbe.error);
  const metadataRpcState = classifyProbeError(metadataProbe.error);
  const meta: HealthMetadataPayload | null =
    !metadataProbe.error && metadataProbe.data && typeof metadataProbe.data === "object"
      ? (metadataProbe.data as HealthMetadataPayload)
      : null;

  const swapReasonsRpcState = fnState(meta, "swap_love_reasons", metadataRpcState);
  const chapterSaveRpcState = fnState(meta, "save_chapter_draft", metadataRpcState);
  const chapterPublishRpcState = fnState(meta, "publish_chapter_content", metadataRpcState);
  const chapterRestoreRpcState = fnState(meta, "restore_chapter_version", metadataRpcState);
  const reserveMediaState = fnState(meta, "reserve_media_deletion", metadataRpcState);
  const finalizeMediaState = fnState(meta, "finalize_media_deletion", metadataRpcState);
  const releaseMediaState = fnState(meta, "release_media_deletion", metadataRpcState);
  const guardTriggerFnExists = Boolean(meta?.functions?.guard_media_reference_write?.exists);
  const triggersReady =
    Boolean(meta?.triggers?.timeline_events_guard_media_ref) &&
    Boolean(meta?.triggers?.memories_guard_media_ref) &&
    Boolean(meta?.triggers?.chapter_content_guard_media_ref);

  const chapterContentReady =
    chapterTableState === "ready" &&
    chapterSaveRpcState === "ready" &&
    chapterPublishRpcState === "ready" &&
    chapterRestoreRpcState === "ready";

  const mediaReservationReady =
    Boolean(meta?.tables?.media_deletion_reservations) &&
    reserveMediaState === "ready" &&
    finalizeMediaState === "ready" &&
    releaseMediaState === "ready" &&
    guardTriggerFnExists &&
    triggersReady;

  const permissionFailures = [
    chapterTableState === "permission-denied" ? "chapter_content" : null,
    ownerActivityLogState === "permission-denied" ? "owner_activity_log" : null,
    swapReasonsRpcState === "permission-denied" ? "swap_love_reasons" : null,
    chapterSaveRpcState === "permission-denied" ? "save_chapter_draft" : null,
    chapterPublishRpcState === "permission-denied" ? "publish_chapter_content" : null,
    chapterRestoreRpcState === "permission-denied" ? "restore_chapter_version" : null,
    reserveMediaState === "permission-denied" ? "reserve_media_deletion" : null,
  ].filter(Boolean);

  const timelineRows = timelineRes.data ?? [];
  const memoryRows = memoriesRes.data ?? [];
  const reasonRows = reasonsRes.data ?? [];
  const quizRows = quizRes.data ?? [];

  let mediaSampleCheck = {
    checked: false,
    ok: true,
    detail: "No referenced media paths found to probe.",
  };
  const samplePath =
    memoryRows.find((r) => typeof r.image_path === "string" && r.image_path)?.image_path ??
    timelineRows.find((r) => typeof r.image_path === "string" && r.image_path)?.image_path ??
    null;

  if (samplePath && !bucketRes.error) {
    const signProbe = await admin.storage
      .from(STORY_MEDIA_BUCKET)
      .createSignedUrl(String(samplePath), 60);
    mediaSampleCheck = {
      checked: true,
      ok: !signProbe.error && Boolean(signProbe.data?.signedUrl),
      detail: signProbe.error
        ? "Sample signed URL generation failed."
        : "Private signed URL generation succeeded.",
    };
  }

  // Full broken-reference scan across timeline_events, memories, and chapter_content
  const referencedPaths = new Set<string>();
  for (const row of timelineRows) {
    if (typeof row.image_path === "string" && row.image_path.trim()) {
      referencedPaths.add(row.image_path.trim());
    }
  }
  for (const row of memoryRows) {
    if (typeof row.image_path === "string" && row.image_path.trim()) {
      referencedPaths.add(row.image_path.trim());
    }
  }
  if (chapterTableState === "ready") {
    const { data: chapterRows } = await admin
      .from("chapter_content")
      .select("payload")
      .in("status", ["draft", "published"]);
    for (const row of chapterRows ?? []) {
      for (const p of extractMediaPathsFromPayload(row.payload)) {
        if (isValidStoryMediaPath(p)) {
          referencedPaths.add(p);
        }
      }
    }
  }

  const allPaths = Array.from(referencedPaths).sort();
  const brokenPaths: string[] = [];
  let brokenCheckCompleted = false;

  if (allPaths.length === 0) {
    brokenCheckCompleted = true;
  } else if (!bucketRes.error) {
    brokenCheckCompleted = true;
    for (let i = 0; i < allPaths.length; i += 50) {
      const batch = allPaths.slice(i, i + 50);
      const { data: signedBatch, error: batchErr } = await admin.storage
        .from(STORY_MEDIA_BUCKET)
        .createSignedUrls(batch, 60);
      if (batchErr || !signedBatch) {
        brokenCheckCompleted = false;
        break;
      }
      for (let j = 0; j < batch.length; j += 1) {
        const entry = signedBatch[j];
        if (!entry || entry.error || !entry.signedUrl) {
          brokenPaths.push(batch[j]);
        }
      }
    }
  }

  return NextResponse.json({
    ok:
      dbErrors.length === 0 &&
      permissionFailures.length === 0 &&
      !bucketRes.error &&
      Boolean(bucketRes.data ? !bucketRes.data.public : false) &&
      mediaSampleCheck.ok &&
      (!brokenCheckCompleted || brokenPaths.length === 0),
    checkedAt: new Date().toISOString(),
    config,
    database: {
      connected: dbErrors.length === 0,
      error:
        dbErrors[0] ??
        (permissionFailures.length > 0
          ? `Permission denied on: ${permissionFailures.join(", ")}`
          : null),
    },
    storage: {
      accessible: !bucketRes.error,
      bucket: STORY_MEDIA_BUCKET,
      isPrivate: bucketRes.data ? !bucketRes.data.public : null,
      error: bucketRes.error?.message ?? null,
    },
    migrations: {
      metadataRpcState,
      chapterContentReady,
      ownerActivityLogReady: ownerActivityLogState === "ready",
      swapReasonsRpcReady: swapReasonsRpcState === "ready",
      mediaReservationReady,
      chapterContentState: chapterContentReady
        ? "ready"
        : chapterTableState === "ready"
          ? metadataRpcState === "missing"
            ? "not-verified"
            : "missing"
          : chapterTableState,
      ownerActivityLogState,
      swapReasonsRpcState,
      chapterSaveRpcState,
      chapterPublishRpcState,
      chapterRestoreRpcState,
      mediaReservationState: mediaReservationReady
        ? "ready"
        : metadataRpcState === "missing"
          ? "not-verified"
          : "missing",
    },
    counts: {
      timelineTotal: timelineRows.length,
      timelinePublished: timelineRows.filter((r) => r.is_published).length,
      memoriesTotal: memoryRows.length,
      memoriesPublished: memoryRows.filter((r) => r.is_published).length,
      reasonsTotal: reasonRows.length,
      reasonsPublished: reasonRows.filter((r) => r.is_published).length,
      quizHasPublished: quizRows.some((r) => r.status === "published"),
      quizHasDraft: quizRows.some((r) => r.status === "draft"),
    },
    mediaSampleCheck,
    brokenReferences: {
      checked: brokenCheckCompleted,
      totalReferenced: allPaths.length,
      brokenCount: brokenPaths.length,
      brokenPaths: brokenPaths.slice(0, 20),
    },
  });
}
