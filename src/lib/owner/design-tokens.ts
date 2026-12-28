export const PALETTE_PRESETS = [
  "classic-blush",
  "warm-petal",
  "soft-rosewater",
] as const;
export type PalettePreset = (typeof PALETTE_PRESETS)[number];

export const TYPOGRAPHY_PAIRINGS = [
  "cormorant-jakarta",
  "editorial-serif",
] as const;
export type TypographyPairing = (typeof TYPOGRAPHY_PAIRINGS)[number];

export const BACKGROUND_TREATMENTS = [
  "soft-meadow",
  "warm-linen",
  "petal-mist",
] as const;
export type BackgroundTreatment = (typeof BACKGROUND_TREATMENTS)[number];

export const CARD_STYLES = [
  "frosted-cream",
  "rose-tinted",
  "crisp-ivory",
] as const;
export type CardStyle = (typeof CARD_STYLES)[number];

export const DECORATIVE_ACCENTS = [
  "botanical-subtle",
  "hearts-and-petals",
  "minimal",
] as const;
export type DecorativeAccent = (typeof DECORATIVE_ACCENTS)[number];

export const ANIMATION_INTENSITIES = ["gentle", "calm", "reduced"] as const;
export type AnimationIntensity = (typeof ANIMATION_INTENSITIES)[number];

export const CONTENT_WIDTHS = ["compact", "balanced", "airy"] as const;
export type ContentWidth = (typeof CONTENT_WIDTHS)[number];

export const VISUAL_EFFECTS = [
  "soft-glow",
  "floating-petals",
  "minimal",
] as const;
export type VisualEffect = (typeof VISUAL_EFFECTS)[number];

export interface GlobalDesignSettings {
  palettePreset: PalettePreset;
  typographyPairing: TypographyPairing;
  backgroundTreatment: BackgroundTreatment;
  cardStyle: CardStyle;
  decorativeAccent: DecorativeAccent;
  animationIntensity: AnimationIntensity;
  contentWidth?: ContentWidth;
  visualEffect?: VisualEffect;
}

export const DEFAULT_GLOBAL_DESIGN_SETTINGS: GlobalDesignSettings = {
  palettePreset: "classic-blush",
  typographyPairing: "cormorant-jakarta",
  backgroundTreatment: "soft-meadow",
  cardStyle: "frosted-cream",
  decorativeAccent: "botanical-subtle",
  animationIntensity: "gentle",
  contentWidth: "balanced",
  visualEffect: "soft-glow",
};

export const CHAPTER_THEME_VARIANTS = [
  "inherit",
  "cream-soft",
  "blush-warm",
  "rose-accent",
] as const;
export type ChapterThemeVariant = (typeof CHAPTER_THEME_VARIANTS)[number];

export const CHAPTER_BACKGROUND_TINTS = [
  "inherit",
  "cream",
  "blush",
  "warm-peach",
] as const;
export type ChapterBackgroundTint = (typeof CHAPTER_BACKGROUND_TINTS)[number];

export const CHAPTER_CARD_APPEARANCES = [
  "inherit",
  "frosted",
  "solid-cream",
  "rose-glass",
] as const;
export type ChapterCardAppearance = (typeof CHAPTER_CARD_APPEARANCES)[number];

export const CHAPTER_ACCENTS = [
  "inherit",
  "botanical",
  "hearts",
  "minimal",
] as const;
export type ChapterAccent = (typeof CHAPTER_ACCENTS)[number];

export const CHAPTER_TYPOGRAPHY_VARIANTS = [
  "inherit",
  "classic-serif",
  "soft-editorial",
] as const;
export type ChapterTypographyVariant =
  (typeof CHAPTER_TYPOGRAPHY_VARIANTS)[number];

export const CHAPTER_MOTION_SETTINGS = ["inherit", "gentle", "reduced"] as const;
export type ChapterMotionSetting = (typeof CHAPTER_MOTION_SETTINGS)[number];

export interface ChapterDesignMetadata {
  themeVariant: ChapterThemeVariant;
  backgroundTint: ChapterBackgroundTint;
  cardAppearance: ChapterCardAppearance;
  accent: ChapterAccent;
  typographyVariant: ChapterTypographyVariant;
  motionSetting: ChapterMotionSetting;
}

