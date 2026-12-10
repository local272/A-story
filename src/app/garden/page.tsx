import { Suspense } from "react";
import { GardenExperience } from "@/components/garden/GardenExperience";
import { requireGuestOrOwnerSession } from "@/lib/auth/guards";
import { getGardenManifest } from "@/lib/garden/data";
import { getPublishedStoryContent } from "@/lib/story/data";

async function ProtectedGardenContent() {
  const session = await requireGuestOrOwnerSession();
  const [manifest, storyContent] = await Promise.all([
    getGardenManifest(),
    getPublishedStoryContent(),
  ]);

  return (
    <GardenExperience
      manifest={manifest}
      storyContent={storyContent}
      role={session.role}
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
