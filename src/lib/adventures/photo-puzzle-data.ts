import type { PhotoPuzzleContent } from "@/lib/adventures/types";

/**
 * TEMPORARY DEVELOPMENT CONTENT.
 *
 * The photograph is a placeholder. The owner supplies the final photo and
 * closing message before this chapter is opened to guests.
 */
export const PHOTO_PUZZLE_CONTENT: PhotoPuzzleContent = {
  eyebrow: "a favorite moment, in nine pieces",
  title: "Our Photo Puzzle",
  intro: "A cherished photo is waiting to be put back together.",
  startLabel: "Begin Puzzle",
  instruction:
    "Pick a piece from the tray, then tap the empty space where it belongs.",
  trayLabel: "Loose pieces",
  placedLabel: "pieces placed",
  hintLabel: "That piece belongs somewhere else. Try another space.",
  completedEyebrow: "the whole picture",
  completedTitle: "There it is — our moment, whole again.",
  completedLine:
    "Nine small pieces, one memory I would keep forever. Keep this one close.",
  replayLabel: "Take it apart again",
  photoSrc: "/flowers/flower-07.png",
  photoAlt: "Temporary placeholder photograph for the puzzle",
  isSampleContent: true,
};
