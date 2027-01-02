"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart, Maximize2, Minimize2, Send, Sparkles, Star } from "lucide-react";
import {
  DEFAULT_FUTURE_CHAPTER_CONTENT,
  type FutureChapterContent,
} from "@/lib/owner/planned-chapter-schemas";
import { CodedFlowersCanvas } from "@/components/story/CodedFlowersCanvas";

interface Chapter16PlaceholderProps {
  content?: FutureChapterContent;
  onCompleted?: (chapterSlug: string) => void;
  ownerPreview?: boolean;
}

const CHAPTER_SLUG = "future-chapter";

const FAVOURITE_CHAPTER_OPTIONS = [
  "Our Timeline",
  "Our Photos",
  "Ten Reasons I Love You",
  "The Story of Us Quiz",
  "Garden Treasure Hunt",
  "Our Photo Puzzle",
  "Scratch Cards",
  "Surprise Wheel",
  "Our Constellation",
  "Love Puzzle",
  "Letters for You",
  "Little Gifts for You",
  "Birthday Cake & Candles",
  "Confetti & Fireworks",
  "One Last Birthday Note",
  "Will You Marry Me?",
];

export function Chapter16Placeholder({
  content = DEFAULT_FUTURE_CHAPTER_CONTENT,
  onCompleted,
  ownerPreview = false,
}: Chapter16PlaceholderProps) {
  const prefersReduced = useReducedMotion();
  const [rating, setRating] = useState<number | null>(null);
  const [favoriteChapter, setFavoriteChapter] = useState("");
  const [lovedMost, setLovedMost] = useState("");
  const [suggestions, setSuggestions] = useState("");
  const [personalMessage, setPersonalMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [flowersFullscreen, setFlowersFullscreen] = useState(false);
  const [showFlowersPopup, setShowFlowersPopup] = useState(false);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!submitted) return;
    const openT = window.setTimeout(
      () => setFlowersFullscreen(true),
      prefersReduced ? 150 : 450,
    );
    const popT = window.setTimeout(
      () => setShowFlowersPopup(true),
      prefersReduced ? 250 : 6000,
    );
    return () => {
      window.clearTimeout(openT);
      window.clearTimeout(popT);
    };
  }, [prefersReduced, submitted]);

  useEffect(() => {
    if (!flowersFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFlowersFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [flowersFullscreen]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setErrorMessage(null);

    if (!personalMessage.trim() && !lovedMost.trim() && !suggestions.trim()) {
      setErrorMessage("Please share a thought or personal message before sending.");
      return;
    }

    if (ownerPreview) {
      setSubmitted(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/guest/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          favoriteChapter,
          lovedMost,
          suggestions,
          personalMessage,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setErrorMessage(data?.error ?? "Unable to send your note right now.");
        return;
      }

      setSubmitted(true);
      if (!completedRef.current && onCompleted) {
        completedRef.current = true;
        onCompleted(CHAPTER_SLUG);
      }
    } catch {
      setErrorMessage("Connection error while sending your note. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto my-auto w-full max-w-2xl space-y-6 px-2 py-4">
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: prefersReduced ? 0.2 : 0.55,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="vellum-sheet relative overflow-hidden rounded-[2rem] border border-rose-300/40 p-7 text-center sm:p-10"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-1 rounded-b-full bg-gradient-to-r from-transparent via-rose-300/70 to-transparent"
        />
        <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-rose-500">
          {content.eyebrow}
        </p>
        <h2 className="mt-2 font-display text-3xl font-medium text-ink-900 sm:text-4xl">
          {content.title}
        </h2>
        <div className="rose-hairline mx-auto mt-4 w-24" />
        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-ink-700 sm:text-base">
          {content.description}
        </p>
      </motion.div>

      <AnimatePresence mode="wait">
        {!submitted ? (
          <motion.form
            key="feedback-form"
            onSubmit={handleSubmit}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="vellum-sheet space-y-5 rounded-[2rem] p-6 sm:p-8"
          >
            {/* Optional Star Rating */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-rose-500">
                How did this story feel? (optional)
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((starValue) => {
                  const active = rating !== null && starValue <= rating;
                  return (
                    <button
                      key={starValue}
                      type="button"
                      aria-label={`Rate ${starValue} star${starValue === 1 ? "" : "s"}`}
                      aria-pressed={active}
                      onClick={() =>
                        setRating((prev) => (prev === starValue ? null : starValue))
                      }
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-rose-300/40 bg-white/85 transition hover:border-rose-400"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          active ? "fill-rose-400 text-rose-500" : "text-rose-200"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Favourite Chapter */}
            <div>
              <label
                htmlFor="ch16-favorite-chapter"
                className="block text-xs font-semibold uppercase tracking-[0.16em] text-rose-500"
              >
                Favourite chapter
              </label>
              <select
                id="ch16-favorite-chapter"
                value={favoriteChapter}
                onChange={(e) => setFavoriteChapter(e.target.value)}
                className="mt-2 w-full rounded-2xl border border-rose-300/40 bg-white/90 px-4 py-3 text-sm text-ink-900 focus:border-rose-400 focus:outline-none"
              >
                <option value="">Choose a favourite chapter (optional)</option>
                {FAVOURITE_CHAPTER_OPTIONS.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
            </div>

            {/* What she loved most */}
            <div>
              <label
                htmlFor="ch16-loved-most"
                className="block text-xs font-semibold uppercase tracking-[0.16em] text-rose-500"
              >
                What you loved most
              </label>
              <textarea
                id="ch16-loved-most"
                rows={2}
                value={lovedMost}
                onChange={(e) => setLovedMost(e.target.value)}
                placeholder="A moment, detail, or surprise that made you smile…"
                className="mt-2 w-full rounded-2xl border border-rose-300/40 bg-white/90 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-rose-400 focus:outline-none"
              />
            </div>

            {/* Suggestions & improvements */}
            <div>
              <label
                htmlFor="ch16-suggestions"
                className="block text-xs font-semibold uppercase tracking-[0.16em] text-rose-500"
              >
                Suggestions &amp; anything we can make sweeter
              </label>
              <textarea
                id="ch16-suggestions"
                rows={2}
                value={suggestions}
                onChange={(e) => setSuggestions(e.target.value)}
                placeholder="Any little wish or idea for next time…"
                className="mt-2 w-full rounded-2xl border border-rose-300/40 bg-white/90 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-rose-400 focus:outline-none"
              />
            </div>

            {/* Personal message */}
            <div>
              <label
                htmlFor="ch16-personal-message"
                className="block text-xs font-semibold uppercase tracking-[0.16em] text-rose-500"
              >
                A little note for us
              </label>
              <textarea
                id="ch16-personal-message"
                rows={3}
                value={personalMessage}
                onChange={(e) => setPersonalMessage(e.target.value)}
                placeholder="Write anything on your heart…"
                className="mt-2 w-full rounded-2xl border border-rose-300/40 bg-white/90 px-4 py-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-rose-400 focus:outline-none"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-ink-500">
                <span>Private to the two of us</span>
                <span>
                  {personalMessage.trim()
                    ? `${personalMessage.trim().split(/\s+/).length} words`
                    : "Write freely"}
                </span>
              </div>
            </div>

            {errorMessage ? (
              <p
                role="alert"
                className="rounded-xl border border-rose-400/40 bg-rose-50 px-4 py-2.5 text-xs text-rose-700"
              >
                {errorMessage}
              </p>
            ) : null}

            <div className="pt-1 text-center">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-8 py-3 text-sm font-semibold text-cream-50 shadow-[0_14px_34px_-10px_rgba(196,84,120,0.45)] transition hover:brightness-105 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting ? "Sending your note…" : "Send Our Note"}
              </button>
              {ownerPreview ? (
                <p className="mt-2 text-[11px] text-ink-500">
                  Owner Preview mode — submitting previews the thank-you finale without saving test feedback.
                </p>
              ) : null}
            </div>
          </motion.form>
        ) : (
          <motion.div
            key="feedback-thanks"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="silk-panel mx-auto max-w-lg rounded-[1.75rem] p-7 text-center"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-rose-400/30 bg-cream-50 text-rose-500">
              <Heart className="h-6 w-6 fill-rose-400" />
            </div>
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rose-500">
              {content.completedEyebrow ?? "thank you"}
            </p>
            <h3 className="mt-1.5 font-display text-2xl font-medium text-ink-900">
              {content.completedTitle ?? "Your note is safely kept."}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-700">
              {content.completedLine ??
                "Thank you for sharing what stayed with your heart."}
            </p>
            <button
              type="button"
              onClick={() => {
                setFlowersFullscreen(true);
                setShowFlowersPopup(true);
              }}
              className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-2 text-xs font-semibold text-cream-50 shadow-sm transition hover:brightness-105"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              View Coded Flowers Finale
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {flowersFullscreen ? (
          <motion.div
            key="coded-flowers-fullscreen"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="nocturne-rose-panel fixed inset-0 z-30 flex min-h-dvh w-screen flex-col items-center justify-end overflow-hidden p-5 pb-7 text-center text-cream-50 sm:p-8"
          >
            <CodedFlowersCanvas prefersReduced={Boolean(prefersReduced)} />
            <div className="absolute inset-x-4 top-4 z-10 flex items-center justify-between sm:inset-x-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blush-200/20 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-blush-100">
                <Sparkles className="h-3 w-3" />
                Coded Flowers
              </span>
              <button
                type="button"
                onClick={() => setFlowersFullscreen(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-blush-200/30 bg-black/45 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-cream-50 transition hover:bg-black/65"
              >
                <Minimize2 className="h-3 w-3" />
                Exit Full Screen
              </button>
            </div>

            <AnimatePresence>
              {showFlowersPopup ? (
                <motion.div
                  key="coded-flowers-bottom-popup"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: prefersReduced ? 0.2 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full max-w-lg rounded-3xl border border-blush-200/25 bg-black/65 px-6 py-5 text-center shadow-2xl backdrop-blur-md"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-blush-200">
                    {content.completedEyebrow ?? "thank you"}
                  </p>
                  <h3 className="mt-1.5 font-display text-2xl font-medium text-cream-50 sm:text-3xl">
                    {content.completedTitle ?? "Your note is safely kept."}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-blush-100/90">
                    {content.completedLine ??
                      "Thank you for sharing what stayed with your heart."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setFlowersFullscreen(false)}
                    className="mt-4 inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-blush-200/35 bg-white/15 px-4 py-1.5 text-xs font-medium text-cream-50 transition hover:bg-white/25"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    Back to Note
                  </button>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
