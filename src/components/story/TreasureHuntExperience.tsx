"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Flower2,
  Heart,
  KeyRound,
  Moon,
  RotateCcw,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";
import { GoldDivider } from "@/components/design-system/GoldDivider";
import {
  HeartBurst,
  type BurstInstance,
} from "@/components/design-system/HeartBurst";
import type {
  TreasureHuntContent,
  TreasureHuntIllustration,
} from "@/lib/adventures/types";

type HuntStage = "intro" | "hunt" | "treasure";

const ILLUSTRATIONS: Record<TreasureHuntIllustration, LucideIcon> = {
  flower: Flower2,
  moon: Moon,
  key: KeyRound,
  star: Star,
  heart: Heart,
};

const HEART_PATH =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

/** Trim, lowercase and drop punctuation so "  A Rose! " matches "rose". */
function normalizeAnswer(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function SealedMap({ label, reduced }: { label: string; reduced: boolean }) {
  return (
    <div className="relative mx-auto w-full max-w-[330px]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[-14%] rounded-full bg-[radial-gradient(circle,rgba(251,224,204,0.68)_0%,rgba(250,208,223,0.28)_50%,transparent_72%)]"
      />
      <motion.div
        role="img"
        aria-label={label}
        animate={reduced ? undefined : { y: [0, -7, 0] }}
        transition={
          reduced
            ? undefined
            : { duration: 6, repeat: Infinity, ease: "easeInOut" }
        }
        className="relative"
      >
        <svg viewBox="0 0 320 260" className="h-auto w-full">
          <defs>
            <linearGradient id="treasure-map-paper" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fdf3e1" />
              <stop offset="55%" stopColor="#f8e7ce" />
              <stop offset="100%" stopColor="#f0d5b4" />
            </linearGradient>
            <radialGradient id="treasure-map-seal" cx="35%" cy="30%" r="80%">
              <stop offset="0%" stopColor="#d46c8c" />
              <stop offset="100%" stopColor="#9f3b5c" />
            </radialGradient>
          </defs>

          <g transform="rotate(-4 160 130)">
            <rect
              x="22"
              y="26"
              width="276"
              height="208"
              rx="14"
              fill="url(#treasure-map-paper)"
              stroke="#d9b184"
              strokeWidth="2"
            />
            <rect
              x="34"
              y="38"
              width="252"
              height="184"
              rx="9"
              fill="none"
              stroke="#d9b184"
              strokeWidth="1"
              strokeDasharray="4 6"
              opacity="0.8"
            />

            {/* Winding route */}
            <path
              d="M56 196 C96 176 84 140 122 128 C160 116 148 84 188 78 C220 73 236 62 258 46"
              fill="none"
              stroke="#c98f60"
              strokeWidth="2.4"
              strokeDasharray="7 6"
              strokeLinecap="round"
            />
            {[
              [56, 196],
              [122, 128],
              [188, 78],
            ].map(([cx, cy], index) => (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r="4.6"
                fill="#f6dfc2"
                stroke="#b8804f"
                strokeWidth="1.8"
              />
            ))}

            {/* Treasure cross */}
            <g stroke="#9f3b5c" strokeWidth="3.4" strokeLinecap="round">
              <line x1="250" y1="38" x2="266" y2="54" />
              <line x1="266" y1="38" x2="250" y2="54" />
            </g>

            {/* Compass rose */}
            <g transform="translate(84 78)">
              <circle
                r="27"
                fill="#fdf6ea"
                stroke="#c99a68"
                strokeWidth="1.8"
              />
              <circle r="20" fill="none" stroke="#e0c19c" strokeWidth="1" />
              <text
                x="0"
                y="-33"
                textAnchor="middle"
                fontSize="9"
                fill="#9f3b5c"
                fontWeight="600"
              >
                N
              </text>
              <motion.g
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
                animate={reduced ? undefined : { rotate: [-9, 9, -9] }}
                transition={
                  reduced
                    ? undefined
                    : { duration: 5.5, repeat: Infinity, ease: "easeInOut" }
                }
              >
                <path d="M0 -18 L5 0 L0 6 L-5 0 Z" fill="#b8466d" />
                <path d="M0 18 L5 0 L0 -6 L-5 0 Z" fill="#d9b184" />
              </motion.g>
              <circle r="2.4" fill="#9f3b5c" />
            </g>

            {/* Wax seal */}
            <motion.g
              transform="translate(258 201)"
              animate={reduced ? undefined : { scale: [1, 1.06, 1] }}
              transition={
                reduced
                  ? undefined
                  : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
              }
            >
              <circle r="26" fill="url(#treasure-map-seal)" />
              <circle
                r="20"
                fill="none"
                stroke="#f7d7e0"
                strokeWidth="1.2"
                opacity="0.55"
              />
              <g transform="translate(-7.5 -7) scale(0.62)" fill="#fbe6ec">
                <path d={HEART_PATH} />
              </g>
              <circle r="26" fill="none" stroke="#8d3452" strokeWidth="1.4" />
            </motion.g>
          </g>
        </svg>
      </motion.div>
    </div>
  );
}

function TreasureChest({ reduced }: { reduced: boolean }) {
  return (
    <div className="relative mx-auto h-44 w-56 sm:h-52 sm:w-64">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-36 rounded-full bg-[radial-gradient(circle,rgba(251,224,204,0.75)_0%,rgba(250,208,223,0.32)_55%,transparent_75%)]"
      />
      <svg viewBox="0 0 240 200" className="relative h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="treasure-wood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a8673f" />
            <stop offset="100%" stopColor="#7b4527" />
          </linearGradient>
          <linearGradient id="treasure-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f6dfa0" />
            <stop offset="100%" stopColor="#d9a94e" />
          </linearGradient>
        </defs>

        {/* Inner glow */}
        <motion.ellipse
          cx="120"
          cy="118"
          rx="78"
          ry="26"
          fill="#ffe6b8"
          initial={{ opacity: 0 }}
          animate={{ opacity: reduced ? 0.4 : [0.25, 0.6, 0.25] }}
          transition={
            reduced
              ? { duration: 0 }
              : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
          }
        />

        {/* Lid */}
        <motion.g
          style={{ transformBox: "fill-box", transformOrigin: "6% 92%" }}
          initial={{ rotate: 0 }}
          animate={{ rotate: reduced ? -8 : -22 }}
          transition={{ duration: reduced ? 0 : 0.9, ease: "easeOut", delay: 0.2 }}
        >
          <path
            d="M40 108 C40 66 200 66 200 108 L200 120 L40 120 Z"
            fill="url(#treasure-wood)"
            stroke="#5f3319"
            strokeWidth="2.5"
          />
          <path
            d="M40 108 C40 66 200 66 200 108"
            fill="none"
            stroke="url(#treasure-gold)"
            strokeWidth="6"
          />
          <rect x="113" y="70" width="14" height="50" fill="url(#treasure-gold)" />
        </motion.g>

        {/* Base */}
        <rect
          x="36"
          y="116"
          width="168"
          height="64"
          rx="10"
          fill="url(#treasure-wood)"
          stroke="#5f3319"
          strokeWidth="2.5"
        />
        <rect x="36" y="116" width="168" height="12" fill="url(#treasure-gold)" opacity="0.9" />
        <rect x="108" y="116" width="24" height="64" fill="url(#treasure-gold)" opacity="0.9" />
        <g transform="translate(106 138)">
          <rect width="28" height="22" rx="6" fill="url(#treasure-gold)" stroke="#a87b34" strokeWidth="1.5" />
          <path d="M14 8 v7" stroke="#8a6324" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="14" cy="6" r="3" fill="#8a6324" />
        </g>

        {/* Rising heart */}
        <motion.g
          initial={{ opacity: 0, y: 26, scale: 0.7 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: reduced ? 0.2 : 0.9, delay: 0.5, ease: "easeOut" }}
        >
          <g transform="translate(96 82)">
            <g
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
              transform="scale(2)"
              fill="#e07a9a"
            >
              <path d={HEART_PATH} />
            </g>
          </g>
        </motion.g>
      </svg>
    </div>
  );
}

export function TreasureHuntExperience({
  content,
  onCompleted,
}: {
  content: TreasureHuntContent;
  onCompleted?: (chapterSlug: string) => void;
}) {
  const CHAPTER_SLUG = "treasure-hunt";
  const prefersReduced = useReducedMotion() ?? false;
  const total = content.clues.length;

  const [stage, setStage] = useState<HuntStage>("intro");
  const [chestOpened, setChestOpened] = useState(false);
  const [clueIndex, setClueIndex] = useState(0);
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [wrong, setWrong] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [bursts, setBursts] = useState<BurstInstance[]>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const burstCounter = useRef(0);
  const completedRef = useRef(false);

  const clue = content.clues[clueIndex] ?? null;
  const isSolved = clue ? solvedIds.includes(clue.id) : false;
  const found = solvedIds.length;
  const progressPct = total > 0 ? Math.round((found / total) * 100) : 0;

  const ease = [0.22, 1, 0.36, 1] as const;
  const fadeDuration = prefersReduced ? 0.18 : 0.4;

  const fireBurst = useCallback(() => {
    const id = ++burstCounter.current;
    setBursts((prev) => [...prev.slice(-2), { id, x: 50, y: 42 }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((burst) => burst.id !== id));
    }, 900);
  }, []);

  const begin = useCallback(() => {
    setChestOpened(false);
    setStage("hunt");
    setClueIndex(0);
    setSolvedIds([]);
    setDraft("");
    setWrong(false);
    setHintOpen(false);
  }, []);

  const reset = useCallback(() => {
    setChestOpened(false);
    setStage("intro");
    setClueIndex(0);
    setSolvedIds([]);
    setDraft("");
    setWrong(false);
    setHintOpen(false);
    setBursts([]);
  }, []);

  const submit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!clue || isSolved) return;

      const guess = normalizeAnswer(draft);
      if (!guess) {
        inputRef.current?.focus();
        return;
      }

      const accepted = clue.answers.some(
        (answer) => normalizeAnswer(answer) === guess,
      );

      if (accepted) {
        setSolvedIds((prev) =>
          prev.includes(clue.id) ? prev : [...prev, clue.id],
        );
        setWrong(false);
        setDraft("");
        fireBurst();
      } else {
        setWrong(true);
      }
    },
    [clue, draft, fireBurst, isSolved],
  );

  const advance = useCallback(() => {
    if (clueIndex + 1 < total) {
      setClueIndex((prev) => prev + 1);
      setDraft("");
      setWrong(false);
      setHintOpen(false);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    } else {
      setStage("treasure");
    }
  }, [clueIndex, total]);

  useEffect(() => {
    if (stage === "treasure" && !completedRef.current && onCompleted) {
      completedRef.current = true;
      onCompleted(CHAPTER_SLUG);
    }
  }, [stage, onCompleted]);

  const announcement = !clue
    ? ""
    : stage === "treasure"
      ? `${content.treasureTitle} ${content.treasureLine}`
      : wrong
        ? content.wrongFeedback
        : isSolved
          ? `${content.correctTitle} ${content.correctLine}`
          : "";

  return (
    <div className="relative mx-auto w-full max-w-4xl">
      {content.isSampleContent ? (
        <p className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full border border-warm-300/50 bg-warm-200/50 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-rose-600">
          <Sparkles className="h-3 w-3 text-warm-300" />
          Temporary sample clues
        </p>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        {stage === "intro" ? (
          <motion.div
            key="hunt-intro"
            initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
            transition={{ duration: fadeDuration, ease }}
            className="glass-panel-rose relative overflow-hidden rounded-[32px] p-5 sm:p-8"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-blush-200/45 blur-3xl"
            />

            <div className="relative grid items-center gap-6 sm:gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
              <SealedMap label={content.mapLabel} reduced={prefersReduced} />

              <div className="text-center lg:text-left">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                  {content.eyebrow}
                </p>
                <h2 className="mt-1 font-display text-3xl font-medium leading-tight text-ink-900 sm:text-4xl">
                  {content.title}
                </h2>
                <GoldDivider className="my-4 lg:justify-start" />
                <p className="text-sm leading-relaxed text-ink-700">
                  {content.intro}
                </p>
                <p className="mt-3 font-sans text-sm leading-relaxed text-ink-700/90 sm:text-base">
                  {content.invitation}
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] uppercase tracking-[0.18em] text-ink-500 lg:justify-start">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                    <Sparkles className="h-3 w-3 text-rose-400" />
                    {total} clues
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                    <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                    one treasure
                  </span>
                </div>

                <button
                  type="button"
                  onClick={begin}
                  disabled={total === 0}
                  className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_36px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  {content.beginLabel}
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}

        {stage === "hunt" && clue ? (
          <motion.div
            key={`hunt-${clue.id}`}
            initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: prefersReduced ? 0 : -12 }}
            transition={{ duration: fadeDuration, ease }}
            className="mx-auto w-full max-w-2xl"
          >
            {/* Trail */}
            <div className="mb-4 px-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                  {clue.label} of {total}
                </p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">
                  Expedition Trail · {found} / {total} {content.clueCountLabel}
                </p>
              </div>

              <ol className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                {content.clues.map((item, index) => {
                  const done = solvedIds.includes(item.id);
                  const current = index === clueIndex;
                  return (
                    <li key={item.id} className="flex flex-1 items-center gap-1.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors ${
                          done
                            ? "border-rose-400 bg-rose-400 text-cream-50"
                            : current
                              ? "border-rose-400 bg-white text-rose-600"
                              : "border-rose-400/25 bg-white/70 text-rose-500/60"
                        }`}
                      >
                        {done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                      </span>
                      {index < total - 1 ? (
                        <span
                          className={`h-0.5 flex-1 border-b-2 border-dotted transition-colors duration-500 ${
                            done ? "border-rose-400/80" : "border-rose-300/35"
                          }`}
                        />
                      ) : null}
                    </li>
                  );
                })}
              </ol>
              <div
                aria-hidden="true"
                className="mt-3 h-1 overflow-hidden rounded-full bg-rose-400/15"
              >
                <motion.span
                  className="block h-full rounded-full bg-gradient-to-r from-rose-400 to-warm-300"
                  initial={false}
                  animate={{ width: `${progressPct}%` }}
                  transition={{ duration: prefersReduced ? 0 : 0.45, ease }}
                />
              </div>
            </div>

            <div className="vellum-sheet relative overflow-hidden rounded-[1.75rem] p-5 sm:p-7">
              <HeartBurst bursts={bursts} />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(251,224,204,0.65)_0%,transparent_70%)]"
              />

              <div className="relative">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-rose-400/30 bg-white/90 shadow-[0_10px_24px_-14px_rgba(196,84,120,0.5)]">
                    {(() => {
                      const Illustration = ILLUSTRATIONS[clue.illustration] ?? Sparkles;
                      return (
                        <Illustration className="h-5 w-5 text-rose-500" />
                      );
                    })()}
                  </span>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-rose-500/80">
                      a clue from the map
                    </p>
                    <p className="font-display text-xl font-semibold leading-snug text-ink-900">
                      {clue.label}
                    </p>
                  </div>
                </div>

                <p className="mt-4 font-sans text-base leading-relaxed text-ink-900 sm:text-lg">
                  {clue.riddle}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHintOpen((prev) => !prev)}
                    aria-expanded={hintOpen}
                    aria-controls={`clue-hint-${clue.id}`}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/25 bg-white/85 px-4 py-2 text-xs font-medium text-rose-600 transition hover:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                  >
                    <Sparkles className="h-3 w-3 text-warm-300" />
                    {hintOpen ? content.hintHideLabel : content.hintRevealLabel}
                  </button>
                  {clue.isSample ? (
                    <span className="text-[10px] uppercase tracking-[0.16em] text-ink-500/70">
                      temporary sample clue
                    </span>
                  ) : null}
                </div>

                <AnimatePresence initial={false}>
                  {hintOpen ? (
                    <motion.div
                      key="clue-hint"
                      id={`clue-hint-${clue.id}`}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: prefersReduced ? 0 : 0.3, ease }}
                      className="overflow-hidden"
                    >
                      <p className="mt-3 rounded-2xl border border-warm-300/45 bg-warm-200/35 px-4 py-3 text-xs leading-relaxed text-ink-700">
                        {clue.hint}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>

                {isSolved ? (
                  <motion.div
                    initial={{ opacity: 0, y: prefersReduced ? 0 : 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: prefersReduced ? 0.15 : 0.35, ease }}
                    className="mt-5 rounded-2xl border border-rose-400/30 bg-white/85 px-4 py-4"
                  >
                    <p className="flex items-center gap-2 text-sm font-semibold text-rose-600">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-rose-400 text-cream-50">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      {content.correctTitle}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-700">
                      {content.correctLine}
                    </p>
                    <button
                      type="button"
                      onClick={advance}
                      className="mt-4 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-2.5 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    >
                      {clueIndex + 1 < total
                        ? content.nextLabel
                        : content.treasureLabel}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </motion.div>
                ) : (
                  <form onSubmit={submit} className="mt-5">
                    <label
                      htmlFor="treasure-answer"
                      className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-500"
                    >
                      {content.answerLabel}
                    </label>
                    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                      <input
                        ref={inputRef}
                        id="treasure-answer"
                        name="answer"
                        type="text"
                        value={draft}
                        onChange={(event) => {
                          setDraft(event.target.value);
                          if (wrong) setWrong(false);
                        }}
                        placeholder={content.answerPlaceholder}
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-invalid={wrong}
                        aria-describedby={wrong ? "treasure-feedback" : undefined}
                        className={`min-h-[48px] w-full flex-1 rounded-2xl border bg-white/90 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-500/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
                          wrong
                            ? "border-rose-400/60"
                            : "border-rose-400/25"
                        }`}
                      />
                      <button
                        type="submit"
                        className="inline-flex min-h-[48px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-rose-500 px-6 py-3 text-sm font-semibold text-cream-50 shadow-[0_12px_28px_-14px_rgba(196,84,120,0.6)] transition hover:bg-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                      >
                        <Sparkles className="h-4 w-4" />
                        {content.submitLabel}
                      </button>
                    </div>

                    <div className="mt-3 min-h-[44px]" aria-live="polite">
                      <AnimatePresence initial={false}>
                        {wrong ? (
                          <motion.p
                            key="treasure-wrong"
                            id="treasure-feedback"
                            initial={{ opacity: 0, x: prefersReduced ? 0 : -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: prefersReduced ? 0.15 : 0.25 }}
                            className="rounded-2xl border border-rose-400/20 bg-blush-100/60 px-4 py-2.5 text-xs leading-relaxed text-rose-600"
                          >
                            {content.wrongFeedback}
                          </motion.p>
                        ) : (
                          <p
                            key="treasure-instruction"
                            className="px-1 text-xs leading-relaxed text-ink-500/80"
                          >
                            {content.instruction}
                          </p>
                        )}
                      </AnimatePresence>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </motion.div>
        ) : null}

        {stage === "treasure" ? (
          <motion.div
            key="hunt-treasure"
            initial={{ opacity: 0, scale: prefersReduced ? 1 : 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.5, ease }}
            className="glass-panel-rose relative mx-auto max-w-2xl overflow-hidden rounded-[32px] p-6 text-center sm:p-9"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-0 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blush-200/55 blur-3xl"
            />

            <div className="relative">
              <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-xs">
                {content.treasureEyebrow}
              </p>

              <TreasureChest reduced={prefersReduced} />

              {!chestOpened ? (
                <div className="mt-4">
                  <p className="mx-auto max-w-sm text-sm leading-relaxed text-ink-700">
                    The chest is unlocked — tap to lift the lid and see what was kept for you.
                  </p>
                  <button
                    type="button"
                    onClick={() => setChestOpened(true)}
                    className="mt-5 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                  >
                    <Sparkles className="h-4 w-4" />
                    Open the Treasure Chest
                  </button>
                </div>
              ) : (
                <motion.div
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: prefersReduced ? 0.15 : 0.45, ease }}
                >
                  <h3 className="mx-auto max-w-md font-display text-2xl font-medium leading-snug text-ink-900 sm:text-3xl">
                    {content.treasureTitle}
                  </h3>
                  <GoldDivider className="my-4" />
                  <p className="mx-auto max-w-md text-sm leading-relaxed text-ink-700">
                    {content.treasureLine}
                  </p>

                  <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.18em] text-ink-500">
                    <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                    {found} / {total} {content.clueCountLabel}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={reset}
                      className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-7 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_32px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                    >
                      <RotateCcw className="h-4 w-4" />
                      {content.replayLabel}
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
