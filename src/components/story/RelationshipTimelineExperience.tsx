"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarHeart, Image as ImageIcon, RotateCcw, Sparkles } from "lucide-react";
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
  const [activeIndex, setActiveIndex] = useState(0);

  const completedRef = useRef(false);
  const milestoneRefs = useRef<(HTMLElement | null)[]>([]);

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

  const scrollToMilestone = (idx: number) => {
    setActiveIndex(idx);
    const el = milestoneRefs.current[idx];
    if (el) {
      el.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        block: "center",
      });
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-3xl py-4">
      {/* Evolving atmospheric backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 inset-y-0 -z-10 rounded-[2.5rem] transition-colors duration-700"
        style={{
          background:
            activeIndex >= Math.floor(displayItems.length / 2)
              ? "radial-gradient(ellipse at 50% 25%, rgba(250,208,223,0.34), transparent 65%), radial-gradient(ellipse at 50% 85%, rgba(251,224,204,0.38), transparent 65%)"
              : "radial-gradient(ellipse at 50% 20%, rgba(255,245,238,0.65), transparent 68%), radial-gradient(ellipse at 50% 80%, rgba(250,208,223,0.22), transparent 68%)",
        }}
      />

      {/* Editorial Chronicle Bookplate & Interactive Milestone Scrubber */}
      <div className="relative z-10 mb-8 flex flex-col items-center gap-3">
        <div className="vellum-sheet inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-600">
          <CalendarHeart className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
          <span>Chronicle · {displayItems.length} Milestones</span>
        </div>
        {displayItems.length > 1 ? (
          <nav
            aria-label="Milestone jump navigation"
            className="flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-rose-300/35 bg-white/80 px-3 py-1.5 shadow-sm backdrop-blur-sm"
          >
            {displayItems.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => scrollToMilestone(idx)}
                className={`min-h-[30px] cursor-pointer rounded-full px-2.5 text-[11px] font-medium transition ${
                  activeIndex === idx
                    ? "bg-rose-500 text-cream-50 shadow-sm"
                    : "text-ink-600 hover:bg-blush-100/80 hover:text-rose-600"
                }`}
              >
                {String(idx + 1).padStart(2, "0")}
              </button>
            ))}
          </nav>
        ) : null}
      </div>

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
              ref={(el) => {
                milestoneRefs.current[idx] = el;
                if (idx === lastPublishedIndex) {
                  lastPublishedRef.current = el;
                }
              }}
              onViewportEnter={() => setActiveIndex(idx)}
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.985 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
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

              <div className="vellum-sheet relative rounded-[1.5rem] p-5 transition-shadow duration-300 hover:shadow-[0_28px_60px_-24px_rgba(159,59,92,0.28)] sm:p-7">
                <div
                  className={`flex flex-wrap items-center gap-2.5 text-xs font-medium uppercase tracking-[0.18em] text-rose-500 ${
                    isEven ? "md:justify-end" : "md:justify-start"
                  }`}
                >
                  <span className="rounded-md border border-warm-300/55 bg-warm-200/45 px-2.5 py-0.5 font-display text-xs font-semibold tracking-[0.16em] text-rose-600">
                    Folio {String(idx + 1).padStart(2, "0")}
                  </span>
                  <CalendarHeart className="h-3.5 w-3.5" />
                  <span>{item.eventDate}</span>
                </div>

                <h2 className="mt-3 font-display text-2xl font-medium tracking-tight text-ink-900 sm:text-[2rem]">
                  {item.title}
                </h2>

                {item.imageUrl ? (
                  <div className="mt-4 overflow-hidden rounded-xl border border-warm-300/45 bg-cream-50 p-2.5 pb-3.5 shadow-[0_16px_34px_-18px_rgba(120,45,70,0.3)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full rounded-lg object-cover transition-transform duration-700 ease-out hover:scale-[1.02]"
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

      {/* End-of-stem romantic closing reflection */}
      <div className="relative mt-10 flex flex-col items-center gap-3">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-4 h-16 w-64 rounded-full bg-[radial-gradient(circle,rgba(250,208,223,0.45)_0%,transparent_72%)]"
        />
        <div className="relative inline-flex items-center gap-2 rounded-full border border-rose-400/25 bg-cream-50/95 px-5 py-2 text-xs font-medium text-rose-600 shadow-[0_10px_24px_-12px_rgba(159,59,92,0.25)]">
          <Sparkles className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
          <span>
            {lastPublishedIndex >= 0
              ? "Every milestone saved — return to the garden for your next chapter"
              : "More milestones will bloom here soon"}
          </span>
        </div>
        {displayItems.length > 1 ? (
          <button
            type="button"
            onClick={() => scrollToMilestone(0)}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-300/35 bg-white/80 px-4 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Walk from Milestone 01
          </button>
        ) : null}
      </div>
    </div>
  );
}
