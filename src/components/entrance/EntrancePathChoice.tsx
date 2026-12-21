"use client";

import { useCallback, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Gift, Heart } from "lucide-react";

interface EntrancePathChoiceProps {
  onExplore: () => void;
  onBirthday: () => void | Promise<void>;
}

export function EntrancePathChoice({
  onExplore,
  onBirthday,
}: EntrancePathChoiceProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const [isPreparing, setIsPreparing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleBirthday = useCallback(async () => {
    if (isPreparing) return;
    setIsPreparing(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/entrance/birthday-path", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = (await response.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!response.ok || !data?.ok) {
        throw new Error(data?.error ?? "Could not prepare the surprise.");
      }

      await onBirthday();
    } catch {
      setErrorMessage(
        "Could not prepare your birthday surprise. Please try again.",
      );
    } finally {
      setIsPreparing(false);
    }
  }, [isPreparing, onBirthday]);

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[linear-gradient(155deg,#fffaf6_0%,#fde8e4_52%,#fad6db_100%)] px-5 py-10 text-ink-900">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReduced ? 0.12 : 0.55, ease: "easeOut" }}
        className="relative z-10 w-full max-w-4xl"
      >
        <div className="mb-8 text-center sm:mb-10">
          <p className="text-xs font-medium tracking-[0.22em] uppercase text-rose-500/80">
            A Story Called Us
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-rose-500 sm:text-5xl">
            Choose your path
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-700 sm:text-base">
            Take the long way through our story, or step straight into the
            birthday surprise.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 sm:gap-6">
          <motion.button
            type="button"
            onClick={onExplore}
            disabled={isPreparing}
            whileHover={prefersReduced || isPreparing ? undefined : { y: -4 }}
            whileTap={isPreparing ? undefined : { scale: 0.985 }}
            className="group flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[2rem] border border-rose-400/25 bg-white/85 px-6 py-8 text-center shadow-[0_24px_60px_-28px_rgba(159,59,92,0.35)] transition hover:border-rose-400/45 hover:bg-white disabled:opacity-60"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-500 transition group-hover:bg-rose-200">
              <Heart className="h-7 w-7" fill="currentColor" strokeWidth={0} />
            </span>
            <span className="mt-5 font-display text-2xl font-semibold text-rose-500">
              Explore Our Story
            </span>
            <span className="mt-2 text-sm leading-relaxed text-ink-700">
              Walk through every chapter in order.
            </span>
          </motion.button>

          <motion.button
            type="button"
            onClick={handleBirthday}
            disabled={isPreparing}
            whileHover={prefersReduced || isPreparing ? undefined : { y: -4 }}
            whileTap={isPreparing ? undefined : { scale: 0.985 }}
            className="group flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[2rem] border border-rose-400/25 bg-white/85 px-6 py-8 text-center shadow-[0_24px_60px_-28px_rgba(159,59,92,0.35)] transition hover:border-rose-400/45 hover:bg-white disabled:opacity-60"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-500 transition group-hover:bg-rose-200">
              <Gift className="h-7 w-7" strokeWidth={1.75} />
            </span>
            <span className="mt-5 font-display text-2xl font-semibold text-rose-500">
              Go to My Birthday Surprise
            </span>
            <span className="mt-2 text-sm leading-relaxed text-ink-700">
              Step straight into the birthday chapter.
            </span>
            {isPreparing ? (
              <span className="mt-4 text-xs text-ink-500" aria-live="polite">
                Preparing your surprise...
              </span>
            ) : null}
          </motion.button>
        </div>

        {errorMessage ? (
          <motion.p
            role="alert"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto mt-6 max-w-xl rounded-2xl border border-rose-400/25 bg-white/85 px-4 py-2.5 text-center text-xs leading-relaxed text-rose-600"
          >
            {errorMessage}
          </motion.p>
        ) : null}
      </motion.div>
    </div>
  );
}