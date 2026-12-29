import type { GardenManifest } from "@/lib/garden/types";
import { getChapterSettingsMap } from "@/lib/owner/design-settings";

/**
 * 17-landmark garden manifest.
 * Code owns chapter order, group structure, contentStatus, and unlock rules.
 * Safe display overrides (displayTitle, displaySubtitle, isVisible) load
 * from `public.chapter_settings` when that migration is applied.
 */
export async function getGardenManifest(): Promise<GardenManifest> {
  const { map: settingsMap } = await getChapterSettingsMap();
  const baseChapters: GardenManifest["chapters"] = [
      // OUR STORY
      {
        slug: "relationship-timeline",
        contentStatus: "ready",
        order: 1,
        group: "Our Story",
        title: "Our Timeline",
        subtitle: "Milestones & turning points",
        flowerSrc: "/flowers/flower-07.png",
        desktopPos: { xPct: 26, yPct: 6 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Your real relationship dates and milestones will bloom here.]",
      },
      {
        slug: "memories-gallery",
        contentStatus: "ready",
        order: 2,
        group: "Our Story",
        title: "Our Photos",
        subtitle: "The photos we keep coming back to",
        flowerSrc: "/flowers/flower-03.png",
        desktopPos: { xPct: 56, yPct: 10 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your private photographs and captions will appear here.]",
      },
      {
        slug: "ten-reasons",
        contentStatus: "ready",
        order: 3,
        group: "Our Story",
        title: "Ten Reasons I Love You",
        subtitle: "Ten things I love about you",
        flowerSrc: "/flowers/flower-01.png",
        desktopPos: { xPct: 76, yPct: 17 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Ten personal reasons, unveiled one by one, will live here.]",
      },

      // PLAYFUL ADVENTURES
      {
        slug: "story-quiz",
        contentStatus: "preview",
        order: 4,
        group: "Just for Fun",
        title: "The Story of Us Quiz",
        subtitle: "Inside jokes and little memories",
        flowerSrc: "/flowers/flower-04.png",
        desktopPos: { xPct: 48, yPct: 25 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your custom quiz questions and answers will be placed here.]",
      },
      {
        slug: "treasure-hunt",
        contentStatus: "preview",
        order: 5,
        group: "Just for Fun",
        title: "Garden Treasure Hunt",
        subtitle: "Five clues hidden around the garden",
        flowerSrc: "/flowers/flower-02.png",
        desktopPos: { xPct: 22, yPct: 32 },
        mobileAlign: "left",
        placeholderNote:
          "[Preview — Your own clues, hiding places and treasure message will replace these samples.]",
      },
      {
        slug: "photo-puzzle",
        contentStatus: "ready",
        order: 6,
        group: "Just for Fun",
        title: "Our Photo Puzzle",
        subtitle: "Put a favorite photo back together",
        flowerSrc: "/flowers/flower-06.png",
        desktopPos: { xPct: 48, yPct: 39 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your chosen puzzle photograph will load here.]",
      },
      {
        slug: "scratch-cards",
        contentStatus: "ready",
        order: 7,
        group: "Just for Fun",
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
        contentStatus: "preview",
        order: 8,
        group: "Just for Fun",
        title: "Surprise Wheel",
        subtitle: "A little spin for something sweet",
        flowerSrc: "/flowers/flower-09.png",
        desktopPos: { xPct: 50, yPct: 53 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your custom surprise wheel prizes will live here.]",
      },
      {
        slug: "our-constellation",
        contentStatus: "preview",
        order: 9,
        group: "Just for Fun",
        title: "Our Constellation",
        subtitle: "Connect the stars to reveal a message",
        flowerSrc: "/flowers/flower-08.png",
        desktopPos: { xPct: 24, yPct: 60 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Your hidden message in the stars will appear here.]",
      },

      // LOVE & SURPRISES
      {
        slug: "personal-letter",
        contentStatus: "preview",
        order: 10,
        group: "Love & Surprises",
        title: "Love Puzzle",
        subtitle: "A heart, in nine small pieces",
        flowerSrc: "/flowers/flower-10.png",
        desktopPos: { xPct: 52, yPct: 67 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your puzzle illustration and closing love message will be personalized here.]",
      },
      {
        slug: "open-when-letters",
        contentStatus: "preview",
        order: 11,
        group: "Love & Surprises",
        title: "Letters for You",
        subtitle: "Little letters for the days you need them",
        flowerSrc: "/flowers/flower-03.png",
        desktopPos: { xPct: 76, yPct: 74 },
        mobileAlign: "left",
        placeholderNote:
          "[Preview — Your own open-when prompts and letters will replace these samples.]",
      },
      {
        slug: "virtual-gifts",
        contentStatus: "planned",
        order: 12,
        group: "Love & Surprises",
        title: "Little Gifts for You",
        subtitle: "Wrapped surprises for you",
        flowerSrc: "/flowers/flower-07.png",
        desktopPos: { xPct: 47, yPct: 82 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Your virtual gift reveals will be placed here.]",
      },

      // THE GRAND CELEBRATION
      {
        slug: "birthday-cake",
        contentStatus: "ready",
        order: 13,
        group: "Birthday Celebration",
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
        contentStatus: "planned",
        order: 14,
        group: "Birthday Celebration",
        title: "Confetti & Fireworks",
        subtitle: "A little confetti for your birthday",
        flowerSrc: "/flowers/flower-01.png",
        desktopPos: { xPct: 52, yPct: 90 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Interactive rose-petal confetti and fireworks scene.]",
      },
      {
        slug: "final-birthday-message",
        contentStatus: "planned",
        order: 15,
        group: "Birthday Celebration",
        title: "One Last Birthday Note",
        subtitle: "A birthday note to end the night",
        flowerSrc: "/flowers/flower-10.png",
        desktopPos: { xPct: 76, yPct: 95 },
        mobileAlign: "center",
        placeholderNote:
          "[Placeholder — Your emotional final birthday dedication will live here.]",
      },
      {
        slug: "future-chapter",
        contentStatus: "planned",
        order: 16,
        group: "Birthday Celebration",
        title: "Something Special Waiting",
        subtitle: "Saved for a chapter yet to come",
        flowerSrc: "/flowers/flower-04.png",
        desktopPos: { xPct: 50, yPct: 98 },
        mobileAlign: "left",
        placeholderNote:
          "[Placeholder — Reserved for a future chapter.]",
      },
      {
        slug: "will-you-marry-me",
        contentStatus: "planned",
        order: 17,
        group: "Birthday Celebration",
        title: "Will You Marry Me?",
        subtitle: "One last question under the stars",
        flowerSrc: "/flowers/flower-09.png",
        desktopPos: { xPct: 24, yPct: 98 },
        mobileAlign: "right",
        placeholderNote:
          "[Placeholder — Interactive proposal finale.]",
      },
    ];

  const chapters = baseChapters
    .map((chapter) => {
      const override = settingsMap.get(chapter.slug);
      if (!override) return chapter;
      return {
        ...chapter,
        title: override.displayTitle ?? chapter.title,
        subtitle: override.displaySubtitle ?? chapter.subtitle,
      };
    })
    .filter((chapter) => {
      const override = settingsMap.get(chapter.slug);
      if (!override) return true;
      // Ready sequential chapters remain visible to preserve progression integrity
      // unless explicitly hidden; preview/planned chapters can be hidden safely.
      return override.isVisible;
    });

  return {
    greetingEyebrow: "welcome, my love",
    title: "Our Garden",
    subtitle:
      "Follow the path to the moments we've saved. Keep an eye out for hidden blooms along the way.",
    groupMarkers: [
      { group: "Our Story", desktopPos: { xPct: 50, yPct: 2 } },
      { group: "Just for Fun", desktopPos: { xPct: 28, yPct: 21 } },
      { group: "Love & Surprises", desktopPos: { xPct: 66, yPct: 60 } },
      { group: "Birthday Celebration", desktopPos: { xPct: 74, yPct: 85 } },
    ],
    chapters,
    hiddenDiscoveries: [
      {
        id: "bloom-mint",
        label: "Hidden Mint Ranunculus",
        flowerSrc: "/flowers/flower-02.png",
        animation: "petal-twirl",
        whisper: "A little note is waiting for you here soon.",
        desktopPos: { xPct: 14, yPct: 15 },
      },
      {
        id: "bloom-lilac",
        label: "Hidden Lilac Peony",
        flowerSrc: "/flowers/flower-06.png",
        animation: "gentle-hop",
        whisper: "A small surprise will bloom here soon.",
        desktopPos: { xPct: 84, yPct: 32 },
      },
      {
        id: "bloom-mauve",
        label: "Hidden Mauve Blossom",
        flowerSrc: "/flowers/flower-08.png",
        animation: "sunbeam-bloom",
        whisper: "Something sweet is saved for you here soon.",
        desktopPos: { xPct: 16, yPct: 48 },
      },
      {
        id: "bloom-apricot",
        label: "Hidden Apricot Poppy",
        flowerSrc: "/flowers/flower-09.png",
        animation: "sway-flutter",
        whisper: "One more keepsake will wait here soon.",
        desktopPos: { xPct: 84, yPct: 62 },
      },
    ],
  };
}
