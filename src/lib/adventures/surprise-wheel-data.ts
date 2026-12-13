import type { SurpriseWheelContent } from "@/lib/adventures/types";

/**
 * TEMPORARY DEVELOPMENT CONTENT.
 *
 * These surprises are samples only. They do not describe real gifts,
 * promises or plans. Replace them with your own entries before the wheel
 * is opened to guests.
 */
export const SURPRISE_WHEEL_CONTENT: SurpriseWheelContent = {
  eyebrow: "a little spin for something sweet",
  title: "The Surprise Wheel",
  intro:
    "Give the wheel a slow spin. Whatever it lands on is yours — a small promise, saved for later.",
  spinLabel: "Spin the wheel",
  spinningLabel: "Spinning…",
  revealedEyebrow: "the wheel has chosen",
  keepLabel: "Keep this wish",
  replayLabel: "Spin again",
  completedTitle: "One little wish, kept.",
  completedLine:
    "The wheel will wait here for your next spin. Come back whenever you like.",
  isSampleContent: true,
  segments: [
    {
      id: "sample-bath",
      label: "Bath",
      title: "A candlelit bath",
      note: "Warm water, rose petals and no phone. Take all the time you want.",
      isSample: true,
    },
    {
      id: "sample-breakfast",
      label: "Breakfast",
      title: "Breakfast in bed",
      note: "A slow morning tray: something warm, something sweet, and a note on the napkin.",
      isSample: true,
    },
    {
      id: "sample-dance",
      label: "Slow dance",
      title: "One slow dance",
      note: "Kitchen light down, one favourite song, nowhere else to be.",
      isSample: true,
    },
    {
      id: "sample-letter",
      label: "Letter",
      title: "A handwritten letter",
      note: "Words I would rather write than say, sealed and left for you to find.",
      isSample: true,
    },
    {
      id: "sample-dessert",
      label: "Dessert",
      title: "A dessert date",
      note: "Two spoons, one shared plate, and a table by the window.",
      isSample: true,
    },
    {
      id: "sample-film",
      label: "Film",
      title: "A film night of your choosing",
      note: "Your pick, your snacks, and my full attention.",
      isSample: true,
    },
    {
      id: "sample-flowers",
      label: "Flowers",
      title: "Flowers on your pillow",
      note: "A small bouquet waiting where you least expect it.",
      isSample: true,
    },
    {
      id: "sample-wish",
      label: "Your wish",
      title: "One wish of your own",
      note: "Name it and it is yours. The wheel will not argue.",
      isSample: true,
    },
  ],
};
