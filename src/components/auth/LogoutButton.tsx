"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { APP_ROUTES } from "@/lib/auth/constants";

interface LogoutButtonProps {
  scope: "guest" | "owner" | "all";
  label?: string;
  redirectTo?: string;
}

export function LogoutButton({
  scope,
  label = "Lock & Leave",
  redirectTo = APP_ROUTES.entrance,
}: LogoutButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope }),
      });
    } finally {
      router.push(redirectTo);
      router.refresh();
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-rose-400/35 bg-cream-50 px-5 py-2.5 text-sm font-medium text-rose-600 transition hover:border-rose-400/60 disabled:opacity-60"
    >
      <LogOut className="h-4 w-4" />
      {loading ? "Closing..." : label}
    </button>
  );
}
