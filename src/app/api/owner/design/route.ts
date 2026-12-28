import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { requireOwnerApiUser } from "@/lib/auth/guards";
import { requireOwnerMutationGuard } from "@/lib/owner/api-guard";
import { recordOwnerActivity, recordOwnerFailure } from "@/lib/owner/activity-log";
import {
  getPublishedDesignSettings,
  isMissingSettingsRelationError,
  validateGlobalDesignSettings,
} from "@/lib/owner/design-settings";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const owner = await requireOwnerApiUser();
  if (!owner) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const result = await getPublishedDesignSettings();
  return NextResponse.json({
    ok: true,
    settings: result.settings,
    migrationPending: result.migrationPending,
  });
}

export async function PUT(request: Request) {
  const guard = await requireOwnerMutationGuard(request, { scope: "design-settings" });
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
    settings?: unknown;
  } | null;

  const validated = validateGlobalDesignSettings(body?.settings ?? body);
  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.error },
      { status: 400 },
    );
  }

  // Preserve plannedChapters co-stored in site_design_settings.settings
  const { data: existingRow } = await admin
    .from("site_design_settings")
    .select("settings")
    .eq("id", "global")
    .maybeSingle();

  const existingSettingsObj =
    existingRow?.settings &&
    typeof existingRow.settings === "object" &&
    !Array.isArray(existingRow.settings)
      ? (existingRow.settings as Record<string, unknown>)
      : null;
  const mergedSettings = {
    ...validated.data,
    ...(existingSettingsObj && "plannedChapters" in existingSettingsObj
      ? { plannedChapters: existingSettingsObj.plannedChapters }
      : {}),
    ...(existingSettingsObj && "ownerWorkspace" in existingSettingsObj
      ? { ownerWorkspace: existingSettingsObj.ownerWorkspace }
      : {}),
  };

  const { error } = await admin
    .from("site_design_settings")
    .upsert(
      {
        id: "global",
        settings: mergedSettings,
        updated_by: owner.id,
      },
      { onConflict: "id" },
    );

  if (error) {
    if (isMissingSettingsRelationError(error, "site_design_settings")) {
      return NextResponse.json(
        {
          ok: false,
          migrationPending: true,
          error:
            "Global design settings migration (20261224100000_site_design_settings.sql) is not applied yet.",
        },
        { status: 503 },
      );
    }
    await recordOwnerFailure(admin, {
      ownerId: owner.id,
      ownerEmail: owner.email,
      action: "settings_update",
      area: "settings",
      entityType: "site_design_settings",
      entityId: "global",
      reason: "Failed to save global visual design settings.",
    });
    return NextResponse.json(
      { ok: false, error: "Could not save global design settings." },
      { status: 500 },
    );
  }

  await recordOwnerActivity(admin, {
    ownerId: owner.id,
    ownerEmail: owner.email,
    action: "settings_update",
    area: "settings",
    entityType: "site_design_settings",
    entityId: "global",
    summary: `Updated global design preset (${validated.data.palettePreset}).`,
  });

  revalidatePath("/");
  revalidatePath("/garden");
  revalidatePath("/owner");

  return NextResponse.json({ ok: true, settings: validated.data });
}
