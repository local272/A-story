"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Compass, Heart, Sparkles } from "lucide-react";
import {
  DEFAULT_FUTURE_CHAPTER_CONTENT,
  type FutureChapterContent,
} from "@/lib/owner/planned-chapter-schemas";

interface Chapter16PlaceholderProps {
  content?: FutureChapterContent;
  onCompleted?: (chapterSlug: string) => void;
}

const CHAPTER_SLUG = "future-chapter";

export function Chapter16Placeholder({
  content = DEFAULT_FUTURE_CHAPTER_CONTENT,
  onCompleted,
}: Chapter16PlaceholderProps) {
  const prefersReduced = useReducedMotion();
  const sections =
    content.sections && content.sections.length > 0
      ? content.sections
      : DEFAULT_FUTURE_CHAPTER_CONTENT.sections ?? [];
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const completedRef = useRef(false);

  const allOpened = sections.length > 0 && openedIds.length === sections.length;

  useEffect(() => {
    if (allOpened && !completedRef.current && onCompleted) {
      completedRef.current = true;
      onCompleted(CHAPTER_SLUG);
    }
  }, [allOpened, onCompleted]);

  const openSection = (id: string) => {
    setOpenedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  return (
    <div className="mx-auto my-auto w-full max-w-3xl space-y-6 px-2 py-4">
      <motion.div
        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: prefersReduced ? 0.2 : 0.55,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="silk-panel relative overflow-hidden rounded-[2rem] p-7 text-center sm:p-10"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/2 h-44 w-60 -translate-x-1/2 rounded-full bg-blush-200/55 blur-3xl"
        />

        <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-rose-400/25 bg-cream-50/90 shadow-[0_14px_30px_-16px_rgba(159,59,92,0.25)]">
          <Compass className="h-6 w-6 text-rose-500" />
        </div>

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

        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-cream-50/90 px-4 py-1.5 text-xs font-medium text-rose-600 shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-rose-400" />
          {content.badgeLabel} · {openedIds.length}/{sections.length} opened
        </div>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-3">
        {sections.map((section, idx) => {
          const isOpen = openedIds.includes(section.id);
          return (
            <motion.button
              key={section.id}
              type="button"
              onClick={() => openSection(section.id)}
              aria-expanded={isOpen}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReduced ? 0.15 : 0.4,
                delay: prefersReduced ? 0 : idx * 0.08,
              }}
              className={`relative flex min-h-[175px] cursor-pointer flex-col justify-between rounded-[1.5rem] border p-5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
                isOpen
                  ? "border-rose-400/40 bg-white/95 shadow-[0_16px_36px_-20px_rgba(159,59,92,0.3)]"
                  : "border-rose-300/35 bg-gradient-to-b from-cream-50 to-blush-100/80 hover:border-rose-400/55"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-blush-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-600">
                  {section.horizon}
                </span>
                {isOpen ? (
                  <Heart className="h-4 w-4 fill-rose-400 text-rose-400" />
                ) : (
                  <Sparkles className="h-4 w-4 text-rose-400" />
                )}
              </div>

              {isOpen ? (
                <div className="mt-3 space-y-1.5">
                  <h3 className="font-display text-lg font-medium text-ink-900">
                    {section.heading}
                  </h3>
                  <p className="text-xs leading-relaxed text-ink-700">
                    {section.note}
                  </p>
                </div>
              ) : (
                <div className="my-auto py-4 text-center">
                  <p className="font-display text-lg font-medium text-ink-900">
                    {section.heading}
                  </p>
                  <p className="mt-1 text-xs text-rose-500">Tap to read ahead</p>
                </div>
              )}
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence>
        {allOpened ? (
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="silk-panel mx-auto max-w-lg rounded-[1.75rem] p-6 text-center"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rose-500">
              {content.completedEyebrow ?? "looking ahead"}
            </p>
            <h3 className="mt-1.5 font-display text-2xl font-medium text-ink-900">
              {content.completedTitle ?? "Every tomorrow begins with us."}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-700">
              {content.completedLine ??
                "Whatever waits beyond this page, I want to walk into every season with you."}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
