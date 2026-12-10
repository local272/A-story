import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AmbientParticles } from "@/components/design-system/AmbientParticles";
import { OwnerLoginForm } from "@/components/owner/OwnerLoginForm";
import { APP_ROUTES } from "@/lib/auth/constants";
import { getVerifiedOwnerUser } from "@/lib/auth/guards";

async function OwnerLoginContent() {
  const owner = await getVerifiedOwnerUser();
  if (owner) {
    redirect(APP_ROUTES.ownerDashboard);
  }

  return <OwnerLoginForm />;
}

export default function OwnerLoginPage() {
  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-cream-50 px-5 py-16 text-ink-900">
      <AmbientParticles />
      <Suspense fallback={null}>
        <OwnerLoginContent />
      </Suspense>
    </div>
  );
}
