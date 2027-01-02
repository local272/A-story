/**
 * Playful Adventures content types.
 *
 * Content is static for now. Sample entries are marked clearly so the
 * Owner Studio can replace them later without changing the components.
 */

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: QuizOption[];
  correctOptionId: string;
  /** True while the question uses clearly temporary development content. */
  isSample: boolean;
}

export interface QuizContent {
  eyebrow: string;
  title: string;
  intro: string;
  closingLine: string;
  /** True when any question still uses temporary development content. */
  isSampleContent: boolean;
  questions: QuizQuestion[];
}

export interface WheelSegment {
  id: string;
  /** Short label drawn on the wheel. */
  label: string;
  /** Surprise headline shown after the spin. */
  title: string;
  /** One or two sentences that describe the surprise. */
  note: string;
  /** True while the surprise uses clearly temporary development content. */
  isSample: boolean;
}

export interface ConstellationStar {
  id: string;
  /** Short name used by screen readers. */
  label: string;
  /** Position on the heart outline, in percent of the square stage. */
  xPct: number;
  yPct: number;
  /** Temporary romantic note revealed when the star is lit. */
  message: string;
  /** True while the note uses clearly temporary development content. */
  isSample: boolean;
}

export interface OurConstellationContent {
  eyebrow: string;
  title: string;
  intro: string;
  instruction: string;
  completedEyebrow: string;
  completedTitle: string;
  completedLine: string;
  replayLabel: string;
  /** True when the constellation still uses temporary development content. */
  isSampleContent: boolean;
  /** Stars listed in outline order, so joining neighbours draws the heart. */
  stars: ConstellationStar[];
}

export interface LovePuzzleContent {
  eyebrow: string;
  title: string;
  intro: string;
  startLabel: string;
  instruction: string;
  trayLabel: string;
  placedLabel: string;
  hintLabel: string;
  completedEyebrow: string;
  completedTitle: string;
  completedLine: string;
  replayLabel: string;
  /** True when the puzzle still uses temporary development content. */
  isSampleContent: boolean;
}

export interface PhotoPuzzleContent {
  eyebrow: string;
  title: string;
  intro: string;
  startLabel: string;
  instruction: string;
  trayLabel: string;
  placedLabel: string;
  hintLabel: string;
  completedEyebrow: string;
  completedTitle: string;
  completedLine: string;
  replayLabel: string;
  /** Temporary placeholder photo until the owner supplies the final one. */
  photoSrc: string;
  photoAlt: string;
  /** Optional caption shown beneath the completed photograph. */
  photoCaption?: string;
  /** Puzzle difficulty: 3x3 (9 pieces) or 4x4 (16 pieces). */
  gridSize?: 3 | 4;
  /** True when the puzzle still uses temporary development content. */
  isSampleContent: boolean;
}

export interface ScratchCard {
  id: string;
  /** Optional short heading on the card. */
  title?: string;
  /** Temporary promise or note revealed by the card. */
  message: string;
  /** True while the card uses clearly temporary development content. */
  isSample: boolean;
}

export interface ScratchCardsContent {
  eyebrow: string;
  title: string;
  intro: string;
  startLabel: string;
  instruction: string;
  completedEyebrow: string;
  completedTitle: string;
  completedLine: string;
  replayLabel: string;
  /** True when the cards still use temporary development content. */
  isSampleContent: boolean;
  cards: ScratchCard[];
}

export type TreasureHuntIllustration =
  | "flower"
  | "star"
  | "key"
  | "moon"
  | "heart";

export interface TreasureHuntClue {
  id: string;
  /** Short stage label, for example "Clue 1". */
  label: string;
  /** The riddle shown inside the clue card. */
  riddle: string;
  /** A gentle nudge that never gives the answer away. */
  hint: string;
  /** Answers that count as correct, after trimming and case folding. */
  answers: string[];
  /** Small illustration drawn beside the clue. */
  illustration: TreasureHuntIllustration;
  /** True while the clue uses clearly temporary development content. */
  isSample: boolean;
}

export interface TreasureHuntContent {
  eyebrow: string;
  title: string;
  intro: string;
  invitation: string;
  beginLabel: string;
  mapLabel: string;
  instruction: string;
  clueCountLabel: string;
  answerLabel: string;
  answerPlaceholder: string;
  submitLabel: string;
  hintRevealLabel: string;
  hintHideLabel: string;
  correctTitle: string;
  correctLine: string;
  wrongFeedback: string;
  nextLabel: string;
  treasureLabel: string;
  treasureEyebrow: string;
  treasureTitle: string;
  treasureLine: string;
  replayLabel: string;
  /** True when the hunt still uses temporary development content. */
  isSampleContent: boolean;
  clues: TreasureHuntClue[];
}

export interface SurpriseWheelContent {
  eyebrow: string;
  title: string;
  intro: string;
  spinLabel: string;
  spinningLabel: string;
  revealedEyebrow: string;
  keepLabel: string;
  replayLabel: string;
  completedTitle: string;
  completedLine: string;
  /** True when the wheel still uses temporary development content. */
  isSampleContent: boolean;
  segments: WheelSegment[];
}

export interface OpenWhenEnvelope {
  id: string;
  /** Short trigger phrase describing when to open the envelope. */
  theme: string;
  /** Heading displayed on the letter page. */
  heading: string;
  /** Temporary handwritten-style message revealed when opened. */
  body: string;
  /** True while the letter uses clearly temporary development content. */
  isSample: boolean;
}

export interface OpenWhenLettersContent {
  eyebrow: string;
  title: string;
  intro: string;
  invitation: string;
  startLabel: string;
  label: string;
  openedLabel: string;
  unopenedLabel: string;
  flapOpenLabel: string;
  flapClosedLabel: string;
  heading: string;
  closeLabel: string;
  returnLabel: string;
  replayLabel: string;
  /** True when the chapter still uses temporary development content. */
  isSampleContent: boolean;
  envelopes: OpenWhenEnvelope[];
}
