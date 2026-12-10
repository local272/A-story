export type ChapterGroupName =
  | "Our Story"
  | "Playful Adventures"
  | "Love & Surprises"
  | "The Grand Celebration";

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
  | "final-birthday-message";

export type HiddenBloomAnimation =
  | "petal-twirl"
  | "gentle-hop"
  | "sunbeam-bloom"
  | "sway-flutter";

export interface GardenChapterNode {
  slug: ChapterDestinationSlug;
  order: number;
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
