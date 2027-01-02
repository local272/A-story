"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ArrowLeft, Check, Mail, Maximize2, Minimize2, Mountain, Sparkles } from "lucide-react";
import { GoldDivider } from "@/components/design-system/GoldDivider";
import {
  HeartBurst,
  type BurstInstance,
} from "@/components/design-system/HeartBurst";
import { GlassRoseBookCanvas } from "@/components/story/GlassRoseBookCanvas";
import type { OpenWhenLettersContent } from "@/lib/adventures/types";

type Scene = "intro" | "collection" | "letter" | "complete";

type EnvelopeLayout = {
  id: string;
  xPct: number;
  yPct: number;
  scale: number;
  rotate: number;
};

const CHAPTER_SLUG = "open-when-letters";
const ENVELOPE_LAYOUT: EnvelopeLayout[] = [
  { id: "ow-sample-miss-me", xPct: 50, yPct: 58, scale: 1, rotate: 0 },
  { id: "ow-sample-smile", xPct: 28, yPct: 46, scale: 0.94, rotate: -4 },
  { id: "ow-sample-feel-low", xPct: 72, yPct: 46, scale: 0.94, rotate: 4 },
  { id: "ow-sample-courage", xPct: 22, yPct: 72, scale: 0.88, rotate: -7 },
  { id: "ow-sample-remember-us", xPct: 78, yPct: 72, scale: 0.88, rotate: 7 },
];

const LETTER_SPREAD: React.CSSProperties = {
  background:
    "radial-gradient(120% 90% at 50% 0%, #fdf6e9 0%, #f7ecdb 52%, #f1deb0 100%)",
};

function waxSealInline({
  size,
  wax,
  liner,
  heart,
}: {
  size: number;
  wax: string;
  liner: string;
  heart: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="56" fill={wax} stroke={liner} strokeWidth="2.5" />
      <circle cx="60" cy="60" r="44" fill="none" stroke="#f3d4df" strokeWidth="1" opacity="0.5" />
      <g transform="translate(-14 -13) scale(0.9)" fill={heart}>
        <path d="M60 93.5L58.55 92.18C53.4 86.16 50 83.08 50 79.5 50 76.42 52.42 74 55.5 74c1.74 0 3.41.81 4.5 2.09C61.09 74.81 62.76 74 64.5 74c3.08 0 5.5 2.42 5.5 5.5c0 3.08-2.42 5.5-5.5 5.5c-.73 0-1.43-.11-2.08-.31L60 93.5z" />
      </g>
    </svg>
  );
}

const ENVELOPE_SEAL_WAX = "#d87b9b";

