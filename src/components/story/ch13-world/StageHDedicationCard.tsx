"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, RotateCw } from "lucide-react";
import type { Ch13CompletionPhase } from "@/lib/ch13-world/completion-lifecycle";
import type { Chapter13DedicationCopy } from "@/lib/ch13-world/types";

interface StageHDedicationCardProps {
  visible: boolean;
  dedication?: Chapter13DedicationCopy;
  completionPhase: Ch13CompletionPhase;
  errorMessage: string | null;
  ownerPreview?: boolean;
  isChapterCompleted?: boolean;
  canReturn?: boolean;
  onConfirmCompletion: () => void;
  onReturnToGarden: () => void;
}

/**
 * Intimate, readable Final Dedication overlay for Stage H.
 * Remains stationary on the final scene; Chapter 13 completion occurs only after
 * the user explicitly presses the completion button, and return happens only after
 * a successful save when the user chooses to return.
 */
export function StageHDedicationCard({
  visible,
  dedication,
  completionPhase,
  errorMessage,
  ownerPreview = false,
  isChapterCompleted = false,
  canReturn = true,
  onConfirmCompletion,
  onReturnToGarden,
}: StageHDedicationCardProps) {
  const prefersReduced = Boolean(useReducedMotion());

  if (!visible) return null;

  const isSaving = completionPhase === "saving";
  const isError = completionPhase === "save-error";
  const isCompleted =
    completionPhase === "completed" || completionPhase === "returning";
  const eyebrow = dedication?.eyebrow?.trim();
  const heading = dedication?.heading?.trim();
  const message = dedication?.message?.trim();
  const closing = dedication?.closing?.trim();

  return (
    <div
      role="region"
      aria-label="Final Birthday Dedication"
      data-stage-h-dedication-card=""
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center p-4 sm:p-8"
    >
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: prefersReduced ? 0.15 : 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-rose-300/45 bg-[#2a192a]/88 px-6 py-7 text-center text-cream-50 shadow-[0_28px_70px_-24px_rgba(18,8,18,0.75)] backdrop-blur-md sm:px-9 sm:py-9"
      >
        {eyebrow ? (
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-300">
            {eyebrow}
          </p>
        ) : null}

        {heading ? (
          <h2 className="mt-3 font-display text-2xl font-medium tracking-tight text-cream-50 sm:text-3xl">
            {heading}
          </h2>
        ) : null}

        {message ? (
          <p className="mt-4 font-sans text-sm leading-relaxed text-rose-100/95 sm:text-base">
            {message}
          </p>
        ) : null}

        {closing ? (
          <p className="mt-5 font-display text-base italic text-rose-200/90">
            {closing}
          </p>
        ) : null}

        {isSaving ? (
          <p
            role="status"
            aria-live="polite"
            className="mt-5 font-sans text-xs font-medium text-rose-200"
          >
            Saving your birthday surprise…
          </p>
        ) : null}

        {isError && errorMessage ? (
          <p
            role="alert"
            data-ch13-completion-error=""
            className="mt-5 rounded-2xl border border-rose-300/45 bg-rose-950/60 px-4 py-2.5 font-sans text-xs font-medium text-rose-100"
          >
            {errorMessage}
          </p>
        ) : null}

        {isCompleted ? (
          <p
            role="status"
            aria-live="polite"
            data-ch13-completion-status=""
            className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-rose-300/35 bg-white/10 px-4 py-1.5 font-sans text-xs font-medium text-rose-100"
          >
            <Check className="h-3.5 w-3.5 text-rose-200" aria-hidden="true" />
            <span>
              {ownerPreview
                ? "Owner preview complete — guest progression unchanged."
                : "Saved to your garden."}
            </span>
          </p>
        ) : null}

        <div className="mt-6 flex flex-col items-center justify-center gap-3">
          {!isCompleted ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={onConfirmCompletion}
              data-ch13-complete-button=""
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-3 font-sans text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(225,112,148,0.55)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#2a192a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isError ? (
                <RotateCw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isSaving
                  ? "Saving…"
                  : isError
                    ? "Retry Saving Completion"
                    : isChapterCompleted
                      ? "Continue to Return"
                      : "Complete & Return to Garden"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={completionPhase === "returning" || !canReturn}
              onClick={onReturnToGarden}
              data-ch13-return-dedication=""
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-3 font-sans text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(225,112,148,0.55)] transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200 focus-visible:ring-offset-2 focus-visible:ring-offset-[#2a192a] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>
                {completionPhase === "returning"
                  ? "Returning…"
                  : "Return to Garden"}
              </span>
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
