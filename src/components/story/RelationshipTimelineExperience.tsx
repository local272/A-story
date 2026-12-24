"use client";

import { useEffect, useMemo, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarHeart, Image as ImageIcon, Sparkles } from "lucide-react";
import type { TimelineEventItem } from "@/lib/story/types";

const CHAPTER_SLUG = "relationship-timeline";

const PLACEHOLDER_TIMELINE: TimelineEventItem[] = [
  {
    id: "ph-timeline-1",
    title: "Our first milestone",
    eventDate: "Date to come",
    description: "Your milestones will appear here soon.",
    imagePath: null,
    imageUrl: null,
    sortOrder: 1,
    isPublished: false,
    isPlaceholder: true,
  },
  {
    id: "ph-timeline-2",
    title: "Another milestone",
    eventDate: "Date to come",
    description: "Another milestone will appear here soon.",
    imagePath: null,
    imageUrl: null,
    sortOrder: 2,
    isPublished: false,
    isPlaceholder: true,
  },
  {
    id: "ph-timeline-3",
    title: "One more milestone",
    eventDate: "Date to come",
    description: "More milestones will appear here soon.",
    imagePath: null,
    imageUrl: null,
    sortOrder: 3,
    isPublished: false,
    isPlaceholder: true,
  },
];

interface RelationshipTimelineExperienceProps {
  items: TimelineEventItem[];
  onCompleted?: (chapterSlug: string) => void;
}

