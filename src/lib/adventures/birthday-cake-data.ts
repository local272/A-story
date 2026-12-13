export interface BirthdayCakeContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  intro: string;
  invitationLabel: string;
  wishPrompt: string;
  wishPlaceholder: string;
  wishRevealPrefix: string;
  wishRevealSuffix: string;
  blowHint: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  celebrationLine: string;
  finaleEyebrow: string;
  finaleTitle: string;
  finaleLine: string;
  replayLabel: string;
  isSampleContent: boolean;
  lovedOneName: string;
}

export const BIRTHDAY_CAKE_CONTENT: BirthdayCakeContent = {
  eyebrow: "Scene A · the birthday night",
  title: "Birthday Cake & Candles",
  subtitle: "Make a wish & blow them out",
  intro:
    "One candle lit for a quiet breath, one wish held between two lips, one night that turns into a celebration.",
  invitationLabel: "Make a wish",
  wishPrompt: "What do you wish for",
  wishPlaceholder: "e.g. a year of slow Sundays at home",
  wishRevealPrefix: "May this wish sink in softly, and",
  wishRevealSuffix:
    "may you feel it arriving before you ever see it.",
  blowHint: "Click the candle flames, or press Space, to blow them out.",
  celebrationTitle: "Happy Birthday!",
  celebrationSubtitle: "The candles are dark now. The wish is in the dark.",
  celebrationLine:
    "This bright, quiet moment is yours. May the year ahead feel like the same warm light.",
  finaleEyebrow: "a small dedication",
  finaleTitle: "You are the wish I keep making.",
  finaleLine:
    "Happy birthday to the one who makes ordinary days glow.",
  replayLabel: "Re-light the candles",
  isSampleContent: true,
  lovedOneName: "my love",
};
