import type { ScratchCardsContent } from "@/lib/adventures/types";

/**
 * TEMPORARY DEVELOPMENT CONTENT.
 *
 * The messages below are samples. The owner supplies the final promises
 * before this chapter is opened to guests.
 */
export const SCRATCH_CARDS_CONTENT: ScratchCardsContent = {
  eyebrow: "little promises, waiting to be found",
  title: "Scratch Cards",
  intro: "A small set of sealed cards is waiting for you.",
  startLabel: "Begin",
  instruction: "Tap a sealed card to reveal what is waiting inside.",
  completedEyebrow: "all revealed",
  completedTitle: "A small collection of kept promises.",
  completedLine:
    "Each card holds a tiny promise. Keep them close on the days you need them.",
  replayLabel: "Seal them again",
  isSampleContent: true,
  cards: [
    { id: "card-1", message: "A slow morning with coffee and nowhere to be.", isSample: true },
    { id: "card-2", message: "A walk that ends with ice cream and a sunset.", isSample: true },
    { id: "card-3", message: "A handwritten note tucked into your bag.", isSample: true },
    { id: "card-4", message: "A quiet evening with your favorite film.", isSample: true },
    { id: "card-5", message: "A promise to listen, always, on the hard days.", isSample: true },
  ],
};
