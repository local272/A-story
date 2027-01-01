"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
} from "framer-motion";
import { Sparkles } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { AmbientParticles } from "@/components/design-system/AmbientParticles";
import { GardenBackdrop } from "@/components/garden/GardenBackdrop";
import { GardenChapterNode } from "@/components/garden/GardenChapterNode";
import { GardenChapterShell } from "@/components/garden/GardenChapterShell";
import { GardenFloatingHearts } from "@/components/garden/GardenFloatingHearts";
import { GardenHiddenBloom } from "@/components/garden/GardenHiddenBloom";

import {
  APP_ROUTES,
  BIRTHDAY_PATH_INTENT_STORAGE_KEY,
} from "@/lib/auth/constants";
import type {
  GardenChapterNode as ChapterNodeData,
  GardenManifest,
  HiddenDiscovery,
} from "@/lib/garden/types";
import {
  CHAPTER_13_SLUG,
  applyChapter13SpecialSkip,
  completeChapter,
  getGuestProgressionSnapshot,
  getServerGuestProgressionSnapshot,
  getUnlockedGuestChapters,
  readGuestProgression,
  recordViewedReason,
  saveGuestProgression,
  subscribeGuestProgression,
} from "@/lib/garden/progression";
import {
  resolveGlobalDesignPresentation,
  type ChapterDesignMetadata,
  type GlobalDesignSettings,
} from "@/lib/owner/design-tokens";
import type { StoryContentBundle } from "@/lib/story/types";

