"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, Heart, TriangleAlert } from "lucide-react";

interface ExperienceWarningPopupProps {
  onContinue: () => void;
}

const AUTO_CONTINUE_MS = 10000;
const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function ExperienceWarningPopup({ onContinue }: ExperienceWarningPopupProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const [visible, setVisible] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const continuedRef = useRef(false);
  const timerStartedRef = useRef(false);
  const autoTimerRef = useRef<number | null>(null);
  const tickRef = useRef<HTMLButtonElement | null>(null);
  const continuePointerDownRef = useRef(false);

  const clearAutoTimer = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const continueOnce = useCallback(() => {
    if (continuedRef.current) return;
    continuedRef.current = true;
    clearAutoTimer();
    onContinue();
  }, [clearAutoTimer, onContinue]);

  useEffect(() => clearAutoTimer, [clearAutoTimer]);

  // Start the 10 second clock only when the card's entrance has finished,
  // so the full reading time is actually visible on screen. The timer is
  // independent of the tick option and is never restarted by tick changes.
  const handleEntranceComplete = useCallback(() => {
    if (timerStartedRef.current || continuedRef.current) return;
    timerStartedRef.current = true;
    setVisible(true);
    autoTimerRef.current = window.setTimeout(() => {
      continueOnce();
    }, AUTO_CONTINUE_MS);
  }, [continueOnce]);

  useEffect(() => {
    if (!visible) return;
    tickRef.current?.focus({ preventScroll: true });
  }, [visible]);

  const handleTickToggle = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    continuePointerDownRef.current = false;
    setAcknowledged((current) => !current);
  }, []);

  const handleContinuePointerDown = useCallback(
    (event: PointerEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      continuePointerDownRef.current = true;
    },
    [],
  );

  const handleContinueClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      const pointerStartedOnContinue = continuePointerDownRef.current;
      continuePointerDownRef.current = false;
      // Pointer taps must start on Continue itself. Keyboard activation has
      // detail 0. This blocks stray/ghost click events from other controls.
      if (!pointerStartedOnContinue && event.detail !== 0) return;
      if (!acknowledged) return;
      continueOnce();
    },
    [acknowledged, continueOnce],
  );

  const entranceSeconds = prefersReduced ? 0.12 : 0.5;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="experience-warning-title"
      aria-describedby="experience-warning-body"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: prefersReduced ? 0.12 : 0.45 }}
      className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto px-5 py-8"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 28%, rgba(255,251,248,0.74) 0%, rgba(253,226,233,0.8) 54%, rgba(248,206,219,0.88) 100%)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      <motion.div
        data-warning-card=""
        initial={{ opacity: 0, y: 26, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: entranceSeconds, ease: EASE_OUT }}
        onAnimationComplete={handleEntranceComplete}
        className="relative my-auto w-full max-w-[30rem]"
      >
        {/* Soft keepsake halo behind the card */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-5 rounded-[3rem] bg-[radial-gradient(60%_60%_at_50%_20%,rgba(255,255,255,0.85)_0%,rgba(250,208,223,0.45)_55%,rgba(243,173,197,0)_100%)] blur-2xl"
        />

        {/* Fine gradient frame around the card */}
        <div
          className="relative rounded-[2.15rem] p-[1.5px] shadow-[0_40px_90px_-32px_rgba(159,59,92,0.5),0_12px_30px_-18px_rgba(196,84,120,0.35)]"
          style={{
            background:
              "linear-gradient(152deg, rgba(255,255,255,0.98) 0%, rgba(250,208,223,0.92) 40%, rgba(243,173,197,0.86) 70%, rgba(251,224,204,0.92) 100%)",
          }}
        >
          <div
            className="relative overflow-hidden rounded-[calc(2.15rem-1.5px)] px-6 pb-8 pt-9 text-center sm:px-10 sm:pb-10 sm:pt-11"
            style={{
              background:
                "linear-gradient(168deg, #fffdfc 0%, #fff6f3 42%, #fde7ed 100%)",
            }}
          >
            {/* Decorative washes and inner hairline */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-16 h-44 w-44 rounded-full bg-blush-200/55 blur-3xl"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-20 -left-14 h-48 w-48 rounded-full bg-warm-200/55 blur-3xl"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-[1.65rem] border border-white/75"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent"
            />

            <div className="relative">
              {/* 1. Prominent rectangular warning icon container with blinking symbol */}
              <div
                data-warning-icon=""
                className="relative mx-auto mb-6 flex h-24 w-36 items-center justify-center rounded-[1.4rem] border border-white/90 sm:mb-7 sm:h-28 sm:w-44"
                style={{
                  background:
                    "linear-gradient(152deg, #fffaf7 0%, #fde4ea 48%, #f7c7d7 100%)",
                  boxShadow:
                    "inset 0 1px 0 rgba(255,255,255,0.98), inset 0 -12px 24px rgba(224,122,154,0.18), inset 0 0 0 1px rgba(255,255,255,0.55), 0 20px 38px -18px rgba(196,84,120,0.5), 0 4px 10px -6px rgba(159,59,92,0.25)",
                }}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-1.5 rounded-[1.05rem] border border-white/65"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 top-1.5 h-1/3 rounded-full bg-white/45 blur-md"
                />
                <motion.span
                  data-warning-symbol=""
                  aria-hidden="true"
                  className="relative flex items-center justify-center"
                  animate={
                    prefersReduced
                      ? { opacity: 1, scale: 1 }
                      : { opacity: [1, 0.3, 1], scale: [1, 1.07, 1] }
                  }
                  transition={
                    prefersReduced
                      ? { duration: 0 }
                      : {
                          duration: 2.2,
                          repeat: Infinity,
                          ease: "easeInOut",
                          times: [0, 0.5, 1],
                        }
                  }
                >
                  <TriangleAlert
                    className="h-11 w-11 text-rose-500 drop-shadow-[0_6px_12px_rgba(196,84,120,0.32)] sm:h-14 sm:w-14"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </motion.span>
              </div>

              {/* 2. Approved warning heading */}
              <h2
                id="experience-warning-title"
                className="font-display text-[2.3rem] font-semibold leading-[1.08] tracking-[0.005em] text-rose-500 sm:text-[2.85rem]"
              >
                Just a little{" "}
                <span className="whitespace-nowrap">warning! ❤️</span>
              </h2>

              {/* Ornamental divider */}
              <div
                aria-hidden="true"
                className="mx-auto my-4 flex w-full max-w-[15rem] items-center justify-center gap-2.5 sm:my-5"
              >
                <span className="h-px flex-1 bg-gradient-to-r from-transparent via-rose-400/45 to-rose-400/35" />
                <Heart
                  className="h-2.5 w-2.5 shrink-0 text-rose-400/80"
                  fill="currentColor"
                  strokeWidth={0}
                />
                <span className="h-px flex-1 bg-gradient-to-l from-transparent via-rose-400/45 to-rose-400/35" />
              </div>

              {/* 3. Exact approved warning message */}
              <p
                id="experience-warning-body"
                className="mx-auto max-w-[22rem] font-sans text-[0.975rem] leading-[1.85] tracking-[0.002em] text-ink-700 sm:text-[1.0625rem] sm:leading-[1.9]"
              >
                You&apos;re about to enter a little world made with love. It may
                take around{" "}
                <span className="inline-block rounded-[0.6rem] border border-rose-400/25 bg-white/85 px-1.5 py-0.5 text-[0.92em] font-semibold tracking-[0.01em] text-rose-600 shadow-[0_5px_12px_-7px_rgba(196,84,120,0.5)]">10 minutes</span>… and could cause unexpected smiling, blushing and a few
                happy tears. 😉
              </p>

              {/* Clear, responsive duration line for small Android screens */}
              <div
                data-warning-duration=""
                className="mx-auto mt-4 flex max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-full border border-rose-400/20 bg-white/70 px-3.5 py-1.5 text-center font-sans text-[0.8125rem] font-medium leading-snug text-ink-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] sm:mt-5 sm:text-sm"
              >
                <span>Estimated experience time:</span>{" "}
                <span className="whitespace-nowrap font-semibold text-rose-600">
                  10 minutes
                </span>
              </div>

              {/* 4. Tick option below the message: tick control on the left */}
              <button
                ref={tickRef}
                type="button"
                role="checkbox"
                aria-checked={acknowledged}
                data-acknowledge=""
                onClick={handleTickToggle}
                onPointerDown={(event) => event.stopPropagation()}
                onTouchStart={(event) => event.stopPropagation()}
                className={`relative z-10 mt-6 flex min-h-[52px] w-full touch-manipulation select-none items-center gap-3.5 rounded-[1.15rem] border px-4 py-3.5 text-left transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fff5f2] sm:mt-7 ${
                  acknowledged
                    ? "border-rose-400/55 bg-white/95 shadow-[0_14px_28px_-18px_rgba(196,84,120,0.6),inset_0_1px_0_rgba(255,255,255,0.95)]"
                    : "border-rose-400/25 bg-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] hover:border-rose-400/45 hover:bg-white/85"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[0.6rem] border transition duration-200 ${
                    acknowledged
                      ? "border-transparent text-white shadow-[0_6px_14px_-6px_rgba(196,84,120,0.75)]"
                      : "border-rose-400/45 bg-white shadow-[inset_0_1px_2px_rgba(196,84,120,0.08)]"
                  }`}
                  style={
                    acknowledged
                      ? {
                          background:
                            "linear-gradient(135deg, #d16a8d 0%, #c45478 50%, #e07a9a 100%)",
                        }
                      : undefined
                  }
                >
                  {acknowledged ? (
                    <Check
                      className="h-3.5 w-3.5"
                      strokeWidth={3}
                      aria-hidden="true"
                    />
                  ) : null}
                </span>
                <span className="font-sans text-[0.95rem] font-medium leading-snug tracking-[0.005em] text-ink-900 sm:text-base">
                  I&apos;ve read this! ❤️
                </span>
              </button>

              {/* 5. Separate Continue button underneath */}
              <button
                type="button"
                data-continue=""
                disabled={!acknowledged}
                onClick={handleContinueClick}
                onPointerDown={handleContinuePointerDown}
                onPointerCancel={() => {
                  continuePointerDownRef.current = false;
                }}
                onTouchStart={(event) => event.stopPropagation()}
                className={`relative z-10 mt-4 inline-flex min-h-[56px] w-full touch-manipulation select-none items-center justify-center gap-3 rounded-full px-8 transition duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fff5f2] ${
                  acknowledged
                    ? "text-white hover:-translate-y-0.5 hover:brightness-[1.04] active:translate-y-0"
                    : "cursor-not-allowed text-rose-600/45"
                }`}
                style={
                  acknowledged
                    ? {
                        background:
                          "linear-gradient(135deg, #cf6689 0%, #bd4d72 46%, #dd7c9c 100%)",
                        boxShadow:
                          "0 20px 38px -16px rgba(186,72,110,0.7), inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -2px 4px rgba(128,40,72,0.22)",
                      }
                    : {
                        background:
                          "linear-gradient(135deg, #f6e3e9 0%, #edd0d9 100%)",
                        boxShadow:
                          "inset 0 1px 0 rgba(255,255,255,0.75), inset 0 0 0 1px rgba(224,122,154,0.16)",
                      }
                }
              >
                <span className="font-display text-[1.4rem] font-semibold leading-none tracking-[0.04em]">
                  Continue
                </span>
                <span
                  aria-hidden="true"
                  className={`flex h-7 w-7 items-center justify-center rounded-full ${
                    acknowledged ? "bg-white/22" : "bg-white/55"
                  }`}
                >
                  <ArrowRight
                    className="h-4 w-4"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                </span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
