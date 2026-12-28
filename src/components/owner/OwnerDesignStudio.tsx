"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Palette, Save, Sparkles } from "lucide-react";
import { GlassCard } from "@/components/design-system/GlassCard";
import { analyzeChangeImpact } from "@/lib/owner/change-impact";
import { OWNER_CHAPTER_REGISTRY } from "@/lib/owner/chapter-registry";
import {
  ANIMATION_INTENSITIES,
  BACKGROUND_TREATMENTS,
  CARD_STYLES,
  CHAPTER_ACCENTS,
  CHAPTER_BACKGROUND_TINTS,
  CHAPTER_CARD_APPEARANCES,
  CHAPTER_MOTION_SETTINGS,
  CHAPTER_THEME_VARIANTS,
  CHAPTER_TYPOGRAPHY_VARIANTS,
  CONTENT_WIDTHS,
  DECORATIVE_ACCENTS,
  DEFAULT_CHAPTER_DESIGN_METADATA,
  DEFAULT_GLOBAL_DESIGN_SETTINGS,
  PALETTE_PRESETS,
  TYPOGRAPHY_PAIRINGS,
  VISUAL_EFFECTS,
  type ChapterDesignMetadata,
  type GlobalDesignSettings,
} from "@/lib/owner/design-tokens";

const DESIGN_CHAPTERS = OWNER_CHAPTER_REGISTRY.filter(
  (c) =>
    c.slug !== "birthday-cake" &&
    c.slug !== "future-chapter" &&
    c.slug !== "will-you-marry-me",
);

const PALETTE_SWATCHES: Record<
  (typeof PALETTE_PRESETS)[number],
  { label: string; bg: string; accent: string }
> = {
  "classic-blush": {
    label: "Classic Blush",
    bg: "linear-gradient(155deg,#fff9f5 0%,#fde8ef 55%,#fad0df 100%)",
    accent: "#e07a9a",
  },
  "warm-petal": {
    label: "Warm Petal",
    bg: "linear-gradient(155deg,#fffaf6 0%,#fdece4 55%,#fad8d6 100%)",
    accent: "#c45478",
  },
  "soft-rosewater": {
    label: "Soft Rosewater",
    bg: "linear-gradient(155deg,#fff9fb 0%,#fce7f0 55%,#f6cedd 100%)",
    accent: "#d96b90",
  },
};

