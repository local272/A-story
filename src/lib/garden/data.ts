import type { GardenManifest } from "@/lib/garden/types";

/**
 * Placeholder-only 15-landmark garden manifest.
 * Structured so Phase 4+ can load chapter metadata and discoveries
 * from Supabase without changing the garden navigation components.
 */
export async function getGardenManifest(): Promise<GardenManifest> {
  return {
    greetingEyebrow: "[Placeholder Greeting — Welcome to Our Garden]",
    title: "The Enchanted Garden",
    subtitle:
      "[Placeholder Subtitle — Follow the glowing path or touch the hidden blooms to wander through all fifteen moments.]",
    groupMarkers: [
      { group: "Our Story", desktopPos: { xPct: 50, yPct: 2 } },
      { group: "Playful Adventures", desktopPos: { xPct: 50, yPct: 21 } },
      { group: "Love & Surprises", desktopPos: { xPct: 50, yPct: 63 } },
      { group: "The Grand Celebration", desktopPos: { xPct: 50, yPct: 83 } },
    ],
    chapters: [
      // OUR STORY
      {
        slug: "relationship-timeline",
        order: 1,
        group: "Our Story",
        title: "Our Relationship Timeline",
        subtitle: "Milestones & turning points",
        flowerSrc: "/flowers/flower-07.png",
        desktopPos: { xPct: 26, yPct: 6 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Your real relationship dates and milestones will bloom here.]",
      },
      {
        slug: "memories-gallery",
        order: 2,
        group: "Our Story",
        title: "Personal Memories & Photo Gallery",
        subtitle: "Cherished keepsake frames",
        flowerSrc: "/flowers/flower-03.png",
        desktopPos: { xPct: 56, yPct: 11 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your private photographs and captions will appear here.]",
      },
      {
        slug: "ten-reasons",
        order: 3,
        group: "Our Story",
        title: "Ten Reasons I Love You",
        subtitle: "Ten petals of devotion",
        flowerSrc: "/flowers/flower-01.png",
        desktopPos: { xPct: 76, yPct: 17 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Ten personal reasons, unveiled one by one, will live here.]",
      },

      // PLAYFUL ADVENTURES
      {
        slug: "story-quiz",
        order: 4,
        group: "Playful Adventures",
        title: "The Story of Us Quiz",
        subtitle: "Playful memories & inside jokes",
        flowerSrc: "/flowers/flower-04.png",
        desktopPos: { xPct: 48, yPct: 25 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your custom quiz questions and answers will be placed here.]",
      },
      {
        slug: "treasure-hunt",
        order: 5,
        group: "Playful Adventures",
        title: "Garden Treasure Hunt",
        subtitle: "Clues hidden in the blooms",
        flowerSrc: "/flowers/flower-02.png",
        desktopPos: { xPct: 22, yPct: 32 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Custom clues and treasure reveals will be wired here.]",
      },
      {
        slug: "photo-puzzle",
        order: 6,
        group: "Playful Adventures",
        title: "Keepsake Photo Puzzle",
        subtitle: "Piece together a favorite moment",
        flowerSrc: "/flowers/flower-06.png",
        desktopPos: { xPct: 48, yPct: 39 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your chosen puzzle photograph will load here.]",
      },
      {
        slug: "scratch-cards",
        order: 7,
        group: "Playful Adventures",
        title: "Scratch Cards",
        subtitle: "Sweet promises & treats",
        flowerSrc: "/flowers/flower-05.png",
        desktopPos: { xPct: 76, yPct: 46 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Custom scratch-to-reveal surprises will appear here.]",
      },
      {
        slug: "wheel-of-wishes",
        order: 8,
        group: "Playful Adventures",
        title: "Wheel of Wishes",
        subtitle: "Spin for a birthday treat",
        flowerSrc: "/flowers/flower-09.png",
        desktopPos: { xPct: 50, yPct: 53 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your custom wish wheel prizes will live here.]",
      },
      {
        slug: "our-constellation",
        order: 9,
        group: "Playful Adventures",
        title: "Our Constellation",
        subtitle: "Connect stars in the sky",
        flowerSrc: "/flowers/flower-08.png",
        desktopPos: { xPct: 24, yPct: 60 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Your hidden starlit constellation message will appear here.]",
      },

      // LOVE & SURPRISES
      {
        slug: "personal-letter",
        order: 10,
        group: "Love & Surprises",
        title: "Personal Birthday Letter",
        subtitle: "Written from the heart",
        flowerSrc: "/flowers/flower-10.png",
        desktopPos: { xPct: 52, yPct: 67 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your wax-sealed personal birthday letter will unfold here.]",
      },
      {
        slug: "open-when-letters",
        order: 11,
        group: "Love & Surprises",
        title: "Open-When Letters",
        subtitle: "Envelopes for future moments",
        flowerSrc: "/flowers/flower-03.png",
        desktopPos: { xPct: 76, yPct: 74 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Your open-when prompts and letters will live here.]",
      },
      {
        slug: "virtual-gifts",
        order: 12,
        group: "Love & Surprises",
        title: "Virtual Gift Keepsakes",
        subtitle: "Wrapped surprises for you",
        flowerSrc: "/flowers/flower-07.png",
        desktopPos: { xPct: 46, yPct: 80 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your virtual gift reveals will be placed here.]",
      },

      // THE GRAND CELEBRATION
      {
        slug: "birthday-cake",
        order: 13,
        group: "The Grand Celebration",
        title: "Birthday Cake & Candles",
        subtitle: "Make a wish & blow them out",
        flowerSrc: "/flowers/flower-05.png",
        desktopPos: { xPct: 24, yPct: 87 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Interactive birthday cake and candle wish scene.]",
      },
      {
        slug: "confetti-fireworks",
        order: 14,
        group: "The Grand Celebration",
        title: "Confetti & Fireworks",
        subtitle: "A celebration in bloom",
        flowerSrc: "/flowers/flower-01.png",
        desktopPos: { xPct: 56, yPct: 92 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Interactive rose-petal confetti and fireworks scene.]",
      },
      {
        slug: "final-birthday-message",
        order: 15,
        group: "The Grand Celebration",
        title: "Final Birthday Message",
        subtitle: "The closing dedication",
        flowerSrc: "/flowers/flower-10.png",
        desktopPos: { xPct: 76, yPct: 96 },
        mobileAlign: "center",
        placeholderNote:
          "[Placeholder — Your emotional final birthday dedication will live here.]",
      },
    ],
    hiddenDiscoveries: [
      {
        id: "bloom-mint",
        label: "Hidden Mint Ranunculus",
        flowerSrc: "/flowers/flower-02.png",
        animation: "petal-twirl",
        whisper: "[Placeholder Whisper 1 — A secret note awaits here later.]",
        desktopPos: { xPct: 14, yPct: 15 },
      },
      {
        id: "bloom-lilac",
        label: "Hidden Lilac Peony",
        flowerSrc: "/flowers/flower-06.png",
        animation: "gentle-hop",
        whisper: "[Placeholder Whisper 2 — A little hidden clue will live here.]",
        desktopPos: { xPct: 84, yPct: 32 },
      },
      {
        id: "bloom-mauve",
        label: "Hidden Mauve Blossom",
        flowerSrc: "/flowers/flower-08.png",
        animation: "sunbeam-bloom",
        whisper: "[Placeholder Whisper 3 — Saved for a sweet surprise.]",
        desktopPos: { xPct: 16, yPct: 48 },
      },
      {
        id: "bloom-apricot",
        label: "Hidden Apricot Poppy",
        flowerSrc: "/flowers/flower-09.png",
        animation: "sway-flutter",
        whisper: "[Placeholder Whisper 4 — One more hidden keepsake spot.]",
        desktopPos: { xPct: 84, yPct: 62 },
      },
    ],
  };
}
