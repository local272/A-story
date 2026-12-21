import { NextResponse } from "next/server";
import { AUTH_COOKIES } from "@/lib/auth/constants";
import { getGuestCookieOptions } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  let scope = "guest";
  try {
    const body = (await request.json()) as { scope?: unknown };
    if (body && typeof body.scope === "string") {
      scope = body.scope;
    }
  } catch {
    // Default to guest scope when body is empty
  }

  const response = NextResponse.json({ ok: true });

  if (scope === "guest" || scope === "all") {
    response.cookies.set(AUTH_COOKIES.guestSession, "", {
      ...getGuestCookieOptions(0),
      maxAge: 0,
    });
    response.cookies.set(AUTH_COOKIES.guestBirthdayPathCapability, "", {
      ...getGuestCookieOptions(0),
      maxAge: 0,
    });
  }

  if (scope === "owner" || scope === "all") {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  }

  return response;
}
