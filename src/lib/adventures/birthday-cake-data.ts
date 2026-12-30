export const BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT = 19;

export interface BirthdayCakeJourneyPhoto {
  id: string;
  order: number;
  imagePath: string;
  signedUrl?: string;
  caption: string;
  alt: string;
  enabled: boolean;
}

export function createDefaultBirthdayCakeJourneyPhotos(): BirthdayCakeJourneyPhoto[] {
  return Array.from({ length: BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT }, (_, idx) => {
    const order = idx + 1;
    return {
      id: `memory-${String(order).padStart(2, "0")}`,
      order,
      imagePath: "",
      caption: "",
      alt: "",
      enabled: true,
    };
  });
}

export interface BirthdayCakeContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  intro: string;
  invitationLabel: string;
  wishPrompt: string;
  wishEyebrow: string;
  wishPlaceholder: string;
  wishSubmitLabel: string;
  wishKeptLabel: string;
  wishRevealPrefix: string;
  wishRevealSuffix: string;
  blowHint: string;
  candleEyebrow: string;
  candleLine: string;
  celebrationEyebrow: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  celebrationLine: string;
  finaleEyebrow: string;
  finaleTitle: string;
  finaleLine: string;
  finaleSignature: string;
  replayLabel: string;
  isSampleContent: boolean;
  lovedOneName: string;
  journeyPhotos?: BirthdayCakeJourneyPhoto[];
}

export const BIRTHDAY_CAKE_CONTENT: BirthdayCakeContent = {
  eyebrow: "the birthday night",
  title: "Birthday Cake & Candles",
  subtitle: "Make a wish & blow them out",
  intro:
    "One candle lit for a quiet breath, one wish held between two lips, one night that turns into a celebration.",
  invitationLabel: "Make a wish",
  wishPrompt: "What do you wish for",
  wishEyebrow: "hold it a moment",
  wishPlaceholder: "e.g. a year of slow Sundays at home",
  wishSubmitLabel: "Lock the wish",
  wishKeptLabel: "Your wish is kept",
  wishRevealPrefix: "May this wish sink in softly, and",
  wishRevealSuffix:
    "may you feel it arriving before you ever see it.",
  blowHint:
    "Tap a flame to blow out that candle. Or press Space to blow them all out.",
  candleEyebrow: "nineteen little lights",
  candleLine:
    "One for every month, every laugh, every quiet morning. Take your time with them.",
  celebrationEyebrow: "for you, tonight",
  celebrationTitle: "Happy Birthday!",
  celebrationSubtitle: "The candles are dark now. The wish is in the dark.",
  celebrationLine:
    "This bright, quiet moment is yours. May the year ahead feel like the same warm light.",
  finaleEyebrow: "a small dedication",
  finaleTitle: "You are the wish I keep making.",
  finaleLine:
    "Happy birthday to the one who makes ordinary days glow.",
  finaleSignature: "tonight, and every night after",
  replayLabel: "Re-light the candles",
  isSampleContent: true,
  lovedOneName: "my love",
  journeyPhotos: createDefaultBirthdayCakeJourneyPhotos(),
};
