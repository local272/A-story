"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Compass,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Unlock,
} from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { OWNER_CHAPTER_REGISTRY } from "@/lib/owner/chapter-registry";
import type { ChapterDestinationSlug } from "@/lib/garden/types";

interface OwnerJourneySimulatorProps {
  onOpenPreview: (slug: ChapterDestinationSlug) => void;
}

type SimStage = "entrance" | "garden";

const SIM_CHAPTERS = OWNER_CHAPTER_REGISTRY.filter(
  (c) => c.slug !== "birthday-cake",
);

export function OwnerJourneySimulator({
  onOpenPreview,
}: OwnerJourneySimulatorProps) {
  const [stage, setStage] = useState<SimStage>("entrance");
  const [completedSlugs, setCompletedSlugs] = useState<string[]>([]);
  const [includePlanned, setIncludePlanned] = useState(false);

  const sequence = useMemo(
    () =>
      SIM_CHAPTERS.filter(
        (c) => includePlanned || c.contentStatus !== "planned",
      ),
    [includePlanned],
  );

  const completedSet = useMemo(() => new Set(completedSlugs), [completedSlugs]);

  const unlockedSet = useMemo(() => {
    const unlocked = new Set<string>();
    for (const ch of sequence) {
      unlocked.add(ch.slug);
      if (!completedSet.has(ch.slug)) break;
    }
    return unlocked;
  }, [sequence, completedSet]);

  const nextChapter = sequence.find((c) => !completedSet.has(c.slug)) ?? null;

  const handleCompleteChapter = (slug: string) => {
    if (!unlockedSet.has(slug)) return;
    setCompletedSlugs((prev) => (prev.includes(slug) ? prev : [...prev, slug]));
  };

  const handleRestart = () => {
    setStage("entrance");
    setCompletedSlugs([]);
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-rose-500">
              <Compass className="h-3.5 w-3.5" />
              Isolated Chapter Journey Simulator
            </p>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Step-by-Step Guest Progression Walkthrough
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Simulates the Path A guest journey from the entrance gate through
              Chapters 1–12 and 14–17 in isolated memory. Never reads or writes{" "}
              <code>ascu:guest-progression:v1</code> or guest cookies.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/35 bg-white px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-blush-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart Simulation
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 text-xs">
          <span className="rounded-full bg-white/90 px-3.5 py-1.5 font-semibold text-ink-900">
            Stage: {stage === "entrance" ? "Entrance Gate" : "Inside Garden"}
          </span>
          <span className="rounded-full bg-white/90 px-3.5 py-1.5 font-semibold text-rose-600">
            Progress: {completedSlugs.length}/{sequence.length} completed
          </span>
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink-700">
            <input
              type="checkbox"
              checked={includePlanned}
              onChange={(e) => setIncludePlanned(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Include planned chapters (12, 14–17) in sequence
          </label>
        </div>
      </GlassCard>

      {stage === "entrance" ? (
        <GlassCard className="p-8 text-center">
          <Sparkles className="mx-auto h-8 w-8 text-rose-400" />
          <h3 className="mt-3 font-display text-2xl font-medium text-ink-900">
            Simulated Guest Entrance Gate
          </h3>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-ink-700">
            Enter the simulated Path A journey to test sequential chapter
            unlocking, transitions, and locked-chapter enforcement.
          </p>
          <button
            type="button"
            onClick={() => setStage("garden")}
            className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-6 py-2.5 text-xs font-semibold text-cream-50 shadow-sm hover:brightness-105"
          >
            <Play className="h-3.5 w-3.5" />
            Enter Simulated Garden (Path A)
          </button>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {sequence.map((ch) => {
            const isDone = completedSet.has(ch.slug);
            const isUnlocked = unlockedSet.has(ch.slug);
            const isCurrent = nextChapter?.slug === ch.slug;

            return (
              <GlassCard key={ch.slug} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blush-100 text-xs font-semibold text-rose-600">
                        {ch.order}
                      </span>
                      <span className="font-display text-lg font-medium text-ink-900">
                        {ch.title}
                      </span>
                      {isDone ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blush-100 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-rose-600">
                          <CheckCircle2 className="h-3 w-3" />
                          Completed
                        </span>
                      ) : isUnlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warm-200 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-ink-900">
                          <Unlock className="h-3 w-3" />
                          {isCurrent ? "Current Step" : "Unlocked"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-ink-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-ink-500">
                          <Lock className="h-3 w-3" />
                          Locked
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-700">{ch.subtitle}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => onOpenPreview(ch.slug)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Open Preview
                    </button>
                    <button
                      type="button"
                      disabled={!isUnlocked || isDone}
                      onClick={() => handleCompleteChapter(ch.slug)}
                      className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-cream-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {isDone ? "Completed" : "Mark Completed"}
                    </button>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
