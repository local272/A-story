export interface VirtualGiftItem {
  id: string;
  ribbonLabel: string;
  title: string;
  message: string;
  tone: "blush" | "peach" | "rose";
  imagePath?: string;
  signedUrl?: string;
  isSample?: boolean;
}

export interface VirtualGiftsContent {
  eyebrow: string;
  title: string;
  intro: string;
  instruction: string;
  completedEyebrow: string;
  completedTitle: string;
  completedLine: string;
  replayLabel: string;
  isSampleContent: boolean;
  gifts: VirtualGiftItem[];
}

export interface ConfettiFireworksContent {
  eyebrow: string;
  title: string;
  intro: string;
  launchLabel: string;
  skyHint: string;
  celebrationTitle: string;
  celebrationLine: string;
  effectStyle?: "mixed" | "petals" | "sparkles" | "skyline";
  burstTarget?: number;
  replayLabel?: string;
  isSampleContent: boolean;
}

export interface FinalBirthdayMessageContent {
  eyebrow: string;
  title: string;
  sealedPrompt: string;
  openLabel: string;
  salutation: string;
  paragraphs: string[];
  closingSignature: string;
  replayLabel: string;
  isSampleContent: boolean;
}

export const VIRTUAL_GIFTS_CONTENT: VirtualGiftsContent = {
  eyebrow: "wrapped with love",
  title: "Little Gifts for You",
  intro:
    "Three small keepsakes tied in silk ribbon, waiting to be unwrapped one by one.",
  instruction: "Tap a wrapped box to untie its ribbon and see what is inside.",
  completedEyebrow: "all unwrapped",
  completedTitle: "Every little gift is yours.",
  completedLine:
    "Personal gift notes and real surprises will live here once entered in Owner Studio.",
  replayLabel: "Wrap them again",
  isSampleContent: true,
  gifts: [
    {
      id: "gift-1",
      ribbonLabel: "First Ribbon",
      title: "A Quiet Morning Together",
      message: "Sample gift placeholder — replace with your first personal surprise.",
      tone: "blush",
      isSample: true,
    },
    {
      id: "gift-2",
      ribbonLabel: "Second Ribbon",
      title: "A Kept Promise",
      message: "Sample gift placeholder — replace with your second personal surprise.",
      tone: "peach",
      isSample: true,
    },
    {
      id: "gift-3",
      ribbonLabel: "Third Ribbon",
      title: "One More Adventure",
      message: "Sample gift placeholder — replace with your third personal surprise.",
      tone: "rose",
      isSample: true,
    },
  ],
};

export const CONFETTI_FIREWORKS_CONTENT: ConfettiFireworksContent = {
  eyebrow: "under the evening sky",
  title: "Confetti & Fireworks",
  intro:
    "A soft celebration of rose petals and warm light for your birthday night.",
  launchLabel: "Send up a wish",
  skyHint: "Tap anywhere in the sky to bloom another burst of light.",
  celebrationTitle: "Here is to another year of us.",
  celebrationLine:
    "Custom celebration copy will appear here once personalized in Owner Studio.",
  isSampleContent: true,
};

export interface ProposalContent {
  eyebrow: string;
  question: string;
  intro: string;
  yesLabel: string;
  noLabel: string;
  noWhisper: string;
  acceptedEyebrow: string;
  acceptedTitle: string;
  acceptedLine: string;
  replayLabel: string;
  isSampleContent: boolean;
}

export const PROPOSAL_CONTENT: ProposalContent = {
  eyebrow: "one last question",
  question: "Will You Marry Me?",
  intro:
    "Sample proposal note — replace this with your own heartfelt words before opening this chapter.",
  yesLabel: "Yes, Forever",
  noLabel: "No",
  noWhisper: "My heart is only listening for Yes.",
  acceptedEyebrow: "forever begins",
  acceptedTitle: "You said yes.",
  acceptedLine:
    "Every chapter before this was leading right here, to the start of our forever.",
  replayLabel: "Replay this moment",
  isSampleContent: true,
};

export const FINAL_BIRTHDAY_MESSAGE_CONTENT: FinalBirthdayMessageContent = {
  eyebrow: "to end the night",
  title: "One Last Birthday Note",
  sealedPrompt:
    "One last letter, sealed softly in cream and rose, waiting at the end of the path.",
  openLabel: "Break the seal",
  salutation: "My love,",
  paragraphs: [
    "Sample dedication paragraph — replace this with your own final birthday letter in Owner Studio when ready.",
    "Every chapter along this garden path leads to this quiet note, written just for you.",
  ],
  closingSignature: "Forever yours",
  replayLabel: "Seal the note again",
  isSampleContent: true,
};