export function RelationshipTimelineExperience({
  items,
  onCompleted,
}: RelationshipTimelineExperienceProps) {
  const prefersReduced = useReducedMotion();
  const displayItems = items.length > 0 ? items : PLACEHOLDER_TIMELINE;

  const completedRef = useRef(false);

  const lastPublishedIndex = useMemo(() => {
    let index = -1;
    displayItems.forEach((item, idx) => {
      if (item.isPublished && !item.isPlaceholder) {
        index = idx;
      }
    });
    return index;
  }, [displayItems]);

  const lastPublishedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (lastPublishedIndex < 0 || !onCompleted) return;
    const node = lastPublishedRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !completedRef.current) {
            completedRef.current = true;
            onCompleted(CHAPTER_SLUG);
          }
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [lastPublishedIndex, onCompleted]);

  return (
    <div className="relative mx-auto w-full max-w-3xl py-4">
      {/* Organic central connecting stem */}
      <motion.div
        aria-hidden="true"
        initial={prefersReduced ? false : { scaleY: 0, opacity: 0.4 }}
        whileInView={{ scaleY: 1, opacity: 1 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{
          duration: prefersReduced ? 0 : 0.85,
          ease: [0.22, 1, 0.36, 1],
        }}
        style={{ transformOrigin: "top" }}
        className="absolute bottom-6 left-5 top-6 w-0.5 rounded-full bg-gradient-to-b from-blush-200 via-rose-400/55 to-warm-200 md:left-1/2 md:-translate-x-1/2"
      />

      <div className="space-y-10">
        {displayItems.map((item, idx) => {
          const isEven = idx % 2 === 0;

          return (
            <motion.article
              key={item.id}
              ref={idx === lastPublishedIndex ? lastPublishedRef : undefined}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{
                duration: prefersReduced ? 0.2 : 0.55,
                delay: prefersReduced ? 0 : Math.min(idx * 0.08, 0.25),
                ease: [0.22, 1, 0.36, 1],
              }}
              className={`relative flex flex-col pl-12 md:w-1/2 md:pl-0 ${
                isEven
                  ? "md:pr-10 md:text-right"
                  : "md:ml-auto md:pl-10 md:text-left"
              }`}
            >
              {/* Glowing botanical node on the stem */}
              <span
                aria-hidden="true"
                className={`absolute left-3 top-6 flex h-5 w-5 items-center justify-center rounded-full border-2 border-rose-400 bg-cream-50 shadow-[0_0_16px_rgba(224,122,154,0.45)] md:top-6 ${
                  isEven
                    ? "md:left-auto md:-right-2.5"
                    : "md:-left-2.5"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-rose-400" />
              </span>

              <div className="relative rounded-3xl border border-rose-400/25 bg-[#fffcf8]/95 p-5 shadow-[0_18px_38px_-18px_rgba(159,59,92,0.24)] sm:p-6">
                <div
                  className={`flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-rose-500 ${
                    isEven ? "md:justify-end" : "md:justify-start"
                  }`}
                >
                  <span className="rounded-full border border-rose-300/35 bg-blush-50/80 px-2.5 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-rose-600">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <CalendarHeart className="h-3.5 w-3.5" />
                  <span>{item.eventDate}</span>
                </div>

                <h2 className="mt-2.5 font-display text-2xl font-semibold text-ink-900 sm:text-3xl">
                  {item.title}
                </h2>

                {item.imageUrl ? (
                  <div className="mt-4 overflow-hidden rounded-2xl border border-rose-300/35 bg-[#fffaf4] p-2 pb-3 shadow-[0_14px_30px_-16px_rgba(120,45,70,0.28)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full rounded-xl object-cover transition-transform duration-700 ease-out hover:scale-[1.02]"
                    />
                  </div>
                ) : item.isPlaceholder ? (
                  <div className="mt-4 flex aspect-[16/9] flex-col items-center justify-center rounded-2xl border border-dashed border-rose-400/30 bg-cream-50/75 text-ink-500">
                    <ImageIcon className="mb-1.5 h-5 w-5 text-rose-400/70" />
                    <span className="text-[11px] uppercase tracking-[0.16em]">
                      A photo from this milestone will appear here soon.
                    </span>
                  </div>
                ) : null}

                {item.description ? (
                  <p className="mt-3.5 text-sm leading-relaxed text-ink-700">
                    {item.description}
                  </p>
                ) : null}
              </div>
            </motion.article>
          );
        })}
      </div>

      {/* End-of-stem romantic closing bloom */}
      <div className="relative mt-10 flex justify-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-4 h-16 w-64 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.45)_0%,transparent_72%)]"
        />
        <svg
          aria-hidden="true"
          width="16"
          height="20"
          viewBox="0 0 20 25"
          fill="none"
          className={`pointer-events-none mr-2 self-center opacity-75 ${
            prefersReduced ? "" : "ambient-drift"
          }`}
          style={{
            ["--drift-duration" as string]: "9s",
            ["--drift-x" as string]: "-6px",
            ["--drift-rot" as string]: "-18deg",
          }}
        >
          <path
            d="M10 1C15 5 18.5 11.5 16.5 18C14.8 23 10 24 10 24C10 24 5.2 23 3.5 18C1.5 11.5 5 5 10 1Z"
            fill="rgba(243, 173, 197, 0.72)"
          />
        </svg>
        <div className="relative inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-cream-50/95 px-5 py-2 text-xs font-medium text-rose-600 shadow-[0_10px_24px_-12px_rgba(159,59,92,0.25)]">
          <Sparkles className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
          <span>
            {lastPublishedIndex >= 0
              ? "Every milestone saved — return to the garden for your next chapter"
              : "More milestones will bloom here soon"}
          </span>
        </div>
        <svg
          aria-hidden="true"
          width="14"
          height="18"
          viewBox="0 0 20 25"
          fill="none"
          className={`pointer-events-none ml-2 self-center opacity-70 ${
            prefersReduced ? "" : "ambient-drift"
          }`}
          style={{
            ["--drift-duration" as string]: "10.5s",
            ["--drift-delay" as string]: "1.2s",
            ["--drift-x" as string]: "6px",
            ["--drift-rot" as string]: "16deg",
          }}
        >
          <path
            d="M10 1C15 5 18.5 11.5 16.5 18C14.8 23 10 24 10 24C10 24 5.2 23 3.5 18C1.5 11.5 5 5 10 1Z"
            fill="rgba(240, 185, 150, 0.72)"
          />
        </svg>
      </div>
    </div>
  );
}
