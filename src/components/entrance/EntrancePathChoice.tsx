"use client";

import { useCallback, useRef, useState } from "react";
import {
  BIRTHDAY_PATH_INTENT_STORAGE_KEY,
  BIRTHDAY_PATH_INTENT_TTL_MS,
} from "@/lib/auth/constants";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, Gift, Heart } from "lucide-react";

type PathOption = "explore" | "birthday";

interface EntrancePathChoiceProps {
  onExplore: () => void;
  onBirthday: () => void | Promise<void>;
}

export function EntrancePathChoice({
  onExplore,
  onBirthday,
}: EntrancePathChoiceProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const [selectedPath, setSelectedPath] = useState<PathOption | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const confirmingRef = useRef(false);

  const handleSelect = useCallback(
    (choice: PathOption) => {
      if (isPreparing || confirmingRef.current) return;
      setSelectedPath(choice);
      setErrorMessage(null);
      if (choice === "explore") {
        try {
          window.sessionStorage.removeItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
        } catch {
          // Ignore storage errors.
        }
      }
    },
    [isPreparing],
  );

  const handleContinue = useCallback(async () => {
    if (!selectedPath || isPreparing || confirmingRef.current) return;
    confirmingRef.current = true;
    setIsPreparing(true);
    setErrorMessage(null);

    if (selectedPath === "explore") {
      try {
        window.sessionStorage.removeItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
      } catch {
        // Ignore storage errors.
      }
      onExplore();
      return;
    }

    try {
      window.sessionStorage.setItem(
        BIRTHDAY_PATH_INTENT_STORAGE_KEY,
        String(Date.now() + BIRTHDAY_PATH_INTENT_TTL_MS),
      );
    } catch {
      // Ignore storage errors.
    }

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
      confirmingRef.current = false;
      setIsPreparing(false);
      try {
        window.sessionStorage.removeItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
      } catch {
        // Ignore storage errors.
      }
      setErrorMessage(
        "Could not prepare your birthday surprise. Please try again.",
      );
    }
  }, [isPreparing, onBirthday, onExplore, selectedPath]);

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
            onClick={() => handleSelect("explore")}
            disabled={isPreparing}
            aria-pressed={selectedPath === "explore"}
            whileHover={prefersReduced || isPreparing ? undefined : { y: -4 }}
            whileTap={isPreparing ? undefined : { scale: 0.985 }}
            className={`vellum-sheet group relative flex min-h-[248px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[2rem] px-7 py-9 text-center transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 disabled:opacity-60 ${
              selectedPath === "explore"
                ? "border-rose-500/65 ring-2 ring-rose-400/55 shadow-[0_28px_64px_-22px_rgba(196,84,120,0.42)]"
                : selectedPath === "birthday"
                  ? "opacity-80 hover:opacity-100 hover:border-rose-400/45"
                  : "hover:border-rose-400/50"
            }`}
          >
            {selectedPath === "explore" ? (
              <span className="absolute right-5 top-5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-rose-500 text-cream-50 shadow-sm">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
            ) : null}
            <span className="flex h-15 w-15 items-center justify-center rounded-full border border-rose-400/25 bg-cream-50 text-rose-500 shadow-[0_10px_24px_-8px_rgba(196,84,120,0.28)] transition duration-300 group-hover:scale-105 group-hover:bg-blush-100">
              <Heart className="h-7 w-7" fill="currentColor" strokeWidth={0} />
            </span>
            <span className="mt-5 font-display text-2xl font-medium tracking-tight text-ink-900 sm:text-[1.7rem]">
              Explore Our Story
            </span>
            <span className="mt-2 max-w-xs text-sm leading-relaxed text-ink-700">
              Walk through every chapter in order.
            </span>
          </motion.button>

          <motion.button
            type="button"
            onClick={() => handleSelect("birthday")}
            disabled={isPreparing}
            aria-pressed={selectedPath === "birthday"}
            whileHover={prefersReduced || isPreparing ? undefined : { y: -4 }}
            whileTap={isPreparing ? undefined : { scale: 0.985 }}
            className={`silk-panel group relative flex min-h-[248px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[2rem] px-7 py-9 text-center transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/70 disabled:opacity-60 ${
              selectedPath === "birthday"
                ? "border-rose-500/65 ring-2 ring-rose-400/55 shadow-[0_28px_64px_-22px_rgba(196,84,120,0.42)]"
                : selectedPath === "explore"
                  ? "opacity-80 hover:opacity-100 hover:border-rose-400/45"
                  : "hover:border-rose-400/50"
            }`}
          >
            {selectedPath === "birthday" ? (
              <span className="absolute right-5 top-5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-rose-500 text-cream-50 shadow-sm">
                <Check className="h-4 w-4" aria-hidden="true" />
              </span>
            ) : null}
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
          </motion.button>
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={selectedPath === null || isPreparing}
            className="inline-flex min-h-[50px] min-w-[210px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_38px_-12px_rgba(196,84,120,0.48)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/75 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPreparing ? (
              <span aria-live="polite">
                {selectedPath === "birthday"
                  ? "Preparing your surprise..."
                  : "Entering the garden..."}
              </span>
            ) : (
              <>
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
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