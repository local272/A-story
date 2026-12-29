"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Heart, RotateCcw, Sparkles, X } from "lucide-react";
import {
  HeartBurst,
  type BurstInstance,
} from "@/components/design-system/HeartBurst";
import { GoldDivider } from "@/components/design-system/GoldDivider";
import type { QuizContent } from "@/lib/adventures/types";

type QuizStage = "intro" | "quiz" | "result";

interface LoveQuizExperienceProps {
  content: QuizContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "story-quiz";

const LETTERS = ["A", "B", "C", "D"];

function closingTone(score: number, total: number): string {
  if (total === 0) return "A little game, waiting for its questions.";
  const ratio = score / total;
  if (ratio === 1) return "Every answer, kept by heart.";
  if (ratio >= 0.66) return "Most of it already lives in your memory.";
  if (ratio >= 0.34) return "A few corners still left to discover together.";
  return "A lovely excuse to ask each other everything again.";
}

export function LoveQuizExperience({
  content,
  onCompleted,
}: LoveQuizExperienceProps) {
  const prefersReduced = useReducedMotion();
  const total = content.questions.length;

  const [stage, setStage] = useState<QuizStage>("intro");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [bursts, setBursts] = useState<BurstInstance[]>([]);
  const burstCounter = useRef(0);
  const completedRef = useRef(false);

  const question = content.questions[index] ?? null;
  const selectedId = question ? (answers[question.id] ?? null) : null;
  const revealed = selectedId !== null;
  const isCorrect = Boolean(
    question && selectedId && selectedId === question.correctOptionId,
  );

  const score = useMemo(
    () =>
      content.questions.reduce(
        (count, item) =>
          answers[item.id] === item.correctOptionId ? count + 1 : count,
        0,
      ),
    [answers, content.questions],
  );

  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  const fireBurst = useCallback(() => {
    const id = ++burstCounter.current;
    setBursts((prev) => [...prev.slice(-3), { id, x: 50, y: 45 }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((burst) => burst.id !== id));
    }, 900);
  }, []);

  const choose = useCallback(
    (optionId: string) => {
      if (!question || answers[question.id]) return;
      setAnswers((prev) => ({ ...prev, [question.id]: optionId }));
      if (optionId === question.correctOptionId) fireBurst();
    },
    [answers, fireBurst, question],
  );

  const advance = useCallback(() => {
    if (index + 1 < total) {
      setIndex((prev) => prev + 1);
    } else {
      setStage("result");
    }
  }, [index, total]);

  const restart = useCallback(() => {
    setAnswers({});
    setIndex(0);
    setBursts([]);
    setStage("intro");
  }, []);

  const start = useCallback(() => {
    setAnswers({});
    setIndex(0);
    setStage("quiz");
  }, []);

  useEffect(() => {
    if (stage === "result" && !completedRef.current && onCompleted) {
      completedRef.current = true;
      onCompleted(CHAPTER_SLUG);
    }
  }, [stage, onCompleted]);

  const ease = [0.22, 1, 0.36, 1] as const;
  const fadeDuration = prefersReduced ? 0.18 : 0.4;