export const DEFAULT_CHAPTER_DESIGN_METADATA: ChapterDesignMetadata = {
  themeVariant: "inherit",
  backgroundTint: "inherit",
  cardAppearance: "inherit",
  accent: "inherit",
  typographyVariant: "inherit",
  motionSetting: "inherit",
};

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function validateGlobalDesignSettings(
  input: unknown,
): { ok: true; data: GlobalDesignSettings } | { ok: false; error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Design settings payload must be an object." };
  }
  const raw = input as Record<string, unknown>;
  const data: GlobalDesignSettings = {
    palettePreset: pickEnum(
      raw.palettePreset,
      PALETTE_PRESETS,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.palettePreset,
    ),
    typographyPairing: pickEnum(
      raw.typographyPairing,
      TYPOGRAPHY_PAIRINGS,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.typographyPairing,
    ),
    backgroundTreatment: pickEnum(
      raw.backgroundTreatment,
      BACKGROUND_TREATMENTS,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.backgroundTreatment,
    ),
    cardStyle: pickEnum(
      raw.cardStyle,
      CARD_STYLES,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.cardStyle,
    ),
    decorativeAccent: pickEnum(
      raw.decorativeAccent,
      DECORATIVE_ACCENTS,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.decorativeAccent,
    ),
    animationIntensity: pickEnum(
      raw.animationIntensity,
      ANIMATION_INTENSITIES,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.animationIntensity,
    ),
    contentWidth: pickEnum(
      raw.contentWidth,
      CONTENT_WIDTHS,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.contentWidth ?? "balanced",
    ),
    visualEffect: pickEnum(
      raw.visualEffect,
      VISUAL_EFFECTS,
      DEFAULT_GLOBAL_DESIGN_SETTINGS.visualEffect ?? "soft-glow",
    ),
  };

  for (const [k, v] of Object.entries(raw)) {
    if (v !== undefined && !(k in data)) {
      return { ok: false, error: `Unsupported design setting "${k}".` };
    }
  }

  return { ok: true, data };
}

export function validateChapterDesignMetadata(
  input: unknown,
): { ok: true; data: ChapterDesignMetadata } | { ok: false; error: string } {
  if (input === undefined || input === null) {
    return { ok: true, data: { ...DEFAULT_CHAPTER_DESIGN_METADATA } };
  }
  if (typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Chapter design metadata must be an object." };
  }
  const raw = input as Record<string, unknown>;
  const data: ChapterDesignMetadata = {
    themeVariant: pickEnum(raw.themeVariant, CHAPTER_THEME_VARIANTS, "inherit"),
    backgroundTint: pickEnum(raw.backgroundTint, CHAPTER_BACKGROUND_TINTS, "inherit"),
    cardAppearance: pickEnum(raw.cardAppearance, CHAPTER_CARD_APPEARANCES, "inherit"),
    accent: pickEnum(raw.accent, CHAPTER_ACCENTS, "inherit"),
    typographyVariant: pickEnum(
      raw.typographyVariant,
      CHAPTER_TYPOGRAPHY_VARIANTS,
      "inherit",
    ),
    motionSetting: pickEnum(raw.motionSetting, CHAPTER_MOTION_SETTINGS, "inherit"),
  };

  for (const [k, v] of Object.entries(raw)) {
    if (v !== undefined && !(k in data)) {
      return { ok: false, error: `Unsupported chapter design field "${k}".` };
    }
  }

  return { ok: true, data };
}

const PALETTE_CSS_VARS: Record<PalettePreset, Record<string, string>> = {
  "classic-blush": {
    "--cream-50": "#fff9f5",
    "--cream-100": "#fff1eb",
    "--blush-100": "#fde8ef",
    "--blush-200": "#fad0df",
    "--rose-400": "#e07a9a",
    "--rose-500": "#c45478",
    "--rose-600": "#9f3b5c",
  },
  "warm-petal": {
    "--cream-50": "#fff8f3",
    "--cream-100": "#ffefe6",
    "--blush-100": "#fde6ea",
    "--blush-200": "#f9ccd7",
    "--rose-400": "#df7a8e",
    "--rose-500": "#c2536b",
    "--rose-600": "#9c3b52",
  },
  "soft-rosewater": {
    "--cream-50": "#fff9fb",
    "--cream-100": "#fef0f5",
    "--blush-100": "#fce4ee",
    "--blush-200": "#f8cade",
    "--rose-400": "#dd7699",
    "--rose-500": "#bf5077",
    "--rose-600": "#9a395c",
  },
};

const BACKGROUND_TREATMENT_VARS: Record<
  BackgroundTreatment,
  Record<string, string>
