import { Suspense } from "react";
import { AmbientParticles } from "@/components/design-system/AmbientParticles";
import { OwnerStudio } from "@/components/owner/OwnerStudio";
import { requireOwnerSession } from "@/lib/auth/guards";
import { getOwnerStoryContent } from "@/lib/story/data";

async function ProtectedOwnerContent() {
  const owner = await requireOwnerSession();
  const content = await getOwnerStoryContent();

  return (
    <OwnerStudio
      initialContent={content}
      ownerEmail={owner.email}
      ownerName={owner.name}
    />
  );
}

export default function OwnerPage() {
  return (
    <div className="relative min-h-dvh bg-cream-50 text-ink-900">
      <AmbientParticles />
      <Suspense fallback={null}>
        <ProtectedOwnerContent />
      </Suspense>
    </div>
  );
}
