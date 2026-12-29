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
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-[radial-gradient(1100px_680px_at_50%_15%,#fffaf6_0%,#fde8e4_52%,#fad6db_100%)] px-5 py-10 text-ink-900">
      <div
        aria-hidden="true"
        className="horizon-breathe bloom-aura pointer-events-none absolute left-1/2 top-[12%] h-[460px] w-[460px] -translate-x-1/2 rounded-full blur-2xl"
      />
      <div
        aria-hidden="true"
        className="cinematic-vignette pointer-events-none absolute inset-0"
      />
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: prefersReduced ? 0.12 : 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-4xl"
      >
        <div className="mb-9 text-center sm:mb-12">
          <p className="text-xs font-semibold tracking-[0.26em] uppercase text-rose-500/85">
            A Story Called Us
          </p>
          <h1 className="mt-3 font-display text-4xl font-medium leading-tight tracking-tight text-ink-900 sm:text-5xl">
            Choose your path
          </h1>
          <div className="rose-hairline mx-auto mt-4 w-28" />
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-ink-700 sm:text-base">
            Take the long way through our story, or step straight into the
            birthday surprise.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 sm:gap-7">
          <motion.button
            type="button"
            onClick={onExplore}
            disabled={isPreparing}
            whileHover={prefersReduced || isPreparing ? undefined : { y: -5 }}
            whileTap={isPreparing ? undefined : { scale: 0.985 }}
            className="vellum-sheet group relative flex min-h-[248px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[2rem] px-7 py-9 text-center transition-all duration-300 hover:border-rose-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 disabled:opacity-60"
          >
            <span className="flex h-15 w-15 items-center justify-center rounded-full border border-rose-400/25 bg-cream-50 text-rose-500 shadow-[0_10px_24px_-8px_rgba(196,84,120,0.28)] transition duration-300 group-hover:scale-105 group-hover:bg-blush-100">
              <Heart className="h-7 w-7" fill="currentColor" strokeWidth={0} />
            </span>
            <span className="mt-5 font-display text-2xl font-medium tracking-tight text-ink-900 sm:text-[1.7rem]">
              Explore Our Story
            </span>
            <span className="mt-2 max-w-xs text-sm leading-relaxed text-ink-700">
              Walk through every chapter in order.
            </span>
            <span className="mt-5 text-[11px] font-semibold tracking-[0.2em] uppercase text-rose-500/85 transition group-hover:text-rose-600">
              Begin at Chapter 1 →
            </span>
          </motion.button>

          <motion.button
            type="button"
            onClick={handleBirthday}
            disabled={isPreparing}
            whileHover={prefersReduced || isPreparing ? undefined : { y: -5 }}
            whileTap={isPreparing ? undefined : { scale: 0.985 }}
            className="silk-panel group relative flex min-h-[248px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[2rem] px-7 py-9 text-center transition-all duration-300 hover:border-rose-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 disabled:opacity-60"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 h-36 w-36 rounded-full bg-[radial-gradient(circle,rgba(251,224,204,0.75)_0%,transparent_72%)] transition duration-500 group-hover:scale-125"
            />
            <span className="relative flex h-15 w-15 items-center justify-center rounded-full border border-warm-300/55 bg-warm-200/70 text-rose-600 shadow-[0_10px_26px_-8px_rgba(196,84,120,0.3)] transition duration-300 group-hover:scale-105 group-hover:bg-warm-200">
              <Gift className="h-7 w-7" strokeWidth={1.75} />
            </span>
            <span className="relative mt-5 font-display text-2xl font-medium tracking-tight text-ink-900 sm:text-[1.7rem]">
              Go to My Birthday Surprise
            </span>
            <span className="relative mt-2 max-w-xs text-sm leading-relaxed text-ink-700">
              Step straight into the birthday chapter.
            </span>
            <span className="relative mt-5 text-[11px] font-semibold tracking-[0.2em] uppercase text-rose-600/85">
              {isPreparing ? "Preparing your surprise..." : "Enter Celebration →"}
            </span>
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