export function OwnerDesignStudio() {
  const [globalSettings, setGlobalSettings] = useState<GlobalDesignSettings>(
    DEFAULT_GLOBAL_DESIGN_SETTINGS,
  );
  const [globalMigrationPending, setGlobalMigrationPending] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string>(
    DESIGN_CHAPTERS[0]?.slug ?? "relationship-timeline",
  );
  const [chapterDesign, setChapterDesign] = useState<ChapterDesignMetadata>(
    DEFAULT_CHAPTER_DESIGN_METADATA,
  );
  const [chapterMigrationPending, setChapterMigrationPending] = useState(false);
  const [reducedMotionPreview, setReducedMotionPreview] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savingChapter, setSavingChapter] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/owner/design")
      .then((r) => r.json().catch(() => null))
      .then((data) => {
        if (!active || !data?.ok) return;
        if (data.settings) setGlobalSettings(data.settings);
        setGlobalMigrationPending(Boolean(data.migrationPending));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/owner/chapters/${selectedSlug}/settings`)
      .then((r) => r.json().catch(() => null))
      .then((data) => {
        if (!active || !data?.ok) return;
        setChapterMigrationPending(Boolean(data.migrationPending));
        if (data.settings?.design) {
          setChapterDesign(data.settings.design);
        } else {
          setChapterDesign(DEFAULT_CHAPTER_DESIGN_METADATA);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [selectedSlug]);

  const handleSaveGlobal = async () => {
    setSavingGlobal(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/owner/design", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: globalSettings }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setStatusMessage(data?.error ?? "Could not save global design settings.");
        return;
      }
      setStatusMessage("Global blush-pink design settings saved.");
    } catch {
      setStatusMessage("Network error while saving global design settings.");
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleSaveChapterDesign = async () => {
    setSavingChapter(true);
    setStatusMessage(null);
    try {
      const currentRes = await fetch(`/api/owner/chapters/${selectedSlug}/settings`);
      const currentData = (await currentRes.json().catch(() => null)) as {
        settings?: {
          displayTitle?: string | null;
          displaySubtitle?: string | null;
          isVisible?: boolean;
        };
      } | null;

      const res = await fetch(`/api/owner/chapters/${selectedSlug}/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayTitle: currentData?.settings?.displayTitle ?? null,
          displaySubtitle: currentData?.settings?.displaySubtitle ?? null,
          isVisible: currentData?.settings?.isVisible ?? true,
          confirmHideSequential: true,
          design: chapterDesign,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        setStatusMessage(data?.error ?? "Could not save chapter design.");
        return;
      }
      setStatusMessage(`Saved visual design tokens for "${selectedSlug}".`);
    } catch {
      setStatusMessage("Network error while saving chapter design.");
    } finally {
      setSavingChapter(false);
    }
  };

  const activePalette = PALETTE_SWATCHES[globalSettings.palettePreset];

  return (
    <div className="space-y-6">
      <GlassCard variant="rose" className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-rose-500">
              <Palette className="h-4 w-4" />
              <p className="text-xs font-semibold uppercase tracking-[0.22em]">
                Visual Design Studio
              </p>
            </div>
            <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
              Global &amp; Per-Chapter Blush-Pink Tokens
            </h2>
            <p className="mt-1 text-xs text-ink-700">
              Safely customize approved blush-pink palettes, typography, card
              surfaces, and motion settings without arbitrary CSS or code edits.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-rose-400/25 bg-white px-4 py-2 text-xs font-semibold text-ink-900">
            <input
              type="checkbox"
              checked={reducedMotionPreview}
              onChange={(e) => setReducedMotionPreview(e.target.checked)}
              className="h-4 w-4 accent-rose-500"
            />
            Reduced-Motion Preview
          </label>
        </div>

        {statusMessage ? (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-rose-400/25 bg-white/90 px-4 py-2.5 text-xs font-medium text-rose-600"
          >
            {statusMessage}
          </p>
        ) : null}
      </GlassCard>

      {/* Live Preview Swatch */}
      <GlassCard className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-rose-500">
            <Sparkles className="h-3.5 w-3.5" />
            Live Token Preview ({reducedMotionPreview ? "Reduced Motion" : globalSettings.animationIntensity} · {globalSettings.contentWidth ?? "balanced"} · {globalSettings.visualEffect ?? "soft-glow"})
          </div>
          <div className="flex items-center gap-1.5">
            {(["desktop", "mobile"] as const).map((vp) => (
              <button
                key={vp}
                type="button"
                onClick={() => setPreviewViewport(vp)}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition ${
                  previewViewport === vp
                    ? "bg-rose-500 text-cream-50"
                    : "border border-rose-400/25 bg-cream-50 text-ink-700"
                }`}
              >
                {vp === "mobile" ? "Mobile (390px)" : "Desktop"}
              </button>
            ))}
          </div>
        </div>
        <div
          className={`mt-3 rounded-3xl border border-rose-400/25 p-6 transition ${
            previewViewport === "mobile" ? "mx-auto max-w-[390px]" : ""
          }`}
          style={{ background: activePalette.bg }}
        >
          <div className="mx-auto max-w-md rounded-2xl border border-rose-400/25 bg-white/85 p-5 shadow-sm backdrop-blur-sm">
            <p
              className="text-[11px] font-semibold uppercase tracking-[0.2em]"
              style={{ color: activePalette.accent }}
            >
              {activePalette.label} · {globalSettings.cardStyle}
            </p>
            <h3 className="mt-1 font-display text-2xl font-medium text-ink-900">
              A Story Called Us
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-ink-700">
              Typography: {globalSettings.typographyPairing} · Accent:{" "}
              {globalSettings.decorativeAccent} · Width:{" "}
              {globalSettings.contentWidth ?? "balanced"} · Effects:{" "}
              {globalSettings.visualEffect ?? "soft-glow"}
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Change Impact Analyser Summary */}
      <GlassCard className="p-5">
        {(() => {
          const impact = analyzeChangeImpact({ kind: "global-design" });
          return (
            <div className="space-y-1.5 text-xs">
              <p className="font-semibold uppercase tracking-[0.16em] text-rose-500">
                Change Impact Preview · {impact.impactLevel.toUpperCase()} IMPACT
              </p>
              <p className="text-ink-800">{impact.summary}</p>
              <p className="text-[11px] text-ink-500">
                Affects: {impact.affectedChapters.join(", ")} · Scope:{" "}
                {impact.viewportScope}
              </p>
            </div>
          );
        })()}
      </GlassCard>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Global Controls */}
        <GlassCard className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-medium text-ink-900">
              Global Design Controls
            </h3>
            {globalMigrationPending ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-warm-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-600">
                <AlertTriangle className="h-3 w-3" />
                Migration pending
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-blush-200/70 px-2.5 py-0.5 text-[10px] font-semibold text-rose-600">
                <Check className="h-3 w-3" />
                Persisted
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink-700">
              Palette Preset
              <select
                value={globalSettings.palettePreset}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    palettePreset: e.target.value as GlobalDesignSettings["palettePreset"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {PALETTE_PRESETS.map((p) => (
                  <option key={p} value={p}>
                    {PALETTE_SWATCHES[p].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Typography Pairing
              <select
                value={globalSettings.typographyPairing}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    typographyPairing: e.target.value as GlobalDesignSettings["typographyPairing"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {TYPOGRAPHY_PAIRINGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Background Treatment
              <select
                value={globalSettings.backgroundTreatment}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    backgroundTreatment: e.target.value as GlobalDesignSettings["backgroundTreatment"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {BACKGROUND_TREATMENTS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Card Surface Style
              <select
                value={globalSettings.cardStyle}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    cardStyle: e.target.value as GlobalDesignSettings["cardStyle"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CARD_STYLES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Decorative Accent
              <select
                value={globalSettings.decorativeAccent}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    decorativeAccent: e.target.value as GlobalDesignSettings["decorativeAccent"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {DECORATIVE_ACCENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Animation Intensity
              <select
                value={globalSettings.animationIntensity}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    animationIntensity: e.target.value as GlobalDesignSettings["animationIntensity"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {ANIMATION_INTENSITIES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Spacing &amp; Content Width
              <select
                value={globalSettings.contentWidth ?? "balanced"}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    contentWidth: e.target.value as GlobalDesignSettings["contentWidth"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CONTENT_WIDTHS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Visual Effects
              <select
                value={globalSettings.visualEffect ?? "soft-glow"}
                onChange={(e) =>
                  setGlobalSettings((prev) => ({
                    ...prev,
                    visualEffect: e.target.value as GlobalDesignSettings["visualEffect"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {VISUAL_EFFECTS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            disabled={savingGlobal}
            onClick={() => void handleSaveGlobal()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-2 text-xs font-semibold text-cream-50 shadow-sm disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {savingGlobal ? "Saving…" : "Save Global Design"}
          </button>
        </GlassCard>

        {/* Per-Chapter Controls */}
        <GlassCard className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-medium text-ink-900">
              Per-Chapter Design Tokens
            </h3>
            {chapterMigrationPending ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-warm-100 px-2.5 py-0.5 text-[10px] font-semibold text-rose-600">
                <AlertTriangle className="h-3 w-3" />
                Migration pending
              </span>
            ) : null}
          </div>

          <label className="block text-xs font-medium text-ink-700">
            Target Chapter
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
            >
              {DESIGN_CHAPTERS.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.order}. {c.title}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink-700">
              Theme Variant
              <select
                value={chapterDesign.themeVariant}
                onChange={(e) =>
                  setChapterDesign((prev) => ({
                    ...prev,
                    themeVariant: e.target.value as ChapterDesignMetadata["themeVariant"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CHAPTER_THEME_VARIANTS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Background Tint
              <select
                value={chapterDesign.backgroundTint}
                onChange={(e) =>
                  setChapterDesign((prev) => ({
                    ...prev,
                    backgroundTint: e.target.value as ChapterDesignMetadata["backgroundTint"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CHAPTER_BACKGROUND_TINTS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Card Appearance
              <select
                value={chapterDesign.cardAppearance}
                onChange={(e) =>
                  setChapterDesign((prev) => ({
                    ...prev,
                    cardAppearance: e.target.value as ChapterDesignMetadata["cardAppearance"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CHAPTER_CARD_APPEARANCES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Botanical Accent
              <select
                value={chapterDesign.accent}
                onChange={(e) =>
                  setChapterDesign((prev) => ({
                    ...prev,
                    accent: e.target.value as ChapterDesignMetadata["accent"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CHAPTER_ACCENTS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Typography Variant
              <select
                value={chapterDesign.typographyVariant}
                onChange={(e) =>
                  setChapterDesign((prev) => ({
                    ...prev,
                    typographyVariant: e.target.value as ChapterDesignMetadata["typographyVariant"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CHAPTER_TYPOGRAPHY_VARIANTS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-ink-700">
              Motion Setting
              <select
                value={chapterDesign.motionSetting}
                onChange={(e) =>
                  setChapterDesign((prev) => ({
                    ...prev,
                    motionSetting: e.target.value as ChapterDesignMetadata["motionSetting"],
                  }))
                }
                className="mt-1 w-full rounded-2xl border border-rose-400/25 bg-cream-50 px-3 py-2 text-xs text-ink-900"
              >
                {CHAPTER_MOTION_SETTINGS.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            disabled={savingChapter}
            onClick={() => void handleSaveChapterDesign()}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-2 text-xs font-semibold text-cream-50 shadow-sm disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {savingChapter ? "Saving…" : "Save Chapter Design"}
          </button>
        </GlassCard>
      </div>
    </div>
  );
}
