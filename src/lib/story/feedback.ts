import type { SupabaseClient } from "@supabase/supabase-js";

export interface GuestFeedbackInput {
  rating: number | null;
  favoriteChapter: string;
  lovedMost: string;
  suggestions: string;
  personalMessage: string;
}

export interface GuestFeedbackRecord extends GuestFeedbackInput {
  id: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

const GLOBAL_SETTINGS_ID = "global";
const FALLBACK_SETTINGS_FIELD = "guestFeedbackInbox";

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

export function validateFeedbackSubmission(body: unknown):
  | { ok: true; data: GuestFeedbackInput }
  | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid feedback payload." };
  }

  const record = body as Record<string, unknown>;
  let rating: number | null = null;
  if (record.rating !== null && record.rating !== undefined && record.rating !== "") {
    const num = Number(record.rating);
    if (!Number.isInteger(num) || num < 1 || num > 5) {
      return { ok: false, error: "Star rating must be between 1 and 5." };
    }
    rating = num;
  }

  const favoriteChapter = cleanText(record.favoriteChapter, 140);
  const lovedMost = cleanText(record.lovedMost, 1500);
  const suggestions = cleanText(record.suggestions, 1500);
  const personalMessage = cleanText(record.personalMessage, 2500);

  if (!personalMessage && !lovedMost && !suggestions) {
    return {
      ok: false,
      error: "Please share a thought or personal message before sending.",
    };
  }

  return {
    ok: true,
    data: {
      rating,
      favoriteChapter,
      lovedMost,
      suggestions,
      personalMessage: personalMessage || lovedMost || suggestions,
    },
  };
}

function isMissingFeedbackTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (error.message ?? "").includes("guest_feedback")
  );
}

async function readFallbackInbox(admin: SupabaseClient): Promise<GuestFeedbackRecord[]> {
  const { data } = await admin
    .from("site_design_settings")
    .select("settings")
    .eq("id", GLOBAL_SETTINGS_ID)
    .maybeSingle();

  const rawSettings =
    data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings)
      ? (data.settings as Record<string, unknown>)
      : null;
  const raw = rawSettings?.[FALLBACK_SETTINGS_FIELD];
  if (!Array.isArray(raw)) return [];
  return raw as GuestFeedbackRecord[];
}

async function writeFallbackInbox(
  admin: SupabaseClient,
  items: GuestFeedbackRecord[],
): Promise<boolean> {
  const { data } = await admin
    .from("site_design_settings")
    .select("settings")
    .eq("id", GLOBAL_SETTINGS_ID)
    .maybeSingle();

  const existingSettings =
    data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings)
      ? (data.settings as Record<string, unknown>)
      : {};

  const { error } = await admin
    .from("site_design_settings")
    .upsert(
      {
        id: GLOBAL_SETTINGS_ID,
        settings: {
          ...existingSettings,
          [FALLBACK_SETTINGS_FIELD]: items.slice(0, 200),
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );
  return !error;
}

export async function saveGuestFeedback(
  admin: SupabaseClient,
  input: GuestFeedbackInput,
): Promise<{ ok: true; record: GuestFeedbackRecord } | { ok: false; error: string }> {
  const { data, error } = await admin
    .from("guest_feedback")
    .insert({
      rating: input.rating,
      favorite_chapter: input.favoriteChapter || null,
      loved_most: input.lovedMost || null,
      suggestions: input.suggestions || null,
      personal_message: input.personalMessage,
      is_read: false,
    })
    .select("id, rating, favorite_chapter, loved_most, suggestions, personal_message, is_read, read_at, created_at")
    .single();

  if (!error && data) {
    return {
      ok: true,
      record: {
        id: String(data.id),
        rating: data.rating === null ? null : Number(data.rating),
        favoriteChapter: String(data.favorite_chapter ?? ""),
        lovedMost: String(data.loved_most ?? ""),
        suggestions: String(data.suggestions ?? ""),
        personalMessage: String(data.personal_message ?? ""),
        isRead: Boolean(data.is_read),
        readAt: data.read_at ? String(data.read_at) : null,
        createdAt: String(data.created_at),
      },
    };
  }

  if (isMissingFeedbackTableError(error)) {
    const existing = await readFallbackInbox(admin);
    const created: GuestFeedbackRecord = {
      id: crypto.randomUUID(),
      ...input,
      isRead: false,
      readAt: null,
      createdAt: new Date().toISOString(),
    };
    const saved = await writeFallbackInbox(admin, [created, ...existing]);
    if (saved) return { ok: true, record: created };
  }

  return { ok: false, error: "Could not save your note right now. Please try again." };
}

export async function listOwnerFeedback(
  admin: SupabaseClient,
): Promise<{ ok: true; items: GuestFeedbackRecord[] } | { ok: false; error: string }> {
  const { data, error } = await admin
    .from("guest_feedback")
    .select("id, rating, favorite_chapter, loved_most, suggestions, personal_message, is_read, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(200);

  if (!error && Array.isArray(data)) {
    return {
      ok: true,
      items: data.map((row) => ({
        id: String(row.id),
        rating: row.rating === null ? null : Number(row.rating),
        favoriteChapter: String(row.favorite_chapter ?? ""),
        lovedMost: String(row.loved_most ?? ""),
        suggestions: String(row.suggestions ?? ""),
        personalMessage: String(row.personal_message ?? ""),
        isRead: Boolean(row.is_read),
        readAt: row.read_at ? String(row.read_at) : null,
        createdAt: String(row.created_at),
      })),
    };
  }

  if (isMissingFeedbackTableError(error)) {
    const items = await readFallbackInbox(admin);
    return { ok: true, items };
  }

  return { ok: false, error: "Could not load feedback submissions." };
}

export async function setFeedbackReadState(
  admin: SupabaseClient,
  id: string,
  isRead: boolean,
): Promise<{ ok: true; item: GuestFeedbackRecord } | { ok: false; error: string }> {
  const readAt = isRead ? new Date().toISOString() : null;
  const { data, error } = await admin
    .from("guest_feedback")
    .update({ is_read: isRead, read_at: readAt })
    .eq("id", id)
    .select("id, rating, favorite_chapter, loved_most, suggestions, personal_message, is_read, read_at, created_at")
    .maybeSingle();

  if (!error && data) {
    return {
      ok: true,
      item: {
        id: String(data.id),
        rating: data.rating === null ? null : Number(data.rating),
        favoriteChapter: String(data.favorite_chapter ?? ""),
        lovedMost: String(data.loved_most ?? ""),
        suggestions: String(data.suggestions ?? ""),
        personalMessage: String(data.personal_message ?? ""),
        isRead: Boolean(data.is_read),
        readAt: data.read_at ? String(data.read_at) : null,
        createdAt: String(data.created_at),
      },
    };
  }

  if (isMissingFeedbackTableError(error)) {
    const items = await readFallbackInbox(admin);
    const idx = items.findIndex((item) => item.id === id);
    if (idx === -1) return { ok: false, error: "Submission not found." };
    const updated: GuestFeedbackRecord = { ...items[idx], isRead, readAt };
    const next = [...items];
    next[idx] = updated;
    const saved = await writeFallbackInbox(admin, next);
    if (saved) return { ok: true, item: updated };
  }

  return { ok: false, error: "Could not update feedback status." };
}
