export const PLANNED_EDITABLE_SLUGS = [
  "final-birthday-message",
  "future-chapter",
  "will-you-marry-me",
] as const;

export type PlannedEditableSlug = (typeof PLANNED_EDITABLE_SLUGS)[number];

export interface FutureChapterSection {
  id: string;
  horizon: string;
  heading: string;
  note: string;
}

export interface FutureChapterContent {
  eyebrow: string;
  title: string;
  description: string;
  badgeLabel: string;
  sections?: FutureChapterSection[];
  completedEyebrow?: string;
  completedTitle?: string;
  completedLine?: string;
  isSampleContent: boolean;
}

export interface PlannedFinalBirthdayMessageContent {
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

export interface PlannedProposalContent {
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

export type ProposalContent = PlannedProposalContent;

export interface PlannedChapterContentMap {
  "final-birthday-message": PlannedFinalBirthdayMessageContent;
  "future-chapter": FutureChapterContent;
  "will-you-marry-me": PlannedProposalContent;
}

export type AnyPlannedChapterPayload =
  PlannedChapterContentMap[PlannedEditableSlug];

export const DEFAULT_FUTURE_CHAPTER_CONTENT: FutureChapterContent = {
  eyebrow: "chapters yet to unfold",
  title: "Something Special Waiting",
  description:
    "A quiet look ahead at the seasons, mornings, and adventures still waiting for us.",
  badgeLabel: "Written for tomorrow",
  sections: [
    {
      id: "future-1",
      horizon: "Next Season",
      heading: "Unrushed Weekends",
      note: "Sample future note — replace with your first shared dream in Owner Studio.",
    },
    {
      id: "future-2",
      horizon: "Years Ahead",
      heading: "A Place of Our Own",
      note: "Sample future note — replace with a memory you hope to build together.",
    },
    {
      id: "future-3",
      horizon: "Always",
      heading: "Every Ordinary Day",
      note: "Sample future note — replace with a closing promise for the years ahead.",
    },
  ],
  completedEyebrow: "looking ahead",
  completedTitle: "Every tomorrow begins with us.",
  completedLine:
    "Whatever waits beyond this page, I want to walk into every season with you.",
  isSampleContent: true,
};

export const DEFAULT_FINAL_BIRTHDAY_MESSAGE: PlannedFinalBirthdayMessageContent =
  {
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

export const DEFAULT_PROPOSAL_CONTENT: PlannedProposalContent = {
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

export function isPlannedEditableSlug(
  value: string,
): value is PlannedEditableSlug {
  return (PLANNED_EDITABLE_SLUGS as readonly string[]).includes(value);
}

export function getDefaultPlannedChapterContent<S extends PlannedEditableSlug>(
  slug: S,
): PlannedChapterContentMap[S] {
  const map: PlannedChapterContentMap = {
    "final-birthday-message": DEFAULT_FINAL_BIRTHDAY_MESSAGE,
    "future-chapter": DEFAULT_FUTURE_CHAPTER_CONTENT,
    "will-you-marry-me": DEFAULT_PROPOSAL_CONTENT,
  };
  return structuredClone(map[slug]);
}

function reqStr(
  raw: unknown,
  label: string,
  maxLen: number,
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== "string") {
    return { ok: false, error: `${label} must be text.` };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: `${label} is required.` };
  }
  if (trimmed.length > maxLen) {
    return {
      ok: false,
      error: `${label} must be ${maxLen} characters or fewer.`,
    };
  }
  return { ok: true, value: trimmed };
}

export function validatePlannedChapterPayload<S extends PlannedEditableSlug>(
  slug: S,
  raw: unknown,
):
  | { ok: true; data: PlannedChapterContentMap[S] }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Chapter payload must be an object." };
  }
  const obj = raw as Record<string, unknown>;
  const isSampleContent = Boolean(obj.isSampleContent);

  if (slug === "final-birthday-message") {
    const eyebrow = reqStr(obj.eyebrow, "Eyebrow", 60);
    if (!eyebrow.ok) return eyebrow;
    const title = reqStr(obj.title, "Title", 100);
    if (!title.ok) return title;
    const sealedPrompt = reqStr(obj.sealedPrompt, "Sealed prompt", 260);
    if (!sealedPrompt.ok) return sealedPrompt;
    const openLabel = reqStr(obj.openLabel, "Open button label", 60);
    if (!openLabel.ok) return openLabel;
    const salutation = reqStr(obj.salutation, "Salutation", 80);
    if (!salutation.ok) return salutation;
    const closingSignature = reqStr(
      obj.closingSignature,
      "Closing signature",
      100,
    );
    if (!closingSignature.ok) return closingSignature;
    const replayLabel = reqStr(obj.replayLabel, "Replay button label", 60);
    if (!replayLabel.ok) return replayLabel;

    if (!Array.isArray(obj.paragraphs) || obj.paragraphs.length < 1 || obj.paragraphs.length > 8) {
      return {
        ok: false,
        error: "Final Birthday Note requires 1 to 8 paragraphs.",
      };
    }
    const paragraphs: string[] = [];
    for (let i = 0; i < obj.paragraphs.length; i += 1) {
      const p = reqStr(obj.paragraphs[i], `Paragraph ${i + 1}`, 1200);
      if (!p.ok) return p;
      paragraphs.push(p.value);
    }

    return {
      ok: true,
      data: {
        eyebrow: eyebrow.value,
        title: title.value,
        sealedPrompt: sealedPrompt.value,
        openLabel: openLabel.value,
        salutation: salutation.value,
        paragraphs,
        closingSignature: closingSignature.value,
        replayLabel: replayLabel.value,
        isSampleContent,
      } as PlannedChapterContentMap[S],
    };
  }