  return (
    <div className="mx-auto w-full max-w-2xl">
      {content.isSampleContent ? (
        <p className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full border border-warm-300/45 bg-warm-200/45 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-rose-600">
          <Sparkles className="h-3 w-3 text-warm-300" />
          Temporary sample questions
        </p>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        {stage === "intro" ? (
          <motion.div
            key="quiz-intro"
            initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
            transition={{ duration: fadeDuration, ease }}
            className="glass-panel-rose relative overflow-hidden rounded-[32px] p-6 sm:p-9"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-blush-200/45 blur-3xl"
            />

            <div className="relative text-center">
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                {content.eyebrow}
              </p>
              <h2 className="mt-1 font-display text-3xl font-medium leading-tight text-ink-900 sm:text-4xl">
                {content.title}
              </h2>
              <GoldDivider className="my-4" />
              <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-700">
                {content.intro}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[11px] uppercase tracking-[0.18em] text-ink-500">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                  <Sparkles className="h-3 w-3 text-rose-400" />
                  {total} questions
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                  <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                  no timer
                </span>
              </div>

              <button
                type="button"
                onClick={start}
                disabled={total === 0}
                className="mt-7 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_36px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                Begin the little test
              </button>
            </div>
          </motion.div>
        ) : null}

        {stage === "quiz" && question ? (
          <motion.div
            key={`quiz-${question.id}`}
            initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: prefersReduced ? 0 : -12 }}
            transition={{ duration: fadeDuration, ease }}
            className="relative"
          >
            <div className="mb-4 flex items-center justify-between gap-3 px-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                Question {index + 1} of {total}
              </p>
              <div
                aria-hidden="true"
                className="flex items-center gap-1.5"
              >
                {content.questions.map((item, dotIndex) => (
                  <span
                    key={item.id}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      dotIndex === index
                        ? "w-6 bg-rose-400"
                        : answers[item.id]
                          ? "w-1.5 bg-rose-300"
                          : "w-1.5 bg-rose-400/25"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="silk-panel relative overflow-hidden rounded-[2rem] p-6 sm:p-8 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-8">
              <HeartBurst bursts={bursts} />

              <div className="lg:pr-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500/85">
                  Parlor Question {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-2 font-display text-2xl font-medium leading-snug text-ink-900 sm:text-[28px]">
                  {question.prompt}
                </h3>
                <div className="rose-hairline mt-4 hidden w-20 lg:block" />
              </div>

              <div className="mt-5 lg:mt-0">
                <div className="grid gap-2.5">
                {question.options.map((option, optionIndex) => {
                  const isPicked = selectedId === option.id;
                  const isRight = option.id === question.correctOptionId;
                  const showRight = revealed && isRight;
                  const showWrong = revealed && isPicked && !isRight;

                  return (
                    <motion.button
                      key={option.id}
                      type="button"
                      onClick={() => choose(option.id)}
                      disabled={revealed}
                      aria-pressed={isPicked}
                      initial={
                        prefersReduced ? { opacity: 0 } : { opacity: 0, x: -10 }
                      }
                      animate={{ opacity: 1, x: 0 }}
                      whileHover={
                        prefersReduced || revealed ? undefined : { scale: 1.01 }
                      }
                      whileTap={revealed ? undefined : { scale: 0.985 }}
                      transition={{
                        duration: prefersReduced ? 0.15 : 0.28,
                        delay: prefersReduced ? 0 : optionIndex * 0.045,
                        ease,
                      }}
                      className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-default ${
                        showRight
                          ? "border-rose-400/65 bg-white text-ink-900 shadow-[0_12px_30px_-14px_rgba(196,84,120,0.58)] ring-1 ring-rose-300/60"
                          : showWrong
                            ? "border-rose-400/25 bg-cream-100/80 text-ink-500"
                            : revealed
                              ? "border-rose-400/15 bg-white/55 text-ink-500"
                              : "border-rose-400/20 bg-white/85 text-ink-700 hover:border-rose-400/50 hover:bg-white"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                          showRight
                            ? "border-rose-400 bg-rose-400 text-cream-50"
                            : showWrong
                              ? "border-rose-400/30 bg-blush-100 text-rose-500"
                              : "border-rose-400/25 bg-cream-50 text-rose-500"
                        }`}
                      >
                        {showRight ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : showWrong ? (
                          <X className="h-3.5 w-3.5" />
                        ) : (
                          LETTERS[optionIndex] ?? optionIndex + 1
                        )}
                      </span>
                      <span className="leading-snug">{option.label}</span>
                    </motion.button>
                  );
                })}
              </div>

              <div
                role="status"
                aria-live="polite"
                className="mt-4 min-h-[24px]"
              >
                {revealed ? (
                  <p className="text-xs leading-relaxed text-ink-500">
                    {isCorrect ? (
                      <span className="font-medium text-rose-600">
                        Yes — that one is right.{" "}
                      </span>
                    ) : (
                      <span className="font-medium text-rose-600">
                        Not this time.{" "}
                      </span>
                    )}
                    {question.isSample
                      ? "This is temporary sample content."
                      : null}
                  </p>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-rose-400/15 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="inline-flex w-fit items-center gap-1.5 rounded-full border border-rose-300/35 bg-blush-50/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-600">
                  <Heart className="h-3 w-3 fill-rose-400 text-rose-400" aria-hidden="true" />
                  {score} correct so far
                </p>
                <AnimatePresence initial={false}>
                  {revealed ? (
                    <motion.button
                      key="quiz-next"
                      type="button"
                      onClick={advance}
                      initial={{ opacity: 0, x: prefersReduced ? 0 : 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full bg-rose-500 px-6 py-2.5 text-sm font-semibold text-cream-50 shadow-[0_12px_28px_-14px_rgba(196,84,120,0.6)] transition hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    >
                      {index + 1 < total ? "Next question" : "See the result"}
                      <Sparkles className="h-3.5 w-3.5" />
                    </motion.button>
                  ) : null}
                </AnimatePresence>
              </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {stage === "result" ? (
          <motion.div
            key="quiz-result"
            initial={{ opacity: 0, scale: prefersReduced ? 1 : 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.45, ease }}
            className="glass-panel-rose relative overflow-hidden rounded-[32px] p-6 text-center sm:p-9"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-0 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blush-200/50 blur-3xl"
            />

            <p className="font-sans text-xs font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-sm">
              the little test is finished
            </p>

            <div className="relative mx-auto mt-5 h-40 w-40">
              <svg
                viewBox="0 0 140 140"
                className="h-40 w-40 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="70"
                  cy="70"
                  r="58"
                  fill="none"
                  stroke="rgba(224,122,154,0.18)"
                  strokeWidth="8"
                />
                <motion.circle
                  cx="70"
                  cy="70"
                  r="58"
                  fill="none"
                  stroke="#e07a9a"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 58}
                  initial={{
                    strokeDashoffset: prefersReduced
                      ? 2 * Math.PI * 58 * (1 - percent / 100)
                      : 2 * Math.PI * 58,
                  }}
                  animate={{
                    strokeDashoffset: 2 * Math.PI * 58 * (1 - percent / 100),
                  }}
                  transition={{
                    duration: prefersReduced ? 0 : 1.1,
                    ease: "easeOut",
                  }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-4xl font-medium text-ink-900">
                  {score}
                  <span className="text-xl text-ink-500">/{total}</span>
                </span>
                <span className="mt-0.5 text-[11px] uppercase tracking-[0.2em] text-rose-500">
                  {percent}% by heart
                </span>
              </div>
            </div>

            <h3 className="mt-5 font-display text-2xl font-medium text-ink-900 sm:text-3xl">
              {closingTone(score, total)}
            </h3>
            <p className="mx-auto mt-2 max-w-md font-sans text-sm leading-relaxed text-ink-700 sm:text-base">
              {content.closingLine}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={start}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                <RotateCcw className="h-4 w-4" />
                Play again
              </button>
              <button
                type="button"
                onClick={restart}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white/85 px-6 py-3 text-sm font-medium text-rose-600 transition hover:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                Back to the beginning
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
