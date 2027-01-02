import { cookies } from "next/headers";
import { Suspense } from "react";
import { GardenExperience } from "@/components/garden/GardenExperience";
import { requireGuestOrOwnerSession } from "@/lib/auth/guards";
import { getGardenManifest } from "@/lib/garden/data";
import {
  getOwnerStoryContent,
  getPublishedStoryContent,
} from "@/lib/story/data";
import { AUTH_COOKIES } from "@/lib/auth/constants";
import { verifySignedGuestToken } from "@/lib/auth/session";
import {
  getGuestBirthdayPathCapabilityStatus,
  hashGuestBirthdayPathCapability,
  hashGuestBirthdayPathSession,
} from "@/lib/entrance/guest-birthday-path-capability";
import {
  getChapterSettingsMap,
  getPublishedDesignSettings,
  type ChapterDesignMetadata,
} from "@/lib/owner/design-settings";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

async function getChapter13CapabilityAvailable(): Promise<boolean> {
  const cookieStore = await cookies();
  const guestToken = cookieStore.get(AUTH_COOKIES.guestSession)?.value;
  const capabilityToken =
    cookieStore.get(AUTH_COOKIES.guestBirthdayPathCapability)?.value;

  if (!guestToken || !capabilityToken) {
    return false;
  }

  const guestSession = verifySignedGuestToken(guestToken);
  if (!guestSession) {
    return false;
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return false;
  }

  const result = await getGuestBirthdayPathCapabilityStatus(admin, {
    capabilityHash: hashGuestBirthdayPathCapability(capabilityToken),
    guestSessionHash: hashGuestBirthdayPathSession(guestToken),
    now: new Date(),
  });

  return result.ok;
}

async function ProtectedGardenContent() {
  const session = await requireGuestOrOwnerSession();
  const [manifest, storyContent, designResult, chapterSettingsResult] =
    await Promise.all([
      getGardenManifest(),
      session.role === "owner"
        ? getOwnerStoryContent()
        : getPublishedStoryContent(),
      getPublishedDesignSettings(),
      getChapterSettingsMap(),
    ]);

  const chapterDesignMap: Record<string, ChapterDesignMetadata> = {};
  for (const [slug, record] of chapterSettingsResult.map.entries()) {
    chapterDesignMap[slug] = record.design;
  }

  const chapter13CapabilityAvailable =
    session.role === "guest" ? await getChapter13CapabilityAvailable() : false;

  const effectiveManifest = {
    ...manifest,
    chapters: manifest.chapters.map((chapter) => {
      if (chapter.slug === "birthday-cake" || chapter.contentStatus === "ready") {
        return chapter;
      }
      const isPublishedNow =
        chapter.slug === "story-quiz"
          ? Boolean(storyContent.quiz)
          : chapter.slug === "future-chapter" ||
              chapter.slug === "will-you-marry-me"
            ? Boolean(storyContent.plannedChapters?.[chapter.slug])
            : storyContent.staticChapterMeta?.[
                chapter.slug as keyof typeof storyContent.staticChapterMeta
              ]?.state === "published";
      return isPublishedNow
        ? { ...chapter, contentStatus: "ready" as const }
        : chapter;
    }),
  };

  return (
    <GardenExperience
      manifest={effectiveManifest}
      storyContent={storyContent}
      role={session.role}
      chapter13CapabilityAvailable={chapter13CapabilityAvailable}
      globalDesign={designResult.settings}
      chapterDesignMap={chapterDesignMap}
    />
  );
}

export default function GardenPage() {
  return (
    <Suspense fallback={null}>
      <ProtectedGardenContent />
    </Suspense>
  );
}
