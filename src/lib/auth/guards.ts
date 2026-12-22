import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { APP_ROUTES, AUTH_COOKIES } from "@/lib/auth/constants";
import { verifySignedGuestToken } from "@/lib/auth/session";
import type { AuthSession } from "@/lib/auth/types";
import { getServerEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface VerifiedOwner {
  id: string;
  email: string | null;
  name: string | null;
}

/**
 * Mandatory fail-closed owner authorization check.
 * At least one of OWNER_EMAIL or OWNER_USER_ID must be configured;
 * any configured identifier must match the authenticated Supabase user.
 */
export function isAuthorizedOwnerUser(user: {
  id: string;
  email?: string | null;
}): boolean {
  const { ownerEmail, ownerUserId } = getServerEnv();
  const expectedEmail = ownerEmail.trim().toLowerCase();
  const expectedUserId = ownerUserId.trim();

  if (!expectedEmail && !expectedUserId) {
    return false;
  }

  if (expectedUserId && user.id !== expectedUserId) {
    return false;
  }

  if (expectedEmail) {
    const actualEmail = (user.email ?? "").trim().toLowerCase();
    if (!actualEmail || actualEmail !== expectedEmail) {
      return false;
    }
  }

  return true;
}

export async function getVerifiedOwnerUser(): Promise<VerifiedOwner | null> {
  await connection();
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return null;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !isAuthorizedOwnerUser(user)) {
    return null;
  }

  const metadata =
    user.user_metadata && typeof user.user_metadata === "object"
      ? (user.user_metadata as Record<string, unknown>)
      : {};
  const metadataName =
    typeof metadata.full_name === "string"
      ? metadata.full_name.trim()
      : typeof metadata.name === "string"
        ? metadata.name.trim()
        : "";

  return {
    id: user.id,
    email: user.email ?? null,
    name: metadataName || null,
  };
}

export async function getGuestSession(): Promise<AuthSession | null> {
  await connection();
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIES.guestSession)?.value;
  if (!token) {
    return null;
  }
  return verifySignedGuestToken(token);
}

export async function requireGuestOrOwnerSession(): Promise<{
  role: "guest" | "owner";
}> {
  // Mark the page as request-time before the Supabase auth read. The owner
  // check reads the session clock (Date.now()), which must never run during
  // prerendering.
  await connection();

  // The owner check must come first. A browser can hold a guest passcode
  // cookie and an owner session at the same time, and the owner must get the
  // full preview garden in that case.
  const owner = await getVerifiedOwnerUser();
  if (owner) {
    return { role: "owner" };
  }

  const guestSession = await getGuestSession();
  if (guestSession) {
    return { role: "guest" };
  }

  redirect(APP_ROUTES.entrance);
}

export async function requireOwnerSession(): Promise<VerifiedOwner> {
  // Owner auth reads the session clock (Supabase auth uses Date.now()).
  // Mark the page as request-time so prerendering never runs that read.
  await connection();
  const owner = await getVerifiedOwnerUser();
  if (!owner) {
    redirect(APP_ROUTES.ownerLogin);
  }
  return owner;
}

/**
 * API-safe owner guard that returns null instead of redirecting.
 */
export async function requireOwnerApiUser(): Promise<VerifiedOwner | null> {
  return getVerifiedOwnerUser();
}