  if (slug === "future-chapter") {
    const eyebrow = reqStr(obj.eyebrow, "Eyebrow", 60);
    if (!eyebrow.ok) return eyebrow;
    const title = reqStr(obj.title, "Title", 100);
    if (!title.ok) return title;
    const description = reqStr(obj.description, "Description", 400);
    if (!description.ok) return description;
    const badgeLabel = reqStr(obj.badgeLabel, "Badge label", 60);
    if (!badgeLabel.ok) return badgeLabel;

    let sections: FutureChapterSection[] | undefined;
    if (Array.isArray(obj.sections)) {
      if (obj.sections.length < 1 || obj.sections.length > 6) {
        return {
          ok: false,
          error: "Future Chapter requires 1 to 6 future sections.",
        };
      }
      sections = [];
      for (let i = 0; i < obj.sections.length; i += 1) {
        const rawSec = obj.sections[i];
        if (!rawSec || typeof rawSec !== "object") {
          return { ok: false, error: `Section ${i + 1} is invalid.` };
        }
        const sec = rawSec as Record<string, unknown>;
        const horizon = reqStr(sec.horizon, `Section ${i + 1} horizon`, 60);
        if (!horizon.ok) return horizon;
        const heading = reqStr(sec.heading, `Section ${i + 1} heading`, 100);
        if (!heading.ok) return heading;
        const note = reqStr(sec.note, `Section ${i + 1} note`, 500);
        if (!note.ok) return note;
        sections.push({
          id:
            typeof sec.id === "string" && sec.id.trim()
              ? sec.id.trim()
              : `future-${i + 1}`,
          horizon: horizon.value,
          heading: heading.value,
          note: note.value,
        });
      }
    }

    const completedEyebrow =
      typeof obj.completedEyebrow === "string" && obj.completedEyebrow.trim()
        ? obj.completedEyebrow.trim().slice(0, 80)
        : DEFAULT_FUTURE_CHAPTER_CONTENT.completedEyebrow;
    const completedTitle =
      typeof obj.completedTitle === "string" && obj.completedTitle.trim()
        ? obj.completedTitle.trim().slice(0, 120)
        : DEFAULT_FUTURE_CHAPTER_CONTENT.completedTitle;
    const completedLine =
      typeof obj.completedLine === "string" && obj.completedLine.trim()
        ? obj.completedLine.trim().slice(0, 400)
        : DEFAULT_FUTURE_CHAPTER_CONTENT.completedLine;

    return {
      ok: true,
      data: {
        eyebrow: eyebrow.value,
        title: title.value,
        description: description.value,
        badgeLabel: badgeLabel.value,
        ...(sections ? { sections } : {}),
        completedEyebrow,
        completedTitle,
        completedLine,
        isSampleContent,
      } as PlannedChapterContentMap[S],
    };
  }

  // will-you-marry-me
  const eyebrow = reqStr(obj.eyebrow, "Eyebrow", 60);
  if (!eyebrow.ok) return eyebrow;
  const question = reqStr(obj.question, "Question", 120);
  if (!question.ok) return question;
  const intro = reqStr(obj.intro, "Introduction", 400);
  if (!intro.ok) return intro;
  const yesLabel = reqStr(obj.yesLabel, "Yes button label", 60);
  if (!yesLabel.ok) return yesLabel;
  const noLabel = reqStr(obj.noLabel, "No button label", 60);
  if (!noLabel.ok) return noLabel;
  const noWhisper = reqStr(obj.noWhisper, "No whisper text", 160);
  if (!noWhisper.ok) return noWhisper;
  const acceptedEyebrow = reqStr(obj.acceptedEyebrow, "Accepted eyebrow", 60);
  if (!acceptedEyebrow.ok) return acceptedEyebrow;
  const acceptedTitle = reqStr(obj.acceptedTitle, "Accepted title", 100);
  if (!acceptedTitle.ok) return acceptedTitle;
  const acceptedLine = reqStr(obj.acceptedLine, "Accepted message", 320);
  if (!acceptedLine.ok) return acceptedLine;
  const replayLabel = reqStr(obj.replayLabel, "Replay label", 60);
  if (!replayLabel.ok) return replayLabel;

  return {
    ok: true,
    data: {
      eyebrow: eyebrow.value,
      question: question.value,
      intro: intro.value,
      yesLabel: yesLabel.value,
      noLabel: noLabel.value,
      noWhisper: noWhisper.value,
      acceptedEyebrow: acceptedEyebrow.value,
      acceptedTitle: acceptedTitle.value,
      acceptedLine: acceptedLine.value,
      replayLabel: replayLabel.value,
      isSampleContent,
    } as PlannedChapterContentMap[S],
  };
}

export function checkPlannedChapterPublishReadiness<
  S extends PlannedEditableSlug,
>(
  slug: S,
  payload: PlannedChapterContentMap[S],
): { ok: true } | { ok: false; error: string } {
  if (payload.isSampleContent) {
    return {
      ok: false,
      error:
        "Uncheck 'Mark as sample content' after replacing temporary copy before publishing.",
    };
  }

  if (slug === "final-birthday-message") {
    const d = payload as PlannedFinalBirthdayMessageContent;
    if (
      d.paragraphs.some((p) =>
        p.includes("Sample dedication paragraph — replace this"),
      )
    ) {
      return {
        ok: false,
        error:
          "Final Birthday Note still contains the sample placeholder paragraph.",
      };
    }
  } else if (slug === "will-you-marry-me") {
    const d = payload as PlannedProposalContent;
    if (d.intro.includes("Sample proposal note — replace this")) {
      return {
        ok: false,
        error: "Proposal intro still matches the sample placeholder note.",
      };
    }
  }

  return { ok: true };
}
