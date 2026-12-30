import type { BirthdayCakeContent } from "@/lib/adventures/birthday-cake-data";
import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";
import type { ChapterContentLoadState } from "@/lib/story/chapter-content";
import { validateChapterForPublish } from "@/lib/owner/chapter-schemas";

export interface Ch13PhotosSession {
  role: "guest" | "owner";
}

export interface Ch13PublishedContent {
  content: BirthdayCakeContent | null | undefined;
  state: ChapterContentLoadState;
  isSampleContent: boolean;
}

export interface Ch13PhotosRouteDeps {
  getSession: () => Promise<Ch13PhotosSession | null>;
  getPublishedBirthdayCake: () => Promise<Ch13PublishedContent | null | undefined>;
  getOwnerBirthdayCake: (
    scope: "draft" | "published",
  ) => Promise<BirthdayCakeContent | null | undefined>;
  resolveSignedPhotos: (content: BirthdayCakeContent) => Promise<{
    photos: Chapter13MemoryPhoto[];
    expiresAt: string;
  }>;
}

const UNAVAILABLE_BODY = { ok: false, error: "Chapter 13 is not available." } as const;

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

  let content: BirthdayCakeContent | null | undefined;
  if (session.role === "owner") {
    content = await deps.getOwnerBirthdayCake(
      requestedScope === "draft" ? "draft" : "published",
    );
  } else {
    const published = await deps.getPublishedBirthdayCake();
    if (
      !published ||
      published.state !== "published" ||
      published.isSampleContent ||
      !published.content ||
      published.content.isSampleContent
    ) {
      return { status: 404, body: { ...UNAVAILABLE_BODY } };
    }

    const validation = validateChapterForPublish(
      "birthday-cake",
      published.content,
      published.isSampleContent,
    );
    if (!validation.ok || !validation.data) {
      return { status: 404, body: { ...UNAVAILABLE_BODY } };
    }
    content = published.content;
  }

  if (!content) {
    return { status: 404, body: { ...UNAVAILABLE_BODY } };
  }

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
