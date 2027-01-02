"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, Heart, RotateCcw, Send, Sparkles, X } from "lucide-react";
import {
  HeartBurst,
  type BurstInstance,
} from "@/components/design-system/HeartBurst";
import { GoldDivider } from "@/components/design-system/GoldDivider";
import {
  getQuizAttemptHint,
  isNearMatchAnswer,
} from "@/lib/adventures/quiz-matching";
import type { QuizContent, QuizQuestion } from "@/lib/adventures/types";

type QuizStage = "intro" | "quiz" | "result";
type QuestionOutcome = "correct" | "skipped";

interface QuestionProgress {
  attempts: number;
  wrongOptionIds: string[];
  outcome: QuestionOutcome | null;
  nearMatchUsed: boolean;
  feedbackMessage: string | null;
}

const MAX_ATTEMPTS = 5;

type ExtendedQuizQuestion = QuizQuestion & {
  answerMode?: "choice" | "text";
  acceptedAnswers?: string[];
  hint?: string;
};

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
  const [progressById, setProgressById] = useState<Record<string, QuestionProgress>>({});
  const [textInput, setTextInput] = useState("");
  const [bursts, setBursts] = useState<BurstInstance[]>([]);
  const burstCounter = useRef(0);
  const advancingRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const question = (content.questions[index] ?? null) as ExtendedQuizQuestion | null;
  const currentProgress: QuestionProgress = question
    ? (progressById[question.id] ?? {
        attempts: 0,
        wrongOptionIds: [],
        outcome: null,
        nearMatchUsed: false,
        feedbackMessage: null,
      })
    : {
        attempts: 0,
        wrongOptionIds: [],
        outcome: null,
        nearMatchUsed: false,
        feedbackMessage: null,
      };

  const correctOption = question?.options.find(
    (opt) => opt.id === question.correctOptionId,
  );
  const targetAnswerLabel =
    correctOption?.label ?? question?.acceptedAnswers?.[0] ?? "";
  const isTextMode =
    question?.answerMode === "text" ||
    (Boolean(question?.acceptedAnswers?.length) && (question?.options?.length ?? 0) === 0);

  const resolved = currentProgress.outcome !== null;
  const isCorrect = currentProgress.outcome === "correct";

  const { score, skippedCount, incorrectAttempts } = useMemo(() => {
    let correct = 0;
    let skipped = 0;
    let incorrect = 0;
    for (const item of content.questions) {
      const p = progressById[item.id];
      if (!p) continue;
      if (p.outcome === "correct") correct += 1;
      if (p.outcome === "skipped") skipped += 1;
      incorrect +=
        p.outcome === "correct" ? Math.max(0, p.attempts - 1) : p.attempts;
    }
    return { score: correct, skippedCount: skipped, incorrectAttempts: incorrect };
  }, [content.questions, progressById]);

  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    advancingRef.current = false;
  }, []);

  useEffect(() => clearAdvanceTimer, [clearAdvanceTimer]);

  const fireBurst = useCallback(() => {
    const id = ++burstCounter.current;
    setBursts((prev) => [...prev.slice(-3), { id, x: 50, y: 45 }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((burst) => burst.id !== id));
    }, 900);
  }, []);

  const advance = useCallback(() => {
    clearAdvanceTimer();
    setTextInput("");
    if (index + 1 < total) {
      setIndex((prev) => prev + 1);
    } else {
      setStage("result");
    }
  }, [clearAdvanceTimer, index, total]);

  const scheduleAutoAdvance = useCallback(
    (delayMs: number) => {
      if (advancingRef.current) return;
      advancingRef.current = true;
      advanceTimerRef.current = window.setTimeout(() => {
        advance();
      }, delayMs);
    },
    [advance],
  );

  const recordAttempt = useCallback(
    (isHit: boolean, wrongOptionId?: string, nearMatch = false) => {
      if (!question || advancingRef.current) return;
      const prev = progressById[question.id] ?? {
        attempts: 0,
        wrongOptionIds: [],
        outcome: null,
        nearMatchUsed: false,
        feedbackMessage: null,
      };
      if (prev.outcome !== null) return;

      const nextAttempts = prev.attempts + 1;
      if (isHit) {
        setProgressById((map) => ({
          ...map,
          [question.id]: {
            ...prev,
            attempts: nextAttempts,
            outcome: "correct",
            nearMatchUsed: nearMatch,
            feedbackMessage: nearMatch
              ? "Close enough — we knew what your heart meant."
              : "Yes — that one is right.",
          },
        }));
        fireBurst();
        if (nearMatch) {
          scheduleAutoAdvance(prefersReduced ? 350 : 1100);
        }
        return;
      }

      const nextWrong =
        wrongOptionId && !prev.wrongOptionIds.includes(wrongOptionId)
          ? [...prev.wrongOptionIds, wrongOptionId]
          : prev.wrongOptionIds;

      if (nextAttempts >= MAX_ATTEMPTS) {
        setProgressById((map) => ({
          ...map,
          [question.id]: {
            ...prev,
            attempts: nextAttempts,
            wrongOptionIds: nextWrong,
            outcome: "skipped",
            nearMatchUsed: false,
            feedbackMessage:
              "All 5 tries used — skipping this one and moving gently to the next.",
          },
        }));
        scheduleAutoAdvance(prefersReduced ? 350 : 1200);
        return;
      }

      const hintText = getQuizAttemptHint(
        nextAttempts,
        targetAnswerLabel,
        question.hint,
      );
      setProgressById((map) => ({
        ...map,
        [question.id]: {
          ...prev,
          attempts: nextAttempts,
          wrongOptionIds: nextWrong,
          outcome: null,
          nearMatchUsed: false,
          feedbackMessage: hintText,
        },
      }));
    },
    [fireBurst, prefersReduced, progressById, question, scheduleAutoAdvance, targetAnswerLabel],
  );

  const choose = useCallback(
    (optionId: string) => {
      if (!question || currentProgress.outcome !== null || advancingRef.current) return;
      if (currentProgress.wrongOptionIds.includes(optionId)) return;
      recordAttempt(optionId === question.correctOptionId, optionId, false);
    },
    [currentProgress.outcome, currentProgress.wrongOptionIds, question, recordAttempt],
  );

  const submitTextAnswer = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!question || currentProgress.outcome !== null || advancingRef.current) return;
      const trimmed = textInput.trim();
      if (!trimmed) return;
      const matched = isNearMatchAnswer(
        trimmed,
        targetAnswerLabel,
        question.acceptedAnswers,
      );
      recordAttempt(matched, undefined, matched);
      if (!matched) setTextInput("");
    },
    [currentProgress.outcome, question, recordAttempt, targetAnswerLabel, textInput],
  );

  const restart = useCallback(() => {
    clearAdvanceTimer();
    setProgressById({});
    setTextInput("");
    setIndex(0);
    setBursts([]);
    setStage("intro");
  }, [clearAdvanceTimer]);

  const start = useCallback(() => {
    clearAdvanceTimer();
    setProgressById({});
    setTextInput("");
    setIndex(0);
    setStage("quiz");
  }, [clearAdvanceTimer]);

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
                {content.questions.map((item, dotIndex) => {
                  const outcome = progressById[item.id]?.outcome ?? null;
                  return (
                    <span
                      key={item.id}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        dotIndex === index
                          ? "w-6 bg-rose-400"
                          : outcome === "correct"
                            ? "w-2 bg-rose-400/80"
                            : outcome === "skipped"
                              ? "w-1.5 bg-ink-300"
                              : "w-1.5 bg-rose-400/25"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="silk-panel relative overflow-hidden rounded-[2rem] p-6 sm:p-8 lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-start lg:gap-8">
              <HeartBurst bursts={bursts} />

              <div className="lg:pr-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500/85">
                    Parlor Question {String(index + 1).padStart(2, "0")}
                  </p>
                  <span className="rounded-full border border-rose-300/35 bg-white/80 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-rose-500">
                    Attempt {Math.min(currentProgress.attempts + (resolved ? 0 : 1), MAX_ATTEMPTS)} / {MAX_ATTEMPTS}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-2xl font-medium leading-snug text-ink-900 sm:text-[28px]">
                  {question.prompt}
                </h3>
                <div className="rose-hairline mt-4 hidden w-20 lg:block" />
              </div>

              <div className="mt-5 lg:mt-0">
                {isTextMode ? (
                  <form onSubmit={submitTextAnswer} className="space-y-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={textInput}
                        onChange={(e) => setTextInput(e.target.value)}
                        disabled={resolved}
                        placeholder="Type your answer…"
                        aria-label="Your answer"
                        className="min-h-[48px] flex-1 rounded-2xl border border-rose-300/45 bg-white/90 px-4 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-rose-400 focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="submit"
                        disabled={resolved || !textInput.trim()}
                        className="inline-flex min-h-[48px] cursor-pointer items-center gap-1.5 rounded-2xl bg-rose-500 px-5 text-sm font-semibold text-cream-50 transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Check
                      </button>
                    </div>
                  </form>
                ) : (
                <div className="grid gap-2.5">
                {question.options.map((option, optionIndex) => {
                  const isTriedWrong = currentProgress.wrongOptionIds.includes(option.id);
                  const isRightOption = option.id === question.correctOptionId;
                  const showRight = isCorrect && isRightOption;
                  const showWrong = isTriedWrong;

                  return (
                    <motion.button
                      key={option.id}
                      type="button"
                      onClick={() => choose(option.id)}
                      disabled={resolved || isTriedWrong}
                      aria-pressed={showRight || showWrong}
                      initial={
                        prefersReduced ? { opacity: 0 } : { opacity: 0, x: -10 }
                      }
                      animate={{ opacity: 1, x: 0 }}
                      whileHover={
                        prefersReduced || resolved || isTriedWrong ? undefined : { scale: 1.01 }
                      }
                      whileTap={resolved || isTriedWrong ? undefined : { scale: 0.985 }}
                      transition={{
                        duration: prefersReduced ? 0.15 : 0.28,
                        delay: prefersReduced ? 0 : optionIndex * 0.045,
                        ease,
                      }}
                      className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-default ${
                        showRight
                          ? "border-rose-400/65 bg-white text-ink-900 shadow-[0_12px_30px_-14px_rgba(196,84,120,0.58)] ring-1 ring-rose-300/60"
                          : showWrong
                            ? "border-rose-400/25 bg-cream-100/80 text-ink-400 line-through"
                            : resolved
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
                )}

              <div
                role="status"
                aria-live="polite"
                className="mt-4 min-h-[24px]"
              >
                {currentProgress.feedbackMessage ? (
                  <p className="text-xs leading-relaxed text-ink-600">
                    <span className="font-medium text-rose-600">
                      {currentProgress.feedbackMessage}{" "}
                    </span>
                    {resolved && question.isSample
                      ? "This is temporary sample content."
                      : null}
                  </p>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col gap-3 border-t border-rose-400/15 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="inline-flex w-fit items-center gap-1.5 rounded-full border border-rose-300/35 bg-blush-50/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-600">
                  <Heart className="h-3 w-3 fill-rose-400 text-rose-400" aria-hidden="true" />
                  {score} correct{skippedCount > 0 ? ` · ${skippedCount} skipped` : ""}
                </p>
                <AnimatePresence initial={false}>
                  {resolved ? (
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
            <p className="mt-1.5 text-xs font-medium uppercase tracking-[0.18em] text-rose-500">
              {score} correct · {skippedCount} skipped · {incorrectAttempts} missed tries
            </p>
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