function EnvelopeCard({
  id,
  theme,
  opened,
  onOpen,
  reduced,
}: {
  id: string;
  theme: string;
  opened: boolean;
  onOpen: (id: string) => void;
  reduced: boolean;
}) {
  const [phase, setPhase] = useState<"idle" | "lifting" | "opening" | "open">(
    opened ? "open" : "idle",
  );

  const handleClick = useCallback(() => {
    if (opened) return;
    if (phase === "idle") {
      setPhase("lifting");
      window.setTimeout(() => setPhase("opening"), 220);
      window.setTimeout(() => {
        onOpen(id);
        setPhase("open");
      }, 460);
    }
  }, [opened, phase, onOpen, id]);

  return (
    <motion.button
      key={id}
      type="button"
      onClick={handleClick}
      disabled={opened}
      aria-label={opened ? `Opened: ${theme}` : `Sealed letter: ${theme}`}
      aria-pressed={opened}
      className={`relative block max-w-[150px] w-full sm:max-w-[170px] ${
        opened ? "" : "cursor-pointer"
      }`}
      whileHover={opened ? undefined : { scale: 1.02 }}
      whileTap={opened ? undefined : { scale: 0.98 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
    >
      {/* Card body with 3D perspective for flap rotation */}
      <div
        style={{ perspective: "900px" }}
        className={`relative h-28 w-44 sm:h-32 sm:w-52 rounded-2xl bg-gradient-to-b from-cream-50 to-blush-100/75 shadow-[0_16px_36px_-16px_rgba(159,59,92,0.32)] sm:backdrop-blur-sm transition-shadow duration-300 ${
          opened ? "shadow-[0_8px_20px_-10px_rgba(196,84,120,0.25)]" : ""
        }`}
      >
        {/* 3D CSS Top Flap */}
        <motion.div
          aria-hidden="true"
          style={{
            transformOrigin: "50% 0%",
            transformStyle: "preserve-3d",
            clipPath: "polygon(0 0, 100% 0, 50% 100%)",
          }}
          animate={{
            rotateX:
              opened || phase === "opening" || phase === "open"
                ? -155
                : phase === "lifting"
                  ? -22
                  : 0,
            opacity: opened || phase === "open" ? 0.35 : 0.92,
          }}
          transition={{
            duration: reduced ? 0.16 : 0.42,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-14 rounded-t-2xl bg-gradient-to-b from-blush-200/85 to-rose-200/65"
        />

        {/* Front face */}
        <motion.div
          className="absolute inset-0 rounded-2xl"
          style={{ transformOrigin: "50% 100%", backfaceVisibility: "hidden" }}
          animate={opened ? {} : {
            transform: phase === "opening"
              ? "translateY(-4px) scale(1.03)"
              : phase === "lifting"
                ? "scale(1.03) translateY(-6px)"
                : "none",
          }}
          transition={{ duration: reduced ? 0.18 : 0.35, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }}
        >
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-3 py-3">
            <span className="rounded-full border border-rose-400/20 bg-rose-50 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-rose-500">
              sealed
            </span>
            <p className="font-sans text-[11px] font-semibold leading-[1.35] tracking-[0.01em] text-rose-600">{theme}</p>
          </div>

          {/* Wax seal */}
          <div className="absolute right-2 top-2 rounded-full ring-1 ring-rose-400/30 ring-offset-1 ring-offset-white/90">
            {waxSealInline({
              size: 44,
              wax: ENVELOPE_SEAL_WAX,
              liner: "#9c3f5b",
              heart: "#fbe6ec",
            })}
          </div>

          {/* Flap illustration */}
          <div className="absolute left-1/2 top-0 h-7 w-11 -translate-x-1/2">
            <div className="h-2 w-3 rounded-t-full bg-rose-200/70" />
            <div className="absolute right-0 top-2 h-2 w-3 rounded-t-full bg-rose-200/70" />
          </div>

          {/* State label */}
          <p
            className={`absolute bottom-2 left-1/2 -translate-x-1/2 text-[9px] font-semibold uppercase tracking-[0.2em] ${
              opened ? "text-warm-600" : "text-ink-400/70"
            }`}
          >
            {opened ? "opened" : "sealed"}
          </p>

          {/* Inner letter emergence when open */}
          <AnimatePresence initial={false}>
            {opened && phase === "open" ? (
              <motion.div
                key={`inner-${id}`}
                initial={{ opacity: 0, y: reduced ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduced ? 0.18 : 0.38, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 overflow-hidden rounded-2xl bg-gradient-to-b from-amber-50 to-cream-100"
              >
                <div className="h-full w-full border-l border-r border-rose-200/40 px-3 py-3">
                  <div className="flex flex-col items-center text-center">
                    <p className="font-sans text-[11px] font-semibold leading-snug tracking-[0.01em] text-rose-600">{theme}</p>
                    <div className="my-2 h-px w-8 rounded-full bg-warm-300/50" />
                    <p className="text-[10px] text-ink-600/70">opened by you</p>
                  </div>
                </div>
                <div className="absolute right-3 bottom-3">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#e07a9a" opacity="0.7" />
                  </svg>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </motion.div>
      </div>
    </motion.button>
  );
}

function FloatingParticles({ reduced }: { reduced: boolean }) {
  // Create a stable set of particle seeds so we do not mutate a ref during render.
  const seeds = useMemo(
    () =>

      Array.from({ length: 14 }).map((_, i) => ({
        id: i + 1,
        x: 8 + ((i * 67) % 84),
        delay: (i % 5) * 0.9,
        size: 2 + (i % 3),
      })),
    [],
  );
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden" style={{ zIndex: 0 }}>
      {seeds.map((seed) => {
        return (
          <motion.span
            key={seed.id}
            className="absolute rounded-full bg-rose-300/60"
            style={{ width: seed.size, height: seed.size, left: `${seed.x}%`, bottom: "-8px" }}
            initial={{ opacity: 0, y: 90 }}
            animate={reduced ? undefined : { opacity: [0, 0.7, 0] }}
            transition={reduced ? undefined : ({
              duration: 7 + (seed.id % 4),
              repeat: Infinity,
              delay: seed.delay,
              ease: "easeInOut",
              opacity: { duration: reduced ? 0 : 2.4 },
            } as const)}
          />
        );
      })}
    </div>
  );
}

function isOpen(set: Set<string>, id: string) {
  return set.has(id);
}

export function OpenWhenLettersExperience({
  content,
  onCompleted,
}: {
  content: OpenWhenLettersContent;
  onCompleted?: (chapterSlug: string) => void;
}) {
  const prefersReduced = useReducedMotion() ?? false;
  const total = content.envelopes.length;

  const [scene, setScene] = useState<Scene>("intro");
  const [openedIds, setOpenedIds] = useState<Set<string>>(new Set());
  const [currentId, setCurrentId] = useState<string | null>(null);
  const completedRef = useRef(false);

  const burstCounter = useRef(0);
  const [bursts, setBursts] = useState<BurstInstance[]>([]);

  const fireBurst = useCallback(() => {
    const id = ++burstCounter.current;
    setBursts((prev) => [...prev.slice(-2), { id, x: 50, y: 40 }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 900);
  }, []);

  const openEnvelope = useCallback(
    (id: string) => {
      setOpenedIds((prev) => new Set([...prev, id]));
      setCurrentId(id);
      setScene("letter");
      fireBurst();
    },
    [fireBurst],
  );

  const returnToCollection = useCallback(() => {
    setCurrentId(null);
    setOpenedIds((current) => {
      if (current.size >= total) {
        setScene("complete");
      } else {
        setScene("collection");
      }
      return current;
    });
  }, [total]);

  const begin = useCallback(() => {
    setScene("collection");
  }, []);

  const [bookFullscreen, setBookFullscreen] = useState(false);
  const [showBookPopup, setShowBookPopup] = useState(false);

  const reset = useCallback(() => {
    setBookFullscreen(false);
    setShowBookPopup(false);
    setOpenedIds(new Set());
    setCurrentId(null);
    setScene("intro");
  }, []);

  useEffect(() => {
    if (scene !== "complete") return;
    const openT = window.setTimeout(
      () => setBookFullscreen(true),
      prefersReduced ? 150 : 450,
    );
    const popT = window.setTimeout(
      () => setShowBookPopup(true),
      prefersReduced ? 250 : 5600,
    );
    return () => {
      window.clearTimeout(openT);
      window.clearTimeout(popT);
    };
  }, [prefersReduced, scene]);

  useEffect(() => {
    if (!bookFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBookFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [bookFullscreen]);

  const openedCount = openedIds.size;

  useEffect(() => {
    if (scene === "complete" && !completedRef.current && onCompleted) {
      completedRef.current = true;
      onCompleted(CHAPTER_SLUG);
    }
  }, [scene, onCompleted]);
  const currentLetter = currentId
    ? content.envelopes.find((e) => e.id === currentId) ?? null
    : null;

  const announcement =
    scene === "complete"
      ? content.title
      : scene === "letter" && currentLetter
      ? `${currentLetter.heading} ${currentLetter.body}`
      : "";

  return (
    <div className="relative mx-auto w-full max-w-4xl">
      {content.isSampleContent ? (
        <p className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full border border-warm-300/50 bg-warm-200/50 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-rose-600">
          <Sparkles className="h-3 w-3 text-warm-300" />
          Temporary sample letters
        </p>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        {scene === "intro" ? (
          <motion.div
            key="ow-intro"
            initial={{ opacity: 0, y: prefersReduced ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
            transition={{ duration: prefersReduced ? 0.18 : 0.45, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }}
            className="vellum-sheet relative overflow-hidden rounded-[2.25rem] p-6 sm:p-10"
            style={{
              background: "radial-gradient(120% 80% at 50% -10%, #fff5ee 0%, #fde8e0 40%, #f5d3c8 100%)",
            }}
          >
            <FloatingParticles reduced={prefersReduced} />

            {/* Stationery backdrop */}
            <div className="pointer-events-none absolute inset-0">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[36px] bg-gradient-to-b from-white/40 via-transparent to-transparent"
              />
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]"
                viewBox="0 0 400 400"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <pattern id="ow-lines" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path d="M0 40 L40 0" stroke="#d9b184" strokeWidth="0.5" opacity="0.6" />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#ow-lines)" />
              </svg>
            </div>

            {/* Decorative sealed envelopes on the desk in the intro */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-12 -translate-x-1/2 flex size-[120px] items-end justify-center gap-[7px] opacity-60 sm:size-[140px]"
            >
              {ENVELOPE_LAYOUT.slice(0, 3).map((l) => (
                <div
                  key={l.id}
                  className="size-[44px] rounded-2xl bg-white/90 shadow-[0_8px_18px_-10px_rgba(159,59,92,0.3)]"
                  style={{ transform: `rotate(${l.rotate}deg)` }}
                />
              ))}
            </div>

            <div className="relative z-10">
              <p className="font-sans text-[10px] font-semibold uppercase leading-relaxed tracking-[0.18em] text-rose-500 sm:text-[11px]">{content.eyebrow}</p>
              <h2 className="mt-1 font-display text-3xl font-medium leading-tight text-ink-900 sm:text-4xl">
                {content.title}
              </h2>
              <GoldDivider className="mt-4 sm:mt-5" />
              <p className="mt-4 max-w-lg text-sm leading-relaxed text-ink-800 sm:text-base">{content.intro}</p>
              <p className="mt-3 font-sans text-sm leading-relaxed text-ink-700/90 sm:text-base">{content.invitation}</p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-[11px] uppercase tracking-[0.18em] text-ink-500">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                  <Mail className="h-3 w-3 text-rose-400" />
                  {total} sealed letters
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3 py-1">
                  <Mountain className="h-3 w-3 text-rose-400" />
                  open in any order
                </span>
              </div>

              <button
                type="button"
                onClick={begin}
                disabled={total === 0}
                className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_16px_36px_-12px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {content.startLabel}
              </button>
            </div>
          </motion.div>
        ) : null}

        {scene === "collection" ? (
          <motion.div
            key="ow-collection"
            initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: prefersReduced ? 0 : -12 }}
            transition={{ duration: prefersReduced ? 0.18 : 0.4, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }}
            className="relative"
          >
            {/* Collection backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[30px] bg-gradient-to-b from-amber-50/60 to-white/30"
              style={{ backdropFilter: "blur(1px)" }}
            />

            {/* Progress */}
            <div className="relative z-10 mx-auto mb-5 max-w-md px-1">
              <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.18em]">
                <p className="font-semibold text-rose-500">{content.label}</p>
                <p className="text-ink-500">
                  {openedCount} / {total} {content.openedLabel}
                </p>
              </div>
              <div
                aria-hidden="true"
                className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-rose-400/15"
              >
                <motion.span
                  className="block h-full rounded-full bg-gradient-to-r from-rose-400 to-warm-300"
                  initial={false}
                  animate={{ width: `${total > 0 ? (openedCount / total) * 100 : 0}%` }}
                  transition={{ duration: prefersReduced ? 0 : 0.45, ease: "easeOut" as const }}
                />
              </div>
            </div>

            {/* Envelope collection — free exploration */}
            <div className="relative z-10 mx-auto grid grid-cols-1 grid-rows-2 gap-6 sm:gap-5 sm:grid-cols-3 sm:grid-rows-2 lg:grid-cols-3">
              {ENVELOPE_LAYOUT.slice(0, 3).map((layout) => {
                const letter = content.envelopes.find((e) => e.id === layout.id);
                if (!letter) return null;
                return (
                  <div key={layout.id} className="flex h-full justify-center">
                    <EnvelopeCard
                      id={letter.id}
                      theme={letter.theme}
                      opened={isOpen(openedIds, letter.id)}
                      onOpen={openEnvelope}
                      reduced={prefersReduced}
                    />
                  </div>
                );
              })}
              {ENVELOPE_LAYOUT.slice(3, 5).map((layout) => {
                const letter = content.envelopes.find((e) => e.id === layout.id);
                if (!letter) return null;
                return (
                  <div key={layout.id} className="flex justify-center sm:col-start-2">
                    <EnvelopeCard
                      id={letter.id}
                      theme={letter.theme}
                      opened={isOpen(openedIds, letter.id)}
                      onOpen={openEnvelope}
                      reduced={prefersReduced}
                    />
                  </div>
                );
              })}
            </div>

            <p className="relative z-10 mt-6 text-center text-xs text-ink-500/70">
              You may open any envelope. Letters you open stay open, ready to reread.
            </p>
          </motion.div>
        ) : null}

        {scene === "letter" && currentLetter ? (
          <motion.div
            key={`letter-${currentId}`}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: prefersReduced ? 1 : 1.03 }}
            transition={{ duration: prefersReduced ? 0.18 : 0.4, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }}
            className="mx-auto my-auto max-w-xl"
            style={LETTER_SPREAD}
          >
            {/* Candlelit paper texture & fold shadow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_50%_18%,rgba(251,224,204,0.45)_0%,transparent_65%)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-amber-400/12 to-transparent"
            />

            <div className="relative">
              {/* Header card */}
              <div className="flex items-start justify-between gap-4 rounded-t-2xl border-x border-rose-200/40 bg-white/80 px-5 py-4 text-left sm:px-7 sm:py-5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="rounded-full border border-rose-400/20 bg-rose-50 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-rose-500">
                    {content.label}
                  </span>
                  <span className="rounded-full border border-rose-400/20 bg-white/80 px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-500">
                    {content.openedLabel}
                  </span>
                </div>
                <span className="flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] text-ink-500">
                  <Check className="h-3 w-3 text-rose-400" />
                  opened
                </span>
              </div>

              {/* Letter body */}
              <div className="border-x border-rose-300/30 px-5 py-6 sm:px-7 sm:py-8">
                {/* Wax seal at top */}
                <div className="mx-auto mb-5 flex max-w-[70px] justify-center">
                  {waxSealInline({
                    size: 48,
                    wax: ENVELOPE_SEAL_WAX,
                    liner: "#9c3f5b",
                    heart: "#fbe6ec",
                  })}
                </div>

                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-600">{currentLetter.theme}</p>
                <h3 className="mt-1 font-display text-xl font-medium leading-snug text-ink-900 sm:text-2xl">
                  {currentLetter.heading}
                </h3>
                <GoldDivider className="my-5" />
                <div className="relative space-y-4 text-sm leading-relaxed text-ink-800 sm:text-base">
                  {currentLetter.body.split("\n\n").map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
                </div>

                {/* Decorative heart line */}
                <div className="mt-6 flex items-center gap-3 text-rose-400/60">
                  <div className="h-0.5 w-8 rounded-full bg-warm-400/50" />
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#e07a9a" opacity="0.7" />
                  </svg>
                  <div className="h-0.5 w-8 rounded-full bg-warm-400/50" />
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-x border-rose-300/30 bg-white/40 px-5 py-4 sm:px-7 sm:py-5">
                <span className="text-[10px] uppercase tracking-[0.18em] text-ink-500">
                  a letter kept for {currentLetter.theme}
                </span>
                <button
                  type="button"
                  onClick={returnToCollection}
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-2 text-xs font-semibold text-cream-50 shadow-[0_10px_24px_-10px_rgba(196,84,120,0.5)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  {content.returnLabel}
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}

        {scene === "complete" ? (
          <motion.div
            key="ow-complete"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.5, ease: "easeOut" }}
            className="mx-auto my-auto max-w-md text-center"
            style={{
              background: "radial-gradient(120% 80% at 50% -10%, #fff5ee 0%, #fde0d6 45%, #f7cdd6 100%)",
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-blush-200/50 blur-3xl"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 bottom-0 h-24 w-24 rounded-full bg-warm-200/50 blur-3xl"
            />
            <HeartBurst bursts={bursts} />

            <p className="font-sans text-xs font-semibold uppercase tracking-[0.24em] text-rose-500 sm:text-sm">all five letters found their moment</p>
            <h3 className="mt-2 font-display text-2xl font-medium leading-snug text-ink-900 sm:text-3xl">
              {content.title}
            </h3>
            <GoldDivider className="my-4" />
            <p className="mx-auto max-w-sm text-sm leading-relaxed text-ink-700">
              You have opened every envelope in this collection. Keep these letters where you can find them again, and let them meet you in the moments they were written for.
            </p>

            <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.18em] text-ink-500">
              <Check className="h-3 w-3 text-rose-400" />
              {openedCount} / {total} {content.openedLabel}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setBookFullscreen(true);
                  setShowBookPopup(true);
                }}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                <Maximize2 className="h-4 w-4" />
                View Glass Rose Book
              </button>
              <button
                type="button"
                onClick={reset}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full border border-rose-400/30 bg-white px-6 py-3 text-sm font-semibold text-rose-600 transition hover:border-rose-400/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
              >
                <ArrowLeft className="h-4 w-4" />
                {content.replayLabel}
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {bookFullscreen ? (
          <motion.div
            key="ow-book-fullscreen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="nocturne-rose-panel fixed inset-0 z-30 flex min-h-dvh w-screen flex-col items-center justify-end overflow-hidden p-5 pb-7 text-center text-cream-50 sm:p-8"
          >
            <GlassRoseBookCanvas prefersReduced={Boolean(prefersReduced)} />
            <div className="absolute inset-x-4 top-4 z-10 flex items-center justify-between sm:inset-x-6">
              <span className="rounded-full border border-blush-200/20 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-blush-100">
                Glass-Cloche Rose
              </span>
              <button
                type="button"
                onClick={() => setBookFullscreen(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-blush-200/30 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream-50 transition hover:bg-black/65"
              >
                <Minimize2 className="h-3 w-3" />
                Exit Full Screen
              </button>
            </div>

            <AnimatePresence>
              {showBookPopup ? (
                <motion.div
                  key="ow-book-bottom-popup"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full max-w-lg rounded-3xl border border-blush-200/25 bg-black/65 px-6 py-5 text-center shadow-2xl backdrop-blur-md"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-blush-200">
                    all five letters found their moment
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-medium text-cream-50 sm:text-3xl">
                    {content.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-blush-100/90">
                    You have opened every envelope in this collection. Keep these letters where you can find them again, and let them meet you in the moments they were written for.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={reset}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/35 bg-white/15 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-white/25"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      {content.replayLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookFullscreen(false)}
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/25 bg-black/40 px-4 py-1.5 text-xs font-medium text-blush-100 transition hover:bg-black/60"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      Back to Letters
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}
