"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { AmbientParticles } from "@/components/design-system/AmbientParticles";
import { GardenBackdrop } from "@/components/garden/GardenBackdrop";
import { GardenChapterNode } from "@/components/garden/GardenChapterNode";
import { GardenChapterShell } from "@/components/garden/GardenChapterShell";
import { GardenFloatingHearts } from "@/components/garden/GardenFloatingHearts";
import { GardenHiddenBloom } from "@/components/garden/GardenHiddenBloom";
import { APP_ROUTES } from "@/lib/auth/constants";
import type {
  GardenChapterNode as ChapterNodeData,
  GardenManifest,
  HiddenDiscovery,
} from "@/lib/garden/types";
import type { StoryContentBundle } from "@/lib/story/types";

interface GardenExperienceProps {
  manifest: GardenManifest;
  storyContent: StoryContentBundle;
  role: "guest" | "owner";
}

// Keyed by chapter slug so guests who only see ready chapters still get the
// hidden bloom in the right place.
const MOBILE_BLOOM_AFTER_SLUG: Record<string, number> = {
  "ten-reasons": 0,
  "photo-puzzle": 1,
  "our-constellation": 2,
  "virtual-gifts": 3,
};

export function GardenExperience({
  manifest,
  storyContent,
  role,
}: GardenExperienceProps) {
  const prefersReduced = useReducedMotion();
  const [arriving, setArriving] = useState(true);
  const [activeChapter, setActiveChapter] = useState<ChapterNodeData | null>(
    null,
  );
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        setArriving(false);
      },
      prefersReduced ? 150 : 850,
    );
    return () => window.clearTimeout(timer);
  }, [prefersReduced]);

  const handleDiscover = useCallback((discovery: HiddenDiscovery) => {
    setDiscoveredIds((prev) =>
      prev.includes(discovery.id) ? prev : [...prev, discovery.id],
    );
  }, []);

  // Guests only see chapters whose content is ready. The owner sees every
  // chapter, marked as a preview or coming soon on the landmark.
  const visibleChapters = useMemo(
    () =>
      role === "owner"
        ? manifest.chapters
        : manifest.chapters.filter(
            (chapter) => chapter.contentStatus === "ready",
          ),
    [manifest.chapters, role],
  );

  const visibleGroupNames = useMemo(
    () => new Set(visibleChapters.map((chapter) => chapter.group)),
    [visibleChapters],
  );

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-cream-50 text-ink-900">
      <AmbientParticles />

      {/* Luminous arrival veil after passing the secret gate */}
      <AnimatePresence>
        {arriving ? (
          <motion.div
            key="garden-arrival-veil"
            aria-hidden="true"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: prefersReduced ? 0.15 : 0.75,
              ease: "easeOut",
            }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[linear-gradient(135deg,#fff8f3_0%,#fde4ec_55%,#f9d0df_100%)]"
          >
            <motion.p
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.04 }}
              transition={{ duration: 0.5 }}
              className="font-script text-3xl text-rose-500 sm:text-4xl"
            >
              Welcome inside...
            </motion.p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {activeChapter ? (
          <GardenChapterShell
            key={`chapter-${activeChapter.slug}`}
            chapter={activeChapter}
            storyContent={storyContent}
            onReturn={() => setActiveChapter(null)}
          />
        ) : (
          <motion.div
            key="garden-meadow"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: prefersReduced ? 0.2 : 0.45 }}
            className="relative z-10 flex flex-1 flex-col justify-between"
          >
            {/* Garden Header */}
            <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8 sm:py-5">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.22em] text-rose-500/85">
                  <Sparkles className="h-3.5 w-3.5 text-rose-400" />
                  A Story Called Us
                </span>
                {role === "owner" ? (
                  <Link
                    href={APP_ROUTES.ownerDashboard}
                    className="rounded-full border border-rose-400/30 bg-white/80 px-3 py-1 text-[11px] font-medium text-rose-600 transition hover:border-rose-400/60"
                  >
                    Owner Preview
                  </Link>
                ) : null}
              </div>

              <div className="flex items-center gap-3">
                <span
                  aria-live="polite"
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/20 bg-white/80 px-3.5 py-1.5 text-xs font-medium text-ink-700"
                >
                  <Sparkles className="h-3 w-3 text-rose-400" />
                  {discoveredIds.length} / {manifest.hiddenDiscoveries.length}{" "}
                  blooms
                </span>
                <LogoutButton
                  scope="guest"
                  label="Lock & Leave"
                  redirectTo={APP_ROUTES.entrance}
                />
              </div>
            </header>

            {/* Garden Greeting */}
            <div className="mx-auto max-w-2xl px-6 pb-4 pt-2 text-center">
              <p className="font-script text-2xl text-rose-500 sm:text-3xl">
                {manifest.greetingEyebrow}
              </p>
              <h1 className="mt-1 font-display text-4xl font-medium tracking-tight text-ink-900 sm:text-5xl">
                {manifest.title}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-ink-700/80 sm:text-sm">
                {manifest.subtitle}
              </p>
            </div>

            {/* Extended S-curve & winding garden canvas */}
            <div className="relative flex-1">
              <GardenBackdrop />
              <GardenFloatingHearts />

              {/* DESKTOP: 15 landmarks along extended organic S-shaped meadow */}
              <main
                aria-label="Enchanted Garden Map"
                className="relative mx-auto hidden w-full max-w-6xl md:block"
                style={{ height: "1850px" }}
              >
                {/* 4 subtle visual grouping whispers along the path */}
                {manifest.groupMarkers
                  .filter((marker) => visibleGroupNames.has(marker.group))
                  .map((marker) => (
                  <div
                    key={marker.group}
                    style={{
                      left: `${marker.desktopPos.xPct}%`,
                      top: `${marker.desktopPos.yPct}%`,
                    }}
                    className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center"
                  >
                    <span className="inline-block rounded-full border border-rose-400/15 bg-cream-50/75 px-4 py-1 font-script text-2xl text-rose-500/85 backdrop-blur-xs">
                      {marker.group}
                    </span>
                  </div>
                ))}

                {visibleChapters.map((chapter, idx) => (
                  <div
                    key={chapter.slug}
                    style={{
                      left: `${chapter.desktopPos.xPct}%`,
                      top: `${chapter.desktopPos.yPct}%`,
                    }}
                    className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
                  >
                    <GardenChapterNode
                      chapter={chapter}
                      onSelect={setActiveChapter}
                      delayIndex={idx}
                      isPreview={
                        role === "owner" && chapter.contentStatus !== "ready"
                      }
                    />
                  </div>
                ))}

                {manifest.hiddenDiscoveries.map((discovery) => (
                  <div
                    key={discovery.id}
                    style={{
                      left: `${discovery.desktopPos.xPct}%`,
                      top: `${discovery.desktopPos.yPct}%`,
                    }}
                    className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                  >
                    <GardenHiddenBloom
                      discovery={discovery}
                      isDiscovered={discoveredIds.includes(discovery.id)}
                      onDiscover={handleDiscover}
                    />
                  </div>
                ))}
              </main>

              {/* MOBILE / ANDROID: 15 landmarks along vertical winding pathway */}
              <main
                aria-label="Enchanted Garden Path"
                className="relative z-10 mx-auto flex w-full max-w-md flex-col gap-6 px-6 py-8 md:hidden"
              >
                {visibleChapters.map((chapter, idx) => {
                  const prevGroup =
                    idx > 0 ? visibleChapters[idx - 1]?.group : null;
                  const showGroupLabel = chapter.group !== prevGroup;

                  const alignClass =
                    chapter.mobileAlign === "left"
                      ? "self-start"
                      : chapter.mobileAlign === "right"
                        ? "self-end"
                        : "self-center";

                  const bloomIdx = MOBILE_BLOOM_AFTER_SLUG[chapter.slug];
                  const hiddenBloom =
                    bloomIdx !== undefined
                      ? manifest.hiddenDiscoveries[bloomIdx]
                      : undefined;

                  return (
                    <div key={chapter.slug} className="flex flex-col gap-5">
                      {showGroupLabel ? (
                        <div className="pt-2 text-center">
                          <span className="inline-block rounded-full border border-rose-400/15 bg-cream-50/80 px-4 py-1 font-script text-2xl text-rose-500/85">
                            {chapter.group}
                          </span>
                        </div>
                      ) : null}

                      <div className={alignClass}>
                        <GardenChapterNode
                          chapter={chapter}
                          onSelect={setActiveChapter}
                          delayIndex={idx}
                          isPreview={
                            role === "owner" &&
                            chapter.contentStatus !== "ready"
                          }
                        />
                      </div>

                      {hiddenBloom ? (
                        <div
                          className={
                            chapter.mobileAlign === "left"
                              ? "self-end pr-4"
                              : "self-start pl-4"
                          }
                        >
                          <GardenHiddenBloom
                            discovery={hiddenBloom}
                            isDiscovered={discoveredIds.includes(hiddenBloom.id)}
                            onDiscover={handleDiscover}
                          />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </main>
            </div>

            <footer className="relative z-10 px-6 py-6 text-center text-xs text-ink-500/75">
              <p className="font-display text-sm italic text-rose-500/80">
                Tap any landmark to open its chapter, or touch a hidden bloom.
              </p>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
