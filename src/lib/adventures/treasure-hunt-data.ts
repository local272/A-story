import type { TreasureHuntContent } from "@/lib/adventures/types";

/**
 * TEMPORARY DEVELOPMENT CONTENT.
 *
 * These clues, hints and the final treasure message are samples only.
 * They do not describe real hiding places or gifts. Replace them with
 * your own entries before the hunt is opened to guests.
 */
export const TREASURE_HUNT_CONTENT: TreasureHuntContent = {
  eyebrow: "five little clues, one hidden treasure",
  title: "The Garden Treasure Hunt",
  intro:
    "A map arrived this morning, sealed with wax and smelling faintly of roses. Someone has hidden something for you among the blooms.",
  invitation:
    "Follow five small clues. Each one leads a little closer to the treasure. Take your time — the garden is patient.",
  beginLabel: "Begin the Hunt",
  mapLabel: "A sealed treasure map with a glowing compass",
  instruction:
    "Read the clue, then type your answer below. A wrong guess costs nothing, and a hint is always waiting.",
  clueCountLabel: "clues found",
  answerLabel: "Your answer",
  answerPlaceholder: "Whisper your guess here…",
  submitLabel: "Check my answer",
  hintRevealLabel: "Show a hint",
  hintHideLabel: "Hide the hint",
  correctTitle: "One clue found.",
  correctLine: "The map glows a little warmer. Keep going, my love.",
  wrongFeedback:
    "Not quite — the garden is keeping this one close. Read the clue once more and try another word. Or ask for a hint.",
  nextLabel: "Follow the next clue",
  treasureLabel: "Open the treasure",
  treasureEyebrow: "five clues, one heart",
  treasureTitle: "You found it — the treasure was us.",
  treasureLine:
    "No gold, no jewels. Just a map that led me back to you, and a heart that was yours the whole time. Keep this one close.",
  replayLabel: "Hide the treasure and hunt again",
  isSampleContent: true,
  clues: [
    {
      id: "sample-clue-flower",
      label: "Clue 1",
      riddle:
        "I have petals, not pages. I open my face to the morning sun and I was the first thing I ever brought you. What am I?",
      hint: "You are standing in the middle of a whole garden of them.",
      answers: ["flower", "flowers", "rose", "roses", "a flower", "a rose"],
      illustration: "flower",
      isSample: true,
    },
    {
      id: "sample-clue-moon",
      label: "Clue 2",
      riddle:
        "I change my shape but never lose my place. I pull the sea, and I have watched you fall asleep more nights than I can count. What am I?",
      hint: "Look up after dark. I am the brightest thing in a quiet sky.",
      answers: ["moon", "the moon", "full moon"],
      illustration: "moon",
      isSample: true,
    },
    {
      id: "sample-clue-key",
      label: "Clue 3",
      riddle:
        "I am small and silver. I open a door that is not a house, and I keep something safe that only two people know. What am I?",
      hint: "You carry me on a ring, and I click in a lock.",
      answers: ["key", "a key", "keys"],
      illustration: "key",
      isSample: true,
    },
    {
      id: "sample-clue-star",
      label: "Clue 4",
      riddle:
        "I am old, I am far, and I twinkle on a clear night. We once named one together and promised to keep looking up. What am I?",
      hint: "Make a wish on me. There are thousands of me overhead.",
      answers: ["star", "stars", "a star"],
      illustration: "star",
      isSample: true,
    },
    {
      id: "sample-clue-heart",
      label: "Clue 5",
      riddle:
        "I cannot be bought, wrapped or posted. I grow when you say me out loud, and I am the only treasure worth the walk. What am I?",
      hint: "You have heard me a thousand times, and I still make you smile.",
      answers: ["love", "i love you", "our love"],
      illustration: "heart",
      isSample: true,
    },
  ],
};
