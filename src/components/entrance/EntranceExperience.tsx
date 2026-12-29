"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Delete, RotateCcw } from "lucide-react";
import {
  FLOWER_PALETTES,
  FlowerGraphic,
} from "@/components/entrance/BotanicalFlowers";
import { CloudTransition } from "@/components/entrance/CloudTransition";
import { CupidHeartIntro } from "@/components/entrance/CupidHeartIntro";
import { EntrancePathChoice } from "@/components/entrance/EntrancePathChoice";
import { ExperienceWarningPopup } from "@/components/entrance/ExperienceWarningPopup";
import { APP_ROUTES } from "@/lib/auth/constants";

type EntranceStage = "intro" | "keypad" | "cloud" | "warning" | "choice";

const PASSCODE_LENGTH = 6;
const KEYPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;

export function EntranceExperience() {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const [stage, setStage] = useState<EntranceStage>("intro");
  const [enteredDigits, setEnteredDigits] = useState<string[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeDots, setShakeDots] = useState(false);
  const [redirectTarget, setRedirectTarget] = useState<string>(() => {
    if (typeof window === "undefined") {
      return APP_ROUTES.garden;
    }
    try {
      const next = new URLSearchParams(window.location.search).get("next");
      if (next && next.startsWith("/") && !next.startsWith("//")) {
        return next;
      }
    } catch {
      // Keep the default garden destination.
    }
    return APP_ROUTES.garden;
  });

  const transitionStartedRef = useRef(false);
  const navigatedRef = useRef(false);

  const handleIntroComplete = useCallback(() => {
    setStage("keypad");
  }, []);

  const navigateToDestination = useCallback(() => {
    if (navigatedRef.current) return;
    navigatedRef.current = true;
    router.push(redirectTarget);
    router.refresh();
  }, [redirectTarget, router]);

  const submitPasscode = useCallback(
    async (passcode: string) => {
      if (transitionStartedRef.current) return;
      setIsVerifying(true);
      setErrorMessage(null);

      try {
        const res = await fetch("/api/auth/guest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passcode }),
        });

        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          redirectTo?: string;
          error?: string;
        } | null;

        if (res.ok && data?.ok) {
          if (transitionStartedRef.current) return;
          transitionStartedRef.current = true;
          setRedirectTarget(data.redirectTo ?? APP_ROUTES.garden);
          setIsVerifying(false);
          setStage("cloud");
          return;
        }

        setErrorMessage(
          data?.error ?? "That didn't quite open the gate. Please try again.",
        );
        setShakeDots(true);
        window.setTimeout(() => {
          setShakeDots(false);
          setEnteredDigits([]);
        }, 550);
      } catch {
        setErrorMessage("Unable to connect right now. Please try again.");
        setShakeDots(true);
        window.setTimeout(() => {
          setShakeDots(false);
          setEnteredDigits([]);
        }, 550);
      } finally {
        setIsVerifying(false);
      }
    },
    [],
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      if (stage !== "keypad" || isVerifying || enteredDigits.length >= PASSCODE_LENGTH) return;
      setErrorMessage(null);

      const next = [...enteredDigits, digit];
      setEnteredDigits(next);

      if (next.length === PASSCODE_LENGTH) {
        void submitPasscode(next.join(""));
      }
    },
    [enteredDigits, isVerifying, stage, submitPasscode],
  );

  const handleBackspace = useCallback(() => {
    if (stage !== "keypad" || isVerifying) return;
    setErrorMessage(null);
    setEnteredDigits((prev) => prev.slice(0, -1));
  }, [isVerifying, stage]);

  useEffect(() => {
    if (stage !== "keypad") return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) {
        handleDigitPress(event.key);
      } else if (event.key === "Backspace") {
        handleBackspace();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, handleDigitPress, handleBackspace]);

  const handleReplay = () => {
    if (stage !== "keypad") return;
    setEnteredDigits([]);
    setErrorMessage(null);
    setShakeDots(false);
    setIsVerifying(false);
    setStage("intro");
  };

  const handleCloudCovered = useCallback(() => {
    // Full coverage reached, nothing more to do.
  }, []);

  const handleCloudFinished = useCallback(() => {
    setStage("warning");
  }, []);

  const handleWarningContinue = useCallback(() => {
    setStage("choice");
  }, []);

  const handleChoiceExplore = useCallback(() => {
    navigateToDestination();
  }, [navigateToDestination]);

  const handleChoiceBirthday = useCallback(() => {
    navigateToDestination();
  }, [navigateToDestination]);

  useEffect(() => {
    (window as unknown as Record<string, unknown>).__ascu_stage = stage;
    return () => { (window as unknown as Record<string, unknown>).__ascu_stage = undefined; };
  }, [stage]);

  if (stage === "intro") {
    return <CupidHeartIntro onComplete={handleIntroComplete} />;
  }

  if (stage === "keypad") {
    return (
      <div className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[radial-gradient(1100px_680px_at_50%_14%,#fff7f2_0%,#fdece8_50%,#fad9e1_100%)] text-ink-900">
        {/* Atmospheric dawn-rose horizon glow & vignette */}
        <div
          aria-hidden="true"
          className="horizon-breathe bloom-aura pointer-events-none absolute left-1/2 top-[16%] h-[420px] w-[420px] -translate-x-1/2 rounded-full blur-2xl sm:h-[540px] sm:w-[540px]"
        />
        <div
          aria-hidden="true"
          className="cinematic-vignette pointer-events-none absolute inset-0"
        />

        <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5 sm:px-10">
          <span className="font-display text-sm font-medium tracking-[0.22em] uppercase text-ink-700/85">
            A Story Called Us
          </span>
          <Link
            href={APP_ROUTES.ownerDashboard}
            className="rounded-full border border-rose-400/20 bg-white/60 px-3.5 py-1.5 text-[11px] font-medium tracking-[0.16em] uppercase text-ink-700 backdrop-blur-sm transition hover:border-rose-400/40 hover:bg-white/90 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60"
          >
            My Space
          </Link>
        </header>

        <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 py-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="silk-panel relative flex w-full max-w-sm flex-col items-center rounded-[2.25rem] px-7 py-9 sm:px-9 sm:py-10"
          >
            <div className="relative mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-cream-50/90 shadow-[0_10px_28px_-8px_rgba(196,84,120,0.28)] ring-1 ring-rose-400/20">
              <div className="h-12 w-12 drop-shadow-[0_6px_14px_rgba(196,84,120,0.2)]">
                <FlowerGraphic
                  species="sakura"
                  palette={FLOWER_PALETTES.blush}
                  isActivated={false}
                />
              </div>
            </div>

            <h1 className="font-display text-2xl font-medium tracking-tight text-ink-900 sm:text-[1.75rem]">
              Enter Our Secret Garden
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-ink-700/80">
              Six quiet numbers unlock the path.
            </p>

            {/* 6-heart passcode indicators */}
            <motion.div
              aria-label={`${enteredDigits.length} of ${PASSCODE_LENGTH} digits entered`}
              animate={
                shakeDots && !prefersReduced
                  ? { x: [-6, 6, -5, 5, -2, 2, 0] }
                  : { x: 0 }
              }
              transition={{ duration: 0.4 }}
              className="mt-6 flex items-center justify-center gap-3.5"
            >
              {[0, 1, 2, 3, 4, 5].map((slot) => {
                const filled = slot < enteredDigits.length;
                return (
                  <motion.span
                    key={slot}
                    data-testid={`passcode-heart-${slot}`}
                    data-filled={filled ? "true" : "false"}
                    animate={
                      prefersReduced
                        ? { scale: 1 }
                        : { scale: filled ? 1.14 : 1 }
                    }
                    transition={{ type: "spring", stiffness: 340, damping: 16 }}
                    className={`inline-flex items-center justify-center transition-all duration-200 ${
                      filled
                        ? "drop-shadow-[0_0_8px_rgba(224,122,154,0.55)]"
                        : ""
                    }`}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                      className="transition-colors duration-200"
                    >
                      <path
                        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                        fill={filled ? "#e07a9a" : "rgba(255, 255, 255, 0.72)"}
                        stroke={filled ? "#c45478" : "rgba(224, 122, 154, 0.55)"}
                        strokeWidth="1.75"
                      />
                    </svg>
                  </motion.span>
                );
              })}
            </motion.div>

            {/* Tactile 0-9 Keypad */}
            <div className="mt-7 grid grid-cols-3 gap-3.5 sm:gap-4">
              {KEYPAD_KEYS.slice(0, 9).map((digit) => (
                <motion.button
                  key={digit}
                  type="button"
                  disabled={isVerifying}
                  onClick={() => handleDigitPress(digit)}
                  whileHover={
                    prefersReduced || isVerifying ? undefined : { scale: 1.05 }
                  }
                  whileTap={
                    isVerifying
                      ? undefined
                      : prefersReduced
                        ? { scale: 0.96 }
                        : { scale: 0.92, y: 1.5 }
                  }
                  transition={{ duration: 0.14, ease: "easeOut" }}
                  className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border border-rose-400/20 bg-white/88 font-sans text-lg font-medium text-ink-900 shadow-[0_6px_18px_-6px_rgba(159,59,92,0.16)] transition-all duration-150 hover:border-rose-400/45 hover:bg-white hover:shadow-[0_10px_24px_-8px_rgba(196,84,120,0.3)] active:shadow-[0_4px_12px_-4px_rgba(196,84,120,0.28)] disabled:opacity-60 sm:h-15 sm:w-15"
                >
                  {digit}
                </motion.button>
              ))}

              <span aria-hidden="true" />
              <motion.button
                type="button"
                disabled={isVerifying}
                onClick={() => handleDigitPress("0")}
                whileHover={
                  prefersReduced || isVerifying ? undefined : { scale: 1.05 }
                }
                whileTap={
                  isVerifying
                    ? undefined
                    : prefersReduced
                      ? { scale: 0.96 }
                      : { scale: 0.92, y: 1.5 }
                }
                transition={{ duration: 0.14, ease: "easeOut" }}
                className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border border-rose-400/20 bg-white/88 font-sans text-lg font-medium text-ink-900 shadow-[0_6px_18px_-6px_rgba(159,59,92,0.16)] transition-all duration-150 hover:border-rose-400/45 hover:bg-white hover:shadow-[0_10px_24px_-8px_rgba(196,84,120,0.3)] active:shadow-[0_4px_12px_-4px_rgba(196,84,120,0.28)] disabled:opacity-60 sm:h-15 sm:w-15"
              >
                0
              </motion.button>
              <motion.button
                type="button"
                disabled={isVerifying}
                onClick={handleBackspace}
                aria-label="Delete last digit"
                whileHover={
                  prefersReduced || isVerifying ? undefined : { scale: 1.05 }
                }
                whileTap={
                  isVerifying
                    ? undefined
                    : prefersReduced
                      ? { scale: 0.96 }
                      : { scale: 0.92, y: 1.5 }
                }
                transition={{ duration: 0.14, ease: "easeOut" }}
                className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border border-rose-400/20 bg-white/78 text-ink-700 shadow-[0_6px_18px_-6px_rgba(159,59,92,0.12)] transition-all duration-150 hover:border-rose-400/45 hover:bg-white hover:shadow-[0_10px_24px_-8px_rgba(196,84,120,0.26)] active:shadow-[0_4px_12px_-4px_rgba(196,84,120,0.24)] disabled:opacity-60 sm:h-15 sm:w-15"
              >
                <Delete className="h-4 w-4" />
              </motion.button>
            </div>

            {errorMessage ? (
              <motion.p
                role="alert"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-5 rounded-2xl border border-rose-400/25 bg-white/85 px-4 py-2.5 text-xs leading-relaxed text-rose-600"
              >
                {errorMessage}
              </motion.p>
            ) : null}

            {errorMessage ? (
              <button
                type="button"
                onClick={() => {
                  setEnteredDigits([]);
                  setErrorMessage(null);
                  setShakeDots(false);
                }}
                className="mt-3 inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white/85 px-4 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60 hover:bg-white"
              >
                Try again
              </button>
            ) : null}

            {isVerifying ? (
              <p className="mt-3 text-xs text-ink-500" aria-live="polite">
                Opening the gate...
              </p>
            ) : null}

            <div className="mt-7 flex items-center justify-center gap-4 text-xs text-ink-500">
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex cursor-pointer items-center gap-1.5 transition hover:text-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Watch the opening again
              </button>
            </div>
          </motion.div>
        </main>

        <footer className="relative z-10 px-6 py-4 text-center text-xs text-ink-500/70">
          <p className="font-display text-base font-medium tracking-[0.02em] text-rose-500/80">
            A Story Called Us
          </p>
        </footer>
      </div>
    );
  }



  return (
    <>
      {stage === "cloud" && (
        <section data-stage="cloud" className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#fbf4ec] text-ink-900">
          <CloudTransition
            active
            onCovered={handleCloudCovered}
            onFinished={handleCloudFinished}
          />
        </section>
      )}
      {stage === "warning" && (
        <section data-stage="warning" className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[linear-gradient(155deg,#fffaf6_0%,#fde8e4_52%,#fad6db_100%)] text-ink-900">
          <ExperienceWarningPopup onContinue={handleWarningContinue} />
        </section>
      )}
      {stage === "choice" && (
        <section data-stage="choice" className="relative flex min-h-dvh items-center justify-center overflow-hidden text-ink-900">
          <EntrancePathChoice
            onExplore={handleChoiceExplore}
            onBirthday={handleChoiceBirthday}
          />
        </section>
      )}
    </>
  );
}
