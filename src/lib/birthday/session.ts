import type { NextRequest } from "next/server";
import { AUTH_COOKIES } from "@/lib/auth/constants";
import { verifySignedGuestToken } from "@/lib/auth/session";
import type { AuthSession } from "@/lib/auth/types";

export interface GuestCredential {
  rawToken: string;
  session: AuthSession;
}

/**
 * Read the raw guest session cookie and verify it. The raw token is only used
 * server-side to hash the guest session binding.
 */
export function getGuestCredential(request: NextRequest): GuestCredential | null {
  const rawToken = request.cookies.get(AUTH_COOKIES.guestSession)?.value;
  if (!rawToken) return null;

  const session = verifySignedGuestToken(rawToken);
  if (!session) return null;

  return { rawToken, session };
}
