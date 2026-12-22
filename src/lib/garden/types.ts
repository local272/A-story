export type ChapterGroupName =
  | "Our Story"
  | "Just for Fun"
  | "Love & Surprises"
  | "Birthday Celebration";

export type ChapterDestinationSlug =
  | "relationship-timeline"
  | "memories-gallery"
  | "ten-reasons"
  | "story-quiz"
  | "treasure-hunt"
  | "photo-puzzle"
  | "scratch-cards"
  | "wheel-of-wishes"
  | "our-constellation"
  | "personal-letter"
  | "open-when-letters"
  | "virtual-gifts"
  | "birthday-cake"
  | "confetti-fireworks"
  | "final-birthday-message"
  | "future-chapter"
  | "will-you-marry-me";

export type HiddenBloomAnimation =
  | "petal-twirl"
  | "gentle-hop"
  | "sunbeam-bloom"
  | "sway-flutter";

/**
 * How far a chapter is ready for guests.
 * ready   — finished experience, open to guests
 * preview — built but still uses temporary content, owner preview only
 * planned — not built yet, owner preview only
 */
export type ChapterContentStatus = "ready" | "preview" | "planned";

export interface GardenChapterNode {
  slug: ChapterDestinationSlug;
  order: number;
  contentStatus: ChapterContentStatus;
  group: ChapterGroupName;
  title: string;
  subtitle: string;
  flowerSrc: string;
  /** Desktop S-curve coordinates in meadow percentage */
  desktopPos: { xPct: number; yPct: number };
  /** Mobile vertical winding alignment */
  mobileAlign: "left" | "right" | "center";
  placeholderNote: string;
}

export interface GardenGroupMarker {
  group: ChapterGroupName;
  desktopPos: { xPct: number; yPct: number };
}

export interface HiddenDiscovery {
  id: string;
  label: string;
  flowerSrc: string;
  animation: HiddenBloomAnimation;
  whisper: string;
  desktopPos: { xPct: number; yPct: number };
}

export interface GardenManifest {
  greetingEyebrow: string;
  title: string;
  subtitle: string;
  groupMarkers: GardenGroupMarker[];
  chapters: GardenChapterNode[];
  hiddenDiscoveries: HiddenDiscovery[];
}
