"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { APP_ROUTES } from "@/lib/auth/constants";

export function OwnerLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/auth/owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        redirectTo?: string;
        error?: string;
      } | null;

      if (res.ok && data?.ok) {
        router.push(data.redirectTo ?? APP_ROUTES.ownerDashboard);
        router.refresh();
        return;
      }

      setErrorMessage(data?.error ?? "Unable to sign in.");
    } catch {
      setErrorMessage("Unable to connect right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlassCard variant="rose" className="relative z-10 w-full max-w-md p-8">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-rose-400/30 bg-cream-50/90 text-rose-500">
        <ShieldCheck className="h-5 w-5" />
      </div>

      <div className="text-center">
        <p className="text-xs uppercase tracking-[0.24em] text-rose-500/80">
          Owner Studio
        </p>
        <h1 className="mt-1.5 font-display text-3xl font-medium text-ink-900">
          Owner Sign In
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-ink-700/80">
          Separate authentication for managing private memories and media.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-left">
        <div>
          <label
            htmlFor="owner-email"
            className="mb-1.5 block text-xs font-medium text-ink-700"
          >
            Email
          </label>
          <input
            id="owner-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="owner@example.com"
            className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-500/50 focus:border-rose-400/60 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="owner-password"
            className="mb-1.5 block text-xs font-medium text-ink-700"
          >
            Password
          </label>
          <input
            id="owner-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-500/50 focus:border-rose-400/60 focus:outline-none"
          />
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-400/25 bg-white/80 px-3.5 py-2.5 text-xs text-rose-600"
          >
            {errorMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-3 text-sm font-semibold text-cream-50 shadow-[0_12px_30px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 disabled:opacity-60"
        >
          <Lock className="h-4 w-4" />
          {submitting ? "Signing in..." : "Sign In to Studio"}
        </button>
      </form>

      <div className="mt-6 text-center">
        <Link
          href={APP_ROUTES.entrance}
          className="inline-flex items-center gap-1.5 text-xs text-ink-500 transition hover:text-rose-500"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Entrance
        </Link>
      </div>
    </GlassCard>
  );
}
