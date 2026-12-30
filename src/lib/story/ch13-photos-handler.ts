import type { BirthdayCakeContent } from "@/lib/adventures/birthday-cake-data";
import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";

export interface Ch13PhotosSession {
  role: "guest" | "owner";
}

export interface Ch13PhotosRouteDeps {
  getSession: () => Promise<Ch13PhotosSession | null>;
  getPublishedBirthdayCake: () => Promise<BirthdayCakeContent>;
  getOwnerBirthdayCake: (scope: "draft" | "published") => Promise<BirthdayCakeContent>;
  resolveSignedPhotos: (content: BirthdayCakeContent) => Promise<{
    photos: Chapter13MemoryPhoto[];
    expiresAt: string;
  }>;
}

export async function handleCh13PhotosGet(
  request: Request,
  deps: Ch13PhotosRouteDeps,
): Promise<{
  status: number;
  body:
    | { ok: true; photos: Chapter13MemoryPhoto[]; expiresAt: string }
    | { ok: false; error: string };
}> {
  const session = await deps.getSession();
  if (!session) {
    return {
      status: 401,
      body: { ok: false, error: "Unauthorized." },
    };
  }

  // Never trust or read user-supplied storage paths from query params.
  const url = new URL(request.url);
  const requestedScope = url.searchParams.get("scope");

  const content =
    session.role === "owner"
      ? await deps.getOwnerBirthdayCake(
          requestedScope === "draft" ? "draft" : "published",
        )
      : await deps.getPublishedBirthdayCake();

  const { photos, expiresAt } = await deps.resolveSignedPhotos(content);
  return {
    status: 200,
    body: {
      ok: true,
      photos,
      expiresAt,
    },
  };
}
