import type { LovePuzzleContent } from "@/lib/adventures/types";

/**
 * TEMPORARY DEVELOPMENT CONTENT.
 *
 * The illustration and the final message are samples only. Replace the
 * message (and later the artwork) before the puzzle is opened to guests.
 */
export const LOVE_PUZZLE_CONTENT: LovePuzzleContent = {
  eyebrow: "a heart, in nine small pieces",
  title: "Love Puzzle",
  intro: "A little piece of my heart is waiting for you.",
  startLabel: "Start Puzzle",
  instruction:
    "Pick a piece from the tray, then tap the empty space where it belongs.",
  trayLabel: "Loose pieces",
  placedLabel: "pieces placed",
  hintLabel: "That piece belongs somewhere else. Try another space.",
  completedEyebrow: "every piece, in its place",
  completedTitle: "There it is — my whole heart.",
  completedLine:
    "Nine small pieces, one shape I would choose again and again. Keep this one close.",
  replayLabel: "Put it together again",
  isSampleContent: true,
};