> = {
  "soft-meadow": {
    "--design-surface-glow": "rgba(253, 232, 239, 0.55)",
  },
  "warm-linen": {
    "--design-surface-glow": "rgba(251, 224, 204, 0.52)",
  },
  "petal-mist": {
    "--design-surface-glow": "rgba(250, 208, 223, 0.45)",
  },
};

const CARD_STYLE_VARS: Record<CardStyle, Record<string, string>> = {
  "frosted-cream": {
    "--design-card-bg": "rgba(255, 249, 245, 0.86)",
  },
  "rose-tinted": {
    "--design-card-bg": "rgba(253, 232, 239, 0.82)",
  },
  "crisp-ivory": {
    "--design-card-bg": "rgba(255, 253, 250, 0.94)",
  },
};

const CHAPTER_THEME_VARS: Record<
  Exclude<ChapterThemeVariant, "inherit">,
  Record<string, string>
> = {
  "cream-soft": {
    "--cream-50": "#fff9f5",
    "--blush-100": "#fde8ef",
  },
  "blush-warm": {
    "--cream-50": "#fff6f8",
    "--blush-100": "#fce3ec",
  },
  "rose-accent": {
    "--rose-400": "#e07a9a",
    "--rose-500": "#c45478",
  },
};

const CHAPTER_BG_VARS: Record<
  Exclude<ChapterBackgroundTint, "inherit">,
  Record<string, string>
> = {
  cream: { "--background": "#fff9f5" },
  blush: { "--background": "#fde8ef" },
  "warm-peach": { "--background": "#fff1eb" },
};

const CONTENT_WIDTH_VARS: Record<ContentWidth, Record<string, string>> = {
  compact: { "--design-max-width": "48rem" },
  balanced: { "--design-max-width": "64rem" },
  airy: { "--design-max-width": "74rem" },
};

export interface ResolvedDesignPresentation<T> {
  resolved: T;
  styleVars: Record<string, string>;
  dataAttributes: Record<string, string>;
  reducedMotion: boolean | null;
}

export function resolveGlobalDesignPresentation(
  raw: unknown,
): ResolvedDesignPresentation<GlobalDesignSettings> {
  const checked = validateGlobalDesignSettings(raw);
  const resolved = checked.ok ? checked.data : DEFAULT_GLOBAL_DESIGN_SETTINGS;
  const widthKey: ContentWidth = resolved.contentWidth ?? "balanced";
  const effectKey: VisualEffect = resolved.visualEffect ?? "soft-glow";

  return {
    resolved,
    styleVars: {
      ...PALETTE_CSS_VARS[resolved.palettePreset],
      ...BACKGROUND_TREATMENT_VARS[resolved.backgroundTreatment],
      ...CARD_STYLE_VARS[resolved.cardStyle],
      ...CONTENT_WIDTH_VARS[widthKey],
    },
    dataAttributes: {
      "data-design-palette": resolved.palettePreset,
      "data-design-typography": resolved.typographyPairing,
      "data-design-bg": resolved.backgroundTreatment,
      "data-design-card": resolved.cardStyle,
      "data-design-accent": resolved.decorativeAccent,
      "data-design-motion": resolved.animationIntensity,
      "data-design-width": widthKey,
      "data-design-effect": effectKey,
    },
    reducedMotion: resolved.animationIntensity === "reduced",
  };
}

export function resolveChapterDesignPresentation(
  raw: unknown,
): ResolvedDesignPresentation<ChapterDesignMetadata> {
  const checked = validateChapterDesignMetadata(raw);
  const resolved = checked.ok ? checked.data : DEFAULT_CHAPTER_DESIGN_METADATA;

  const styleVars: Record<string, string> = {};
  if (resolved.themeVariant !== "inherit") {
    Object.assign(styleVars, CHAPTER_THEME_VARS[resolved.themeVariant]);
  }
  if (resolved.backgroundTint !== "inherit") {
    Object.assign(styleVars, CHAPTER_BG_VARS[resolved.backgroundTint]);
  }

  return {
    resolved,
    styleVars,
    dataAttributes: {
      "data-chapter-theme": resolved.themeVariant,
      "data-chapter-bg": resolved.backgroundTint,
      "data-chapter-card": resolved.cardAppearance,
      "data-chapter-accent": resolved.accent,
      "data-chapter-typography": resolved.typographyVariant,
      "data-chapter-motion": resolved.motionSetting,
    },
    reducedMotion:
      resolved.motionSetting === "reduced"
        ? true
        : resolved.motionSetting === "gentle"
          ? false
          : null,
  };
}