interface GardenExperienceProps {
  manifest: GardenManifest;
  storyContent: StoryContentBundle;
  role: "guest" | "owner";
  chapter13CapabilityAvailable?: boolean;
  globalDesign?: GlobalDesignSettings;
  chapterDesignMap?: Record<string, ChapterDesignMetadata>;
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
  chapter13CapabilityAvailable = false,
  globalDesign,
  chapterDesignMap,
}: GardenExperienceProps) {
  const globalPresentation = useMemo(
    () => resolveGlobalDesignPresentation(globalDesign),
    [globalDesign],
  );
  const systemPrefersReduced = useReducedMotion();
  const prefersReduced = systemPrefersReduced || globalPresentation.reducedMotion === true;
  const [arriving, setArriving] = useState(true);
  const [showReturnToCupid, setShowReturnToCupid] = useState(false);

  useEffect(() => {
    if (!showReturnToCupid) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowReturnToCupid(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showReturnToCupid]);
  const [activeChapter, setActiveChapter] = useState<ChapterNodeData | null>(
    null,
  );
  const [autoOpenChapter13, setAutoOpenChapter13] = useState(false);
  const autoOpenChapter13HandledRef = useRef(false);
  const [entryCurtain, setEntryCurtain] = useState<"idle" | "black" | "emerge">(
    "idle",
  );
  const curtainTimersRef = useRef<number[]>([]);
  const clearCurtainTimers = useCallback(() => {
    for (const id of curtainTimersRef.current) {
      window.clearTimeout(id);
    }
    curtainTimersRef.current = [];
  }, []);
  useEffect(() => () => clearCurtainTimers(), [clearCurtainTimers]);

  useEffect(() => {
    const onPopState = () => {
      clearCurtainTimers();
      setEntryCurtain("idle");
      setActiveChapter(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [clearCurtainTimers]);

  const unlockedSlugsRef = useRef<Set<string>>(new Set());

  const handleOpenChapter = useCallback(
    (chapter: ChapterNodeData, options?: { immediate?: boolean }) => {
      if (role === "guest" && !unlockedSlugsRef.current.has(chapter.slug)) {
        return;
      }
      clearCurtainTimers();
      if (typeof window !== "undefined") {
        window.history.pushState({ chapter: chapter.slug }, "");
      }
      const reduced =
        Boolean(prefersReduced) ||
        (typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      if (reduced || options?.immediate) {
        setEntryCurtain("idle");
        setActiveChapter(chapter);
        return;
      }

      setEntryCurtain("black");
      const tSwap = window.setTimeout(() => {
        setActiveChapter(chapter);
        setEntryCurtain("emerge");
      }, 560);
      const tSettle = window.setTimeout(() => {
        setEntryCurtain("idle");
      }, 1150);
      curtainTimersRef.current = [tSwap, tSettle];
    },
    [clearCurtainTimers, prefersReduced, role],
  );
  const [discoveredIds, setDiscoveredIds] = useState<string[]>([]);
  const guestProgression = useSyncExternalStore(
    subscribeGuestProgression,
    getGuestProgressionSnapshot,
    getServerGuestProgressionSnapshot,
  );

  const [capabilityAvailable, setCapabilityAvailable] = useState(
    chapter13CapabilityAvailable,
  );
  const [capabilityActivated, setCapabilityActivated] = useState(
    !chapter13CapabilityAvailable,
  );
  const [isPathBRedirecting, setIsPathBRedirecting] = useState(
    role === "guest" && chapter13CapabilityAvailable,
  );
  const [capabilityError, setCapabilityError] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    if (chapter13CapabilityAvailable) return null;
    try {
      const raw = window.sessionStorage.getItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
      if (!raw) return null;
      const expiry = Number(raw);
      if (!Number.isFinite(expiry) || expiry < Date.now()) {
        window.sessionStorage.removeItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
        return null;
      }
      window.sessionStorage.removeItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
      return "Your birthday surprise access is missing or expired. Please return to the entrance and choose the birthday surprise again.";
    } catch {
      return null;
    }
  });
  const [capabilityRetry, setCapabilityRetry] = useState(0);
  const activationInFlightRef = useRef(false);
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        setArriving(false);
      },
      prefersReduced ? 150 : 850,
    );
    return () => window.clearTimeout(timer);
  }, [prefersReduced]);

  // The Two-Path Entrance capability is validated by /garden. Apply the
  // Chapter 13 special skip, persist it, and only then consume the capability.
  useEffect(() => {
    if (role !== "guest" || !capabilityAvailable) return;

    const applyAndActivate = async () => {
      if (activationInFlightRef.current) return;
      activationInFlightRef.current = true;
      setCapabilityError(null);

      try {
        const persistedBefore = readGuestProgression();
        const next = applyChapter13SpecialSkip(persistedBefore, CHAPTER_13_SLUG);
        const persisted =
          next !== persistedBefore
            ? saveGuestProgression(next)
            : persistedBefore.chapter13SpecialSkip
              ? true
              : saveGuestProgression(persistedBefore);

        if (!persisted) {
          if (isMountedRef.current) {
            setIsPathBRedirecting(false);
            setCapabilityError(
              "Could not save your birthday surprise. Please try again.",
            );
          }
          return;
        }

        const response = await fetch("/api/entrance/birthday-path/activate", {
          method: "POST",
        });
        const data = (await response.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;

        if (response.ok && data?.ok) {
          if (isMountedRef.current) {
            setCapabilityActivated(true);
            setCapabilityAvailable(false);
            setCapabilityError(null);
            autoOpenChapter13HandledRef.current = false;
            setAutoOpenChapter13(true);
            try {
              window.sessionStorage.removeItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
            } catch {
              // Ignore storage errors.
            }
          }
        } else if (response.status === 410 || response.status === 400 || response.status === 401) {
          if (isMountedRef.current) {
            // Roll back the persisted skip if activation could not complete.
            const current = readGuestProgression();
            if (current.chapter13SpecialSkip) {
              saveGuestProgression({
                ...current,
                chapter13SpecialSkip: false,
              });
            }
            setCapabilityActivated(false);
            setCapabilityAvailable(false);
            setIsPathBRedirecting(false);
            setCapabilityError(
              "Your birthday surprise access is missing or expired. Please return to the entrance and choose the birthday surprise again.",
            );
            try {
              window.sessionStorage.removeItem(BIRTHDAY_PATH_INTENT_STORAGE_KEY);
            } catch {
              // Ignore storage errors.
            }
          }
        } else {
          if (isMountedRef.current) {
            setIsPathBRedirecting(false);
            setCapabilityError(
              "Could not finish opening your birthday surprise. Please try again.",
            );
          }
        }
      } catch {
        if (isMountedRef.current) {
          setIsPathBRedirecting(false);
          setCapabilityError(
            "Could not finish opening your birthday surprise. Please try again.",
          );
        }
      } finally {
        activationInFlightRef.current = false;
      }
    };

    void applyAndActivate();
  }, [role, capabilityAvailable, capabilityRetry]);

  const handleRetryCapability = useCallback(() => {
    if (role !== "guest" || !capabilityAvailable) return;
    setCapabilityError(null);
    setIsPathBRedirecting(true);
    setCapabilityRetry((value) => value + 1);
  }, [role, capabilityAvailable]);

  const handleDiscover = useCallback((discovery: HiddenDiscovery) => {
    setDiscoveredIds((prev) =>
      prev.includes(discovery.id) ? prev : [...prev, discovery.id],
    );
  }, []);

  // Guests see only ready chapters that are unlocked by sequential progress,
  // plus Chapter 13 only when the special skip has been applied. The owner
  // still sees every chapter as a preview and never changes guest progress.
  const effectiveGuestProgression = useMemo(
    () =>
      role === "guest"
        ? {
            ...guestProgression,
            chapter13SpecialSkip:
              guestProgression.chapter13SpecialSkip ||
              (capabilityAvailable && capabilityActivated),
          }
        : guestProgression,
    [capabilityAvailable, capabilityActivated, guestProgression, role],
  );

  // All chapters render as landmarks along the path. Locked state is derived
  // per chapter below; progression rules are unchanged.
  const pathChapters = useMemo(
    () => [...manifest.chapters].sort((a, b) => a.order - b.order),
    [manifest.chapters],
  );

  const unlockedSlugs = useMemo(
    () =>
      role === "owner"
        ? new Set(manifest.chapters.map((chapter) => chapter.slug))
        : getUnlockedGuestChapters(manifest, effectiveGuestProgression),
    [effectiveGuestProgression, manifest, role],
  );

  useEffect(() => {
    unlockedSlugsRef.current = unlockedSlugs;
  }, [unlockedSlugs]);

  // Path B opens Chapter 13 directly, but only after the server has
  // confirmed capability activation and guest progression includes it.
  useEffect(() => {
    if (!autoOpenChapter13 || autoOpenChapter13HandledRef.current) return;
    if (role !== "guest" || !unlockedSlugs.has(CHAPTER_13_SLUG)) return;

    const chapter13 = pathChapters.find(
      (chapter) =>
        chapter.slug === CHAPTER_13_SLUG && chapter.contentStatus === "ready",
    );
    if (!chapter13) {
      const timer = window.setTimeout(() => {
        autoOpenChapter13HandledRef.current = true;
        setIsPathBRedirecting(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      autoOpenChapter13HandledRef.current = true;
      handleOpenChapter(chapter13, { immediate: true });
      setIsPathBRedirecting(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    autoOpenChapter13,
    handleOpenChapter,
    pathChapters,
    role,
    unlockedSlugs,
  ]);

  const completedSlugs = useMemo(
    () =>
      role === "guest"
        ? new Set(guestProgression.completedChapterSlugs)
        : new Set<string>(),
    [guestProgression.completedChapterSlugs, role],
  );

  // Highlight only the next genuinely unlocked, uncompleted sequential chapter.
  // Chapter 13 special access is excluded from sequential progression.
  const nextSequentialSlug = useMemo(() => {
    if (role !== "guest") return null;
    const nextChapter = pathChapters.find(
      (chapter) =>
        chapter.contentStatus === "ready" &&
        chapter.slug !== CHAPTER_13_SLUG &&
        unlockedSlugs.has(chapter.slug) &&
        !completedSlugs.has(chapter.slug),
    );
    return nextChapter?.slug ?? null;
  }, [completedSlugs, pathChapters, role, unlockedSlugs]);

  const handleChapterReturn = useCallback(
    () => {
      // Return now only closes the chapter. It does not mark the chapter
      // completed for guests. Completion comes only from each chapter's own
      // completion event.
      clearCurtainTimers();
      setEntryCurtain("idle");
      setActiveChapter(null);
    },
    [clearCurtainTimers],
  );

  const handleReturnToCupidConfirm = useCallback(() => {
    setShowReturnToCupid(false);
    // A full navigation guarantees the entrance restarts at the Cupid intro.
    // Guest progression stays in localStorage and is not cleared.
    window.location.assign(APP_ROUTES.entrance);
  }, []);

  const handleChapterCompleted = useCallback(
    (chapterSlug: string) => {
      // Only a real guest completion event is recorded. Owner preview never
      // writes to the live guest progression store.
      if (role !== "guest") return false;
      const current = getGuestProgressionSnapshot();
      const next = completeChapter(current, chapterSlug);
      if (next === current) return true;
      return saveGuestProgression(next);
    },
    [role],
  );

  const handleReasonViewed = useCallback(
    (reasonNumber: number) => {
      // Owner preview never writes viewed-reason history to guest progression.
      if (role !== "guest") return;
      const current = getGuestProgressionSnapshot();
      const next = recordViewedReason(current, reasonNumber);
      if (next === current) return;
      saveGuestProgression(next);
    },
    [role],
  );

  const visibleGroupNames = useMemo(
    () => new Set(pathChapters.map((chapter) => chapter.group)),
    [pathChapters],
  );

  const innerContent = (
    <div
      className="relative flex min-h-dvh flex-col overflow-x-hidden bg-cream-50 text-ink-900"
      style={globalPresentation.styleVars as CSSProperties}
      {...globalPresentation.dataAttributes}
    >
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
              className="font-display text-3xl font-medium text-rose-500 sm:text-4xl"
            >
              Welcome inside...
            </motion.p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Unified 4-stage cinematic chapter-entry transition */}
      <AnimatePresence>
        {entryCurtain !== "idle" && !prefersReduced ? (
          <motion.div
            key="chapter-entry-curtain"
            aria-hidden="true"
            data-entry-stage={entryCurtain}
            initial={{ opacity: 0 }}
            animate={{ opacity: entryCurtain === "black" ? 1 : 0 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: entryCurtain === "black" ? 0.22 : 0.48,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="pointer-events-none fixed inset-0 z-50 overflow-hidden bg-[#0d060a]"
          >
            {entryCurtain === "emerge" ? (
              <div className="relative flex h-full w-full items-center justify-center">
                <motion.span
                  initial={{ scale: 0.5, opacity: 0.85 }}
                  animate={{ scale: 2.2, opacity: 0 }}
                  transition={{ duration: 0.52, ease: "easeOut" }}
                  className="h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(243,173,197,0.65)_0%,rgba(251,224,204,0.32)_52%,transparent_75%)]"
                />
                {[
                  { id: "c1", x: -46, y: -32, rot: -20 },
                  { id: "c2", x: 52, y: -24, rot: 22 },
                  { id: "c3", x: -24, y: 42, rot: -14 },
                  { id: "c4", x: 38, y: 36, rot: 18 },
                ].map((petal) => (
                  <motion.svg
                    key={petal.id}
                    width="12"
                    height="15"
                    viewBox="0 0 20 25"
                    fill="none"
                    initial={{ x: 0, y: 0, opacity: 0.9, scale: 0.7 }}
                    animate={{
                      x: petal.x,
                      y: petal.y - 18,
                      opacity: 0,
                      scale: 1,
                      rotate: petal.rot,
                    }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="absolute"
                  >
                    <path
                      d="M10 1C15 5 18.5 11.5 16.5 18C14.8 23 10 24 10 24C10 24 5.2 23 3.5 18C1.5 11.5 5 5 10 1Z"
                      fill="rgba(243, 173, 197, 0.82)"
                    />
                  </motion.svg>
                ))}
              </div>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {activeChapter ? (
          <GardenChapterShell
            key={`chapter-${activeChapter.slug}`}
            chapter={activeChapter}
            storyContent={storyContent}
            chapterDesign={chapterDesignMap?.[activeChapter.slug]}
            onReturn={handleChapterReturn}
            onChapterCompleted={handleChapterCompleted}
            ownerPreview={role !== "guest"}
            isChapterCompleted={
              role === "guest"
                ? guestProgression.completedChapterSlugs.includes(
                    activeChapter.slug,
                  )
                : false
            }
            viewedReasonNumbers={
              role === "guest" ? guestProgression.viewedReasonNumbers : []
            }
            onReasonViewed={handleReasonViewed}
          />
        ) : isPathBRedirecting ? (
          <motion.div
            key="path-b-opening"
            data-path-b-loading=""
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0.15 : 0.35 }}
            className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-12 text-center"
          >
            <p className="font-display text-3xl font-medium text-rose-500 sm:text-4xl">
              Opening your birthday surprise...
            </p>
            <p className="mt-3 text-sm text-ink-700/80">
              Stepping straight into your celebration.
            </p>
          </motion.div>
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
              <p className="font-display text-2xl font-medium text-rose-500 sm:text-3xl">
                {manifest.greetingEyebrow}
              </p>
              <h1 className="mt-1 font-display text-4xl font-medium tracking-tight text-ink-900 sm:text-5xl">
                {manifest.title}
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-ink-700/80 sm:text-sm">
                {manifest.subtitle}
              </p>
              {role === "guest" ? (
                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-rose-400/20 bg-white/80 px-4 py-1.5 text-xs font-medium text-ink-700 shadow-xs">
                  <span className="h-2 w-2 rounded-full bg-rose-400" aria-hidden="true" />
                  <span>
                    {completedSlugs.size} chapter{completedSlugs.size === 1 ? "" : "s"} bloomed along your path
                  </span>
                </div>
              ) : null}
              {capabilityError ? (
                <div
                  role="alert"
                  className="mx-auto mt-3 max-w-xl rounded-2xl border border-rose-400/25 bg-white/85 px-4 py-2.5 text-xs leading-relaxed text-rose-600"
                >
                  <p>{capabilityError}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                    {capabilityAvailable ? (
                      <button
                        type="button"
                        onClick={handleRetryCapability}
                        className="inline-flex min-h-[32px] cursor-pointer items-center justify-center rounded-full border border-rose-400/40 bg-white px-3 py-1 text-[11px] font-medium text-rose-600 transition hover:border-rose-400/70"
                      >
                        Retry
                      </button>
                    ) : null}
                    <Link
                      href={APP_ROUTES.entrance}
                      className="inline-flex min-h-[32px] cursor-pointer items-center justify-center rounded-full border border-rose-400/40 bg-white px-3 py-1 text-[11px] font-medium text-rose-600 transition hover:border-rose-400/70"
                    >
                      Return to entrance
                    </Link>
                  </div>
                </div>
              ) : null}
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
                    className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 text-center"
                  >
                    <span className="inline-block rounded-full border border-rose-400/20 bg-cream-50/95 px-4 py-1 font-display text-2xl font-medium text-rose-500/90 shadow-[0_6px_18px_-10px_rgba(159,59,92,0.18)] backdrop-blur-sm">
                      {marker.group}
                    </span>
                  </div>
                ))}

                {pathChapters.map((chapter, idx) => (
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
                      onSelect={handleOpenChapter}
                      delayIndex={idx}
                      isPreview={
                        role === "owner" && chapter.contentStatus !== "ready"
                      }
                      locked={
                        role === "guest" && !unlockedSlugs.has(chapter.slug)
                      }
                      completed={
                        role === "guest" && completedSlugs.has(chapter.slug)
                      }
                      isCurrent={
                        role === "guest" && nextSequentialSlug === chapter.slug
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
                {pathChapters.map((chapter, idx) => {
                  const prevGroup =
                    idx > 0 ? pathChapters[idx - 1]?.group : null;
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
                          <span className="inline-block rounded-full border border-rose-400/20 bg-cream-50/95 px-4 py-1 font-display text-2xl font-medium text-rose-500/90 shadow-[0_6px_18px_-10px_rgba(159,59,92,0.18)] backdrop-blur-sm">
                            {chapter.group}
                          </span>
                        </div>
                      ) : null}

                      <div className={alignClass}>
                        <GardenChapterNode
                          chapter={chapter}
                          onSelect={handleOpenChapter}
                          delayIndex={idx}
                          isPreview={
                            role === "owner" &&
                            chapter.contentStatus !== "ready"
                          }
                          locked={
                            role === "guest" && !unlockedSlugs.has(chapter.slug)
                          }
                          completed={
                            role === "guest" && completedSlugs.has(chapter.slug)
                          }
                          isCurrent={
                            role === "guest" &&
                            nextSequentialSlug === chapter.slug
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
              <button
                type="button"
                onClick={() => setShowReturnToCupid(true)}
                className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-500/70 transition hover:text-rose-500"
              >
                Return to Cupid
              </button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showReturnToCupid ? (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="return-to-cupid-title"
            aria-describedby="return-to-cupid-body"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center bg-rose-950/30 px-5 py-8 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              className="w-full max-w-sm rounded-3xl border border-rose-400/25 bg-white/95 p-6 text-center shadow-[0_30px_70px_-28px_rgba(159,59,92,0.45)]"
            >
              <h2
                id="return-to-cupid-title"
                className="font-display text-2xl font-medium text-rose-500"
              >
                Return to the Beginning?
              </h2>
              <p
                id="return-to-cupid-body"
                className="mt-3 text-sm leading-relaxed text-ink-700"
              >
                Are you sure you want to return to the beginning? Your saved
                progress will remain.
              </p>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => setShowReturnToCupid(false)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-rose-400/35 bg-white px-5 py-2.5 text-sm font-medium text-rose-600 transition hover:border-rose-400/60"
                >
                  Stay in Garden
                </button>
                <button
                  type="button"
                  onClick={handleReturnToCupidConfirm}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-rose-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-rose-600"
                >
                  Return to Cupid
                </button>
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );

  return globalPresentation.reducedMotion ? (
    <MotionConfig reducedMotion="always">{innerContent}</MotionConfig>
  ) : (
    innerContent
  );
}
