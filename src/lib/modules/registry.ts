export type ChapterGroup =
  | "sanctuary"
  | "memories"
  | "quests"
  | "celebration";

export type ModuleStatus = "prototype" | "planned";

export interface StoryModule {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  chapter: ChapterGroup;
  status: ModuleStatus;
  placeholderNote: string;
}

export const CHAPTER_LABELS: Record<ChapterGroup, string> = {
  sanctuary: "I. Sanctuary & Gate",
  memories: "II. Keepsakes & Story",
  quests: "III. Enchanted Quests",
  celebration: "IV. Letters & Finale",
};

export const STORY_MODULES: StoryModule[] = [
  {
    id: "secret-entrance",
    order: 1,
    title: "Password-Protected Secret Entrance",
    subtitle: "Private velvet gate with server-side verification & rate limiting",
    chapter: "sanctuary",
    status: "prototype",
    placeholderNote: "Phase 1 visual prototype; server-side auth arrives in Phase 2.",
  },
  {
    id: "owner-auth",
    order: 2,
    title: "Owner Studio & Authentication",
    subtitle: "Separate Supabase-backed studio to curate memories & media",
    chapter: "sanctuary",
    status: "planned",
    placeholderNote: "Protected owner route scaffolded at /owner.",
  },
  {
    id: "enchanted-garden",
    order: 3,
    title: "Cinematic Enchanted Garden",
    subtitle: "Interactive moonlit sanctuary leading to every chapter",
    chapter: "sanctuary",
    status: "planned",
    placeholderNote: "Garden route scaffolded at /garden.",
  },
  {
    id: "relationship-timeline",
    order: 4,
    title: "Our Relationship Timeline",
    subtitle: "Milestones, dates, and turning points crafted like an heirloom book",
    chapter: "memories",
    status: "planned",
    placeholderNote: "Awaiting your real dates & milestone notes.",
  },
  {
    id: "memory-gallery",
    order: 5,
    title: "Personal Memories & Photo Gallery",
    subtitle: "Scrapbook frames backed by private Supabase Storage signed URLs",
    chapter: "memories",
    status: "planned",
    placeholderNote: "Awaiting your personal photographs & captions.",
  },
  {
    id: "interactive-quiz",
    order: 6,
    title: "The Story of Us Quiz",
    subtitle: "Playful questions celebrating inside jokes and shared moments",
    chapter: "quests",
    status: "planned",
    placeholderNote: "Awaiting your custom questions & answers.",
  },
  {
    id: "treasure-hunt",
    order: 7,
    title: "Garden Treasure Hunt",
    subtitle: "Clue-by-clue discovery hidden across the enchanted grounds",
    chapter: "quests",
    status: "planned",
    placeholderNote: "Awaiting custom clues & reward reveals.",
  },
  {
    id: "photo-puzzle",
    order: 8,
    title: "Keepsake Photo Puzzle",
    subtitle: "Reassemble a cherished photograph piece by piece",
    chapter: "quests",
    status: "planned",
    placeholderNote: "Awaiting selected photograph.",
  },
  {
    id: "scratch-cards",
    order: 9,
    title: "Gold-Foil Scratch Cards",
    subtitle: "Tactile reveal cards for sweet promises and date-night vouchers",
    chapter: "quests",
    status: "planned",
    placeholderNote: "Awaiting your custom surprises.",
  },
  {
    id: "spin-wheel",
    order: 10,
    title: "Wheel of Wishes",
    subtitle: "Champagne-gold prize wheel for birthday treats",
    chapter: "quests",
    status: "planned",
    placeholderNote: "Awaiting your custom wheel entries.",
  },
  {
    id: "constellation-activity",
    order: 11,
    title: "Our Constellation",
    subtitle: "Connect stars in the midnight sky to reveal a hidden message",
    chapter: "quests",
    status: "planned",
    placeholderNote: "Awaiting constellation message.",
  },
  {
    id: "ten-reasons",
    order: 12,
    title: "Ten Reasons I Love You",
    subtitle: "Ten illuminated botanical cards, unveiled one by one",
    chapter: "memories",
    status: "planned",
    placeholderNote: "Awaiting your ten personal reasons.",
  },
  {
    id: "personal-letters",
    order: 13,
    title: "Personal Letters",
    subtitle: "Wax-sealed letters written from the heart",
    chapter: "celebration",
    status: "planned",
    placeholderNote: "Awaiting your letters.",
  },
  {
    id: "open-when-letters",
    order: 14,
    title: "Open-When Letters",
    subtitle: "Envelopes for future moods, quiet nights, and big days",
    chapter: "celebration",
    status: "planned",
    placeholderNote: "Awaiting your open-when prompts & letters.",
  },
  {
    id: "virtual-gifts",
    order: 15,
    title: "Virtual Gift Keepsakes",
    subtitle: "Interactive wrapped gifts accompanying her real birthday present",
    chapter: "celebration",
    status: "planned",
    placeholderNote: "Awaiting gift descriptions & reveals.",
  },
  {
    id: "birthday-cake",
    order: 16,
    title: "Birthday Cake & Candles",
    subtitle: "Make a wish and blow out the glowing candles",
    chapter: "celebration",
    status: "planned",
    placeholderNote: "Interactive celebration scene.",
  },
  {
    id: "confetti-fireworks",
    order: 17,
    title: "Midnight Confetti & Fireworks",
    subtitle: "Champagne-gold & rose-petal celebration over the garden",
    chapter: "celebration",
    status: "planned",
    placeholderNote: "Interactive celebration scene.",
  },
  {
    id: "final-message",
    order: 18,
    title: "Emotional Final Birthday Message",
    subtitle: "The closing birthday dedication",
    chapter: "celebration",
    status: "planned",
    placeholderNote: "Awaiting your final birthday dedication.",
  },
];
