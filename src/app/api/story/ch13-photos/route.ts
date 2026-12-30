import { NextResponse } from "next/server";
import { getGuestSession, getVerifiedOwnerUser } from "@/lib/auth/guards";
import { handleCh13PhotosGet } from "@/lib/story/ch13-photos-handler";
import {
  getOwnerStaticChapters,
  getPublishedStaticChapters,
  resolveBirthdayCakeSignedPhotos,
} from "@/lib/story/chapter-content";

export async function GET(request: Request) {
  const result = await handleCh13PhotosGet(request, {
    getSession: async () => {
      const owner = await getVerifiedOwnerUser();
      if (owner) return { role: "owner" };
      const guest = await getGuestSession();
      if (guest) return { role: "guest" };
      return null;
    },
    getPublishedBirthdayCake: async () => {
      const published = await getPublishedStaticChapters();
      const meta = published.meta["birthday-cake"];
      return {
        content: published.chapters["birthday-cake"] ?? null,
        state: meta.state,
        isSampleContent: meta.isSampleContent,
      };
    },
    getOwnerBirthdayCake: async (scope) => {
      const owner = await getOwnerStaticChapters();
      return scope === "draft"
        ? owner.drafts["birthday-cake"]
        : owner.published["birthday-cake"];
    },
    resolveSignedPhotos: async (content) => {
      const resolved = await resolveBirthdayCakeSignedPhotos(content);
      return { photos: resolved.photos, expiresAt: resolved.expiresAt };
    },
  });

  return NextResponse.json(result.body, {
    status: result.status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
