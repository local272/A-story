import {
  BIRTHDAY_CAKE_CONTENT,
  BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT,
  createDefaultBirthdayCakeJourneyPhotos,
  type BirthdayCakeContent,
  type BirthdayCakeJourneyPhoto,
} from "@/lib/adventures/birthday-cake-data";
import {
  CONFETTI_FIREWORKS_CONTENT,
  VIRTUAL_GIFTS_CONTENT,
  type ConfettiFireworksContent,
  type VirtualGiftsContent,
} from "@/lib/adventures/planned-chapters-data";
import { OUR_CONSTELLATION_CONTENT } from "@/lib/adventures/constellation-data";
import { LOVE_PUZZLE_CONTENT } from "@/lib/adventures/love-puzzle-data";
import { OPEN_WHEN_LETTERS_CONTENT } from "@/lib/adventures/open-when-letters-data";
import { PHOTO_PUZZLE_CONTENT } from "@/lib/adventures/photo-puzzle-data";
import { SCRATCH_CARDS_CONTENT } from "@/lib/adventures/scratch-cards-data";
import { SURPRISE_WHEEL_CONTENT } from "@/lib/adventures/surprise-wheel-data";
import { TREASURE_HUNT_CONTENT } from "@/lib/adventures/treasure-hunt-data";
import type {
  LovePuzzleContent,
  OpenWhenLettersContent,
  OurConstellationContent,
  PhotoPuzzleContent,
  ScratchCardsContent,
  SurpriseWheelContent,
  TreasureHuntContent,
  TreasureHuntIllustration,
} from "@/lib/adventures/types";
import { isValidStoryMediaPath } from "@/lib/media/storage-path";

export const CMS_MANAGED_CHAPTER_SLUGS = [
  "treasure-hunt",
  "photo-puzzle",
  "scratch-cards",
  "wheel-of-wishes",
  "our-constellation",
  "personal-letter",
  "open-when-letters",
  "virtual-gifts",
  "birthday-cake",
  "confetti-fireworks",
] as const;

export type CmsManagedChapterSlug = (typeof CMS_MANAGED_CHAPTER_SLUGS)[number];

export interface ChapterContentMap {
  "treasure-hunt": TreasureHuntContent;
  "photo-puzzle": PhotoPuzzleContent;
  "scratch-cards": ScratchCardsContent;
  "wheel-of-wishes": SurpriseWheelContent;
  "our-constellation": OurConstellationContent;
  "personal-letter": LovePuzzleContent;
  "open-when-letters": OpenWhenLettersContent;
  "virtual-gifts": VirtualGiftsContent;
  "birthday-cake": BirthdayCakeContent;
  "confetti-fireworks": ConfettiFireworksContent;
}

export type AnyChapterPayload = ChapterContentMap[CmsManagedChapterSlug];

export function isCmsManagedChapterSlug(
  value: string,
): value is CmsManagedChapterSlug {
  return (CMS_MANAGED_CHAPTER_SLUGS as readonly string[]).includes(value);
}

export function getDefaultChapterContent<S extends CmsManagedChapterSlug>(
  slug: S,
): ChapterContentMap[S] {
  const map: ChapterContentMap = {
    "treasure-hunt": TREASURE_HUNT_CONTENT,
    "photo-puzzle": PHOTO_PUZZLE_CONTENT,
    "scratch-cards": SCRATCH_CARDS_CONTENT,
    "wheel-of-wishes": SURPRISE_WHEEL_CONTENT,
    "our-constellation": OUR_CONSTELLATION_CONTENT,
    "personal-letter": LOVE_PUZZLE_CONTENT,
    "open-when-letters": OPEN_WHEN_LETTERS_CONTENT,
    "virtual-gifts": VIRTUAL_GIFTS_CONTENT,
    "birthday-cake": BIRTHDAY_CAKE_CONTENT,
    "confetti-fireworks": CONFETTI_FIREWORKS_CONTENT,
  };
  return structuredClone(map[slug]);
}

export const PLACEHOLDER_IMAGE_PATHS = new Set<string>([
  "/flowers/flower-07.png",
]);

export function isPlaceholderImageSrc(src: string | null | undefined): boolean {
  if (!src || !src.trim()) return true;
  return PLACEHOLDER_IMAGE_PATHS.has(src.trim());
}

const SAFE_LOCAL_ASSET_PATTERN =
  /^\/(?!\/)[a-zA-Z0-9][a-zA-Z0-9._/-]*\.(jpg|jpeg|png|webp|gif)$/i;

export function isValidPhotoPuzzleSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed || trimmed !== src) return false;
  if (
    trimmed.includes("..") ||
    trimmed.includes("\\") ||
    trimmed.includes("?") ||
    trimmed.includes("#") ||
    trimmed.includes("%") ||
    trimmed.startsWith("//") ||
    /^https?:/i.test(trimmed) ||
    /^data:/i.test(trimmed) ||
    /^javascript:/i.test(trimmed)
  ) {
    return false;
  }
  return SAFE_LOCAL_ASSET_PATTERN.test(trimmed) || isValidStoryMediaPath(trimmed);
}

export interface ChapterValidationResult<T = AnyChapterPayload> {
  ok: boolean;
  errors: string[];
  data?: T;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function requireText(
  record: Record<string, unknown>,
  key: string,
  label: string,
  maxLength: number,
  errors: string[],
  fallback?: string,
): string {
  const raw = record[key];
  const value = typeof raw === "string" ? raw.trim() : (fallback ?? "");
  if (!value) {
    errors.push(`${label} is required.`);
  } else if (value.length > maxLength) {
    errors.push(`${label} must be ${maxLength} characters or fewer.`);
  }
  return value;
}

function optionalText(
  record: Record<string, unknown>,
  key: string,
  label: string,
  maxLength: number,
  errors: string[],
  fallback = "",
): string {
  const raw = record[key];
  const value = typeof raw === "string" ? raw.trim() : fallback;
  if (value.length > maxLength) {
    errors.push(`${label} must be ${maxLength} characters or fewer.`);
  }
  return value;
}

function requireUniqueId(
  record: Record<string, unknown>,
  label: string,
  seen: Set<string>,
  errors: string[],
  fallbackId?: string,
): string {
  const raw = typeof record.id === "string" ? record.id.trim() : "";
  const id = raw || fallbackId || "";
  if (!id) {
    errors.push(`${label} ID is required.`);
    return "";
  }
  if (id.length > 80) {
    errors.push(`${label} ID must be 80 characters or fewer.`);
  }
  if (seen.has(id)) {
    errors.push(`Duplicate ID "${id}" found in ${label}. IDs must be unique.`);
  } else {
    seen.add(id);
  }
  return id;
}

const VALID_ILLUSTRATIONS = new Set<TreasureHuntIllustration>([
  "flower",
  "star",
  "key",
  "moon",
  "heart",
]);

export function validateChapterPayload(
  slug: CmsManagedChapterSlug,
  rawPayload: unknown,
): ChapterValidationResult {
  const record = asRecord(rawPayload);
  if (!record) {
    return { ok: false, errors: ["Chapter content must be an object."] };
  }

  const errors: string[] = [];

  switch (slug) {
    case "treasure-hunt": {
      const defaults = TREASURE_HUNT_CONTENT;
      const rawClues = Array.isArray(record.clues) ? record.clues : [];
      if (rawClues.length !== 5) {
        errors.push("Treasure Hunt must contain exactly 5 clues.");
      }
      const seenIds = new Set<string>();
      const clues = rawClues.map((entry, idx) => {
        const c = asRecord(entry) ?? {};
        const illustrationRaw =
          typeof c.illustration === "string" ? c.illustration : "flower";
        const illustration: TreasureHuntIllustration = VALID_ILLUSTRATIONS.has(
          illustrationRaw as TreasureHuntIllustration,
        )
          ? (illustrationRaw as TreasureHuntIllustration)
          : "flower";
        const answers = Array.isArray(c.answers)
          ? c.answers
              .filter((a): a is string => typeof a === "string")
              .map((a) => a.trim())
              .filter(Boolean)
          : [];
        if (answers.length === 0) {
          errors.push(`Clue ${idx + 1} needs at least one accepted answer.`);
        }
        return {
          id: requireUniqueId(c, `Clue ${idx + 1}`, seenIds, errors),
          label: requireText(c, "label", `Clue ${idx + 1} label`, 60, errors),
          riddle: requireText(c, "riddle", `Clue ${idx + 1} riddle`, 500, errors),
          hint: requireText(c, "hint", `Clue ${idx + 1} hint`, 300, errors),
          answers: answers.slice(0, 12),
          illustration,
          isSample: Boolean(c.isSample),
        };
      });

      const data: TreasureHuntContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 500, errors, defaults.intro),
        invitation: optionalText(record, "invitation", "Invitation", 500, errors, defaults.invitation),
        beginLabel: optionalText(record, "beginLabel", "Begin label", 60, errors, defaults.beginLabel),
        instruction: optionalText(record, "instruction", "Instruction", 300, errors, defaults.instruction),
        treasureEyebrow: optionalText(record, "treasureEyebrow", "Treasure eyebrow", 120, errors, defaults.treasureEyebrow),
        treasureTitle: requireText(record, "treasureTitle", "Treasure title", 160, errors, defaults.treasureTitle),
        treasureLine: requireText(record, "treasureLine", "Treasure message", 600, errors, defaults.treasureLine),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
        clues,
      };
      return { ok: errors.length === 0, errors, data };
    }

    case "photo-puzzle": {
      const defaults = PHOTO_PUZZLE_CONTENT;
      const photoSrc = requireText(record, "photoSrc", "Photo source", 300, errors, defaults.photoSrc);
      if (photoSrc && !isValidPhotoPuzzleSrc(photoSrc)) {
        errors.push(
          "Photo source must be a local image asset path (e.g. /images/photo.jpg) or a validated story-media object path (timeline/... or memories/...). External URLs and protocol-relative URLs are not allowed.",
        );
      }
      const gridSize: 3 | 4 = record.gridSize === 4 ? 4 : 3;
      const photoCaption = optionalText(record, "photoCaption", "Photo caption", 240, errors, "");
      const data: PhotoPuzzleContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 400, errors, defaults.intro),
        startLabel: optionalText(record, "startLabel", "Start label", 60, errors, defaults.startLabel),
        instruction: optionalText(record, "instruction", "Instruction", 300, errors, defaults.instruction),
        trayLabel: optionalText(record, "trayLabel", "Tray label", 80, errors, defaults.trayLabel),
        placedLabel: optionalText(record, "placedLabel", "Placed label", 80, errors, defaults.placedLabel),
        hintLabel: optionalText(record, "hintLabel", "Hint message", 200, errors, defaults.hintLabel),
        completedEyebrow: optionalText(record, "completedEyebrow", "Completed eyebrow", 120, errors, defaults.completedEyebrow),
        photoSrc,
        photoAlt: requireText(record, "photoAlt", "Photo alt text", 200, errors, defaults.photoAlt),
        ...(photoCaption ? { photoCaption } : {}),
        gridSize,
        completedTitle: requireText(record, "completedTitle", "Completed title", 160, errors, defaults.completedTitle),
        completedLine: requireText(record, "completedLine", "Completed message", 500, errors, defaults.completedLine),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
      };
      return { ok: errors.length === 0, errors, data };
    }

    case "scratch-cards": {
      const defaults = SCRATCH_CARDS_CONTENT;
      const rawCards = Array.isArray(record.cards) ? record.cards : [];
      if (rawCards.length < 3 || rawCards.length > 10) {
        errors.push("Scratch Cards must contain 3 to 10 cards.");
      }
      const seenIds = new Set<string>();
      const cards = rawCards.map((entry, idx) => {
        const c = asRecord(entry) ?? {};
        const title = optionalText(c, "title", `Card ${idx + 1} title`, 80, errors, "");
        return {
          id: requireUniqueId(c, `Card ${idx + 1}`, seenIds, errors),
          ...(title ? { title } : {}),
          message: requireText(c, "message", `Card ${idx + 1} message`, 300, errors),
          isSample: Boolean(c.isSample),
        };
      });
      const data: ScratchCardsContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 400, errors, defaults.intro),
        startLabel: optionalText(record, "startLabel", "Start label", 60, errors, defaults.startLabel),
        instruction: optionalText(record, "instruction", "Instruction", 300, errors, defaults.instruction),
        completedEyebrow: optionalText(record, "completedEyebrow", "Completed eyebrow", 120, errors, defaults.completedEyebrow),
        completedTitle: requireText(record, "completedTitle", "Completed title", 160, errors, defaults.completedTitle),
        completedLine: requireText(record, "completedLine", "Completed message", 500, errors, defaults.completedLine),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
        cards,
      };
      return { ok: errors.length === 0, errors, data };
    }

    case "wheel-of-wishes": {
      const defaults = SURPRISE_WHEEL_CONTENT;
      const rawSegments = Array.isArray(record.segments) ? record.segments : [];
      if (rawSegments.length < 4 || rawSegments.length > 12) {
        errors.push("Surprise Wheel must contain 4 to 12 segments.");
      }
      const seenIds = new Set<string>();
      const segments = rawSegments.map((entry, idx) => {
        const s = asRecord(entry) ?? {};
        return {
          id: requireUniqueId(s, `Segment ${idx + 1}`, seenIds, errors),
          label: requireText(s, "label", `Segment ${idx + 1} label`, 40, errors),
          title: requireText(s, "title", `Segment ${idx + 1} title`, 120, errors),
          note: requireText(s, "note", `Segment ${idx + 1} note`, 300, errors),
          isSample: Boolean(s.isSample),
        };
      });
      const data: SurpriseWheelContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 400, errors, defaults.intro),
        spinLabel: optionalText(record, "spinLabel", "Spin label", 60, errors, defaults.spinLabel),
        completedTitle: requireText(record, "completedTitle", "Completed title", 160, errors, defaults.completedTitle),
        completedLine: requireText(record, "completedLine", "Completed message", 500, errors, defaults.completedLine),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
        segments,
      };
      return { ok: errors.length === 0, errors, data };
    }

    case "our-constellation": {
      const defaults = OUR_CONSTELLATION_CONTENT;
      const rawStars = Array.isArray(record.stars) ? record.stars : [];
      if (rawStars.length !== defaults.stars.length) {
        errors.push(`Our Constellation must contain exactly ${defaults.stars.length} stars.`);
      }
      const seenIds = new Set<string>();
      const stars = defaults.stars.map((defaultStar, idx) => {
        const s = asRecord(rawStars[idx]) ?? {};
        return {
          ...defaultStar,
          id: requireUniqueId(s, `Star ${idx + 1}`, seenIds, errors, defaultStar.id),
          label: requireText(s, "label", `Star ${idx + 1} label`, 60, errors, defaultStar.label),
          message: requireText(s, "message", `Star ${idx + 1} message`, 300, errors),
          isSample: Boolean(s.isSample),
        };
      });
      const data: OurConstellationContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 400, errors, defaults.intro),
        instruction: optionalText(record, "instruction", "Instruction", 300, errors, defaults.instruction),
        completedEyebrow: optionalText(record, "completedEyebrow", "Completed eyebrow", 120, errors, defaults.completedEyebrow),
        completedTitle: requireText(record, "completedTitle", "Completed title", 160, errors, defaults.completedTitle),
        completedLine: requireText(record, "completedLine", "Completed message", 500, errors, defaults.completedLine),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
        stars,
      };
      return { ok: errors.length === 0, errors, data };
    }

    case "personal-letter": {
      const defaults = LOVE_PUZZLE_CONTENT;
      const data: LovePuzzleContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 400, errors, defaults.intro),
        startLabel: optionalText(record, "startLabel", "Start label", 60, errors, defaults.startLabel),
        instruction: optionalText(record, "instruction", "Instruction", 300, errors, defaults.instruction),
        completedEyebrow: optionalText(record, "completedEyebrow", "Completed eyebrow", 120, errors, defaults.completedEyebrow),
        completedTitle: requireText(record, "completedTitle", "Completed title", 160, errors, defaults.completedTitle),
        completedLine: requireText(record, "completedLine", "Completed message", 600, errors, defaults.completedLine),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
      };
      return { ok: errors.length === 0, errors, data };
    }

    case "open-when-letters": {
      const defaults = OPEN_WHEN_LETTERS_CONTENT;
      const rawEnvelopes = Array.isArray(record.envelopes) ? record.envelopes : [];
      if (rawEnvelopes.length < 1 || rawEnvelopes.length > 10) {
        errors.push("Open When Letters must contain 1 to 10 envelopes.");
      }
      const seenIds = new Set<string>();
      const envelopes = rawEnvelopes.map((entry, idx) => {
        const e = asRecord(entry) ?? {};
        return {
          id: requireUniqueId(e, `Envelope ${idx + 1}`, seenIds, errors),
          theme: requireText(e, "theme", `Envelope ${idx + 1} theme`, 120, errors),
          heading: requireText(e, "heading", `Envelope ${idx + 1} heading`, 160, errors),
          body: requireText(e, "body", `Envelope ${idx + 1} letter body`, 5000, errors),
          isSample: Boolean(e.isSample),
        };
      });
      const data: OpenWhenLettersContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 500, errors, defaults.intro),
        invitation: optionalText(record, "invitation", "Invitation", 500, errors, defaults.invitation),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
        envelopes,
      };
      return { ok: errors.length === 0, errors, data };
    }

    case "birthday-cake": {
      const defaults = BIRTHDAY_CAKE_CONTENT;
      let journeyPhotos: BirthdayCakeJourneyPhoto[] =
        createDefaultBirthdayCakeJourneyPhotos();
      if (record.journeyPhotos !== undefined) {
        if (!Array.isArray(record.journeyPhotos)) {
          errors.push("Birthday Cake journeyPhotos must be an array of 19 slots.");
        } else {
          if (record.journeyPhotos.length !== BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT) {
            errors.push(
              `Birthday Cake journeyPhotos must contain exactly ${BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT} slots.`,
            );
          }
          const validIds = new Set(
            Array.from(
              { length: BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT },
              (_, i) => `memory-${String(i + 1).padStart(2, "0")}`,
            ),
          );
          const seenIds = new Set<string>();
          const seenOrders = new Set<number>();
          const seenImagePaths = new Set<string>();
          const validated: BirthdayCakeJourneyPhoto[] = [];
          record.journeyPhotos.forEach((rawSlot, idx) => {
            const slot = asRecord(rawSlot) ?? {};
            const expectedOrder = idx + 1;
            const id = typeof slot.id === "string" ? slot.id.trim() : "";
            const order =
              typeof slot.order === "number" && Number.isInteger(slot.order)
                ? slot.order
                : -1;

            if (order < 1 || order > BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT) {
              errors.push(`Slot ${expectedOrder}: order must be an integer between 1 and 19.`);
            } else if (seenOrders.has(order)) {
              errors.push(`Slot ${expectedOrder}: duplicate order ${order}.`);
            } else {
              seenOrders.add(order);
            }

            if (!id || !validIds.has(id)) {
              errors.push(
                `Slot ${expectedOrder}: id must be one of memory-01 through memory-19.`,
              );
            } else if (seenIds.has(id)) {
              errors.push(`Slot ${expectedOrder}: duplicate id "${id}".`);
            } else {
              seenIds.add(id);
            }

            if (typeof slot.imagePath !== "string") {
              errors.push(`Slot ${expectedOrder}: imagePath must be a string.`);
            }
            const imagePath =
              typeof slot.imagePath === "string" ? slot.imagePath.trim() : "";
            if (imagePath && !isValidStoryMediaPath(imagePath)) {
              errors.push(
                `Slot ${expectedOrder}: imagePath must be empty or a valid story-media path.`,
              );
            } else if (imagePath) {
              if (seenImagePaths.has(imagePath)) {
                errors.push(
                  `Slot ${expectedOrder}: duplicate photo "${imagePath}" is already assigned to another memory slot.`,
                );
              } else {
                seenImagePaths.add(imagePath);
              }
            }

            if (slot.caption !== undefined && typeof slot.caption !== "string") {
              errors.push(`Slot ${expectedOrder}: caption must be a string.`);
            }
            if (slot.alt !== undefined && typeof slot.alt !== "string") {
              errors.push(`Slot ${expectedOrder}: alt must be a string.`);
            }
            if (slot.enabled !== undefined && typeof slot.enabled !== "boolean") {
              errors.push(`Slot ${expectedOrder}: enabled must be a boolean.`);
            }

            const caption = optionalText(
              slot,
              "caption",
              `Slot ${expectedOrder} caption`,
              300,
              errors,
              "",
            );
            const alt = optionalText(
              slot,
              "alt",
              `Slot ${expectedOrder} alt`,
              200,
              errors,
              "",
            );

            validated.push({
              id: id || `memory-${String(expectedOrder).padStart(2, "0")}`,
              order: order >= 1 ? order : expectedOrder,
              imagePath,
              caption,
              alt,
              enabled: slot.enabled === undefined ? true : Boolean(slot.enabled),
            });
          });
          journeyPhotos = validated.sort((a, b) => a.order - b.order);
        }
      }

      const data: BirthdayCakeContent = {
        ...defaults,
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 120, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        subtitle: requireText(record, "subtitle", "Subtitle", 200, errors, defaults.subtitle),
        intro: requireText(record, "intro", "Intro", 500, errors, defaults.intro),
        wishPrompt: requireText(record, "wishPrompt", "Wish prompt", 160, errors, defaults.wishPrompt),
        wishEyebrow: optionalText(record, "wishEyebrow", "Wish eyebrow", 120, errors, defaults.wishEyebrow),
        wishPlaceholder: optionalText(record, "wishPlaceholder", "Wish placeholder", 200, errors, defaults.wishPlaceholder),
        wishSubmitLabel: optionalText(record, "wishSubmitLabel", "Wish submit label", 60, errors, defaults.wishSubmitLabel),
        wishKeptLabel: optionalText(record, "wishKeptLabel", "Wish kept label", 80, errors, defaults.wishKeptLabel),
        wishRevealPrefix: optionalText(record, "wishRevealPrefix", "Wish reveal prefix", 160, errors, defaults.wishRevealPrefix),
        wishRevealSuffix: optionalText(record, "wishRevealSuffix", "Wish reveal suffix", 160, errors, defaults.wishRevealSuffix),
        blowHint: optionalText(record, "blowHint", "Blow hint", 300, errors, defaults.blowHint),
        candleEyebrow: optionalText(record, "candleEyebrow", "Candle eyebrow", 120, errors, defaults.candleEyebrow),
        candleLine: requireText(record, "candleLine", "Candle line", 400, errors, defaults.candleLine),
        celebrationEyebrow: optionalText(record, "celebrationEyebrow", "Celebration eyebrow", 120, errors, defaults.celebrationEyebrow),
        celebrationTitle: requireText(record, "celebrationTitle", "Celebration title", 160, errors, defaults.celebrationTitle),
        celebrationSubtitle: requireText(record, "celebrationSubtitle", "Celebration subtitle", 240, errors, defaults.celebrationSubtitle),
        celebrationLine: requireText(record, "celebrationLine", "Celebration message", 500, errors, defaults.celebrationLine),
        finaleEyebrow: optionalText(record, "finaleEyebrow", "Finale eyebrow", 120, errors, defaults.finaleEyebrow),
        finaleTitle: requireText(record, "finaleTitle", "Finale title", 160, errors, defaults.finaleTitle),
        finaleLine: requireText(record, "finaleLine", "Finale message", 500, errors, defaults.finaleLine),
        finaleSignature: optionalText(record, "finaleSignature", "Finale signature", 160, errors, defaults.finaleSignature),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 80, errors, defaults.replayLabel),
        lovedOneName: optionalText(record, "lovedOneName", "Loved one name", 80, errors, defaults.lovedOneName),
        isSampleContent: Boolean(record.isSampleContent),
        journeyPhotos,
      };
      return { ok: errors.length === 0, errors, data };
    }
    case "virtual-gifts": {
      const defaults = getDefaultChapterContent("virtual-gifts");
      const rawGifts = Array.isArray(record.gifts) ? record.gifts : [];
      if (rawGifts.length < 1 || rawGifts.length > 6) {
        errors.push("Virtual Gifts requires between 1 and 6 gifts.");
      }
      const gifts = rawGifts.map((entry, idx) => {
        const g = asRecord(entry) ?? {};
        const tone: "blush" | "peach" | "rose" =
          g.tone === "blush" || g.tone === "peach" || g.tone === "rose"
            ? g.tone
            : "blush";
        const rawImagePath =
          typeof g.imagePath === "string" ? g.imagePath.trim() : "";
        if (rawImagePath && !isValidPhotoPuzzleSrc(rawImagePath)) {
          errors.push(
            `Gift ${idx + 1} image must be a valid story-media path (memories/... or timeline/...) or local /images/... path.`,
          );
        }
        return {
          id:
            typeof g.id === "string" && g.id.trim()
              ? g.id.trim()
              : `gift-${idx + 1}`,
          ribbonLabel: requireText(
            g,
            "ribbonLabel",
            `Gift ${idx + 1} ribbon label`,
            60,
            errors,
          ),
          title: requireText(g, "title", `Gift ${idx + 1} title`, 120, errors),
          message: requireText(
            g,
            "message",
            `Gift ${idx + 1} message`,
            600,
            errors,
          ),
          tone,
          ...(rawImagePath ? { imagePath: rawImagePath } : {}),
          isSample: Boolean(g.isSample),
        };
      });
      const data: VirtualGiftsContent = {
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 100, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 400, errors, defaults.intro),
        instruction: optionalText(record, "instruction", "Instruction", 240, errors, defaults.instruction),
        completedEyebrow: optionalText(record, "completedEyebrow", "Completed eyebrow", 100, errors, defaults.completedEyebrow),
        completedTitle: requireText(record, "completedTitle", "Completed title", 160, errors, defaults.completedTitle),
        completedLine: requireText(record, "completedLine", "Completed message", 400, errors, defaults.completedLine),
        replayLabel: optionalText(record, "replayLabel", "Replay label", 60, errors, defaults.replayLabel),
        isSampleContent: Boolean(record.isSampleContent),
        gifts,
      };
      return { ok: errors.length === 0, errors, data };
    }
    case "confetti-fireworks": {
      const defaults = getDefaultChapterContent("confetti-fireworks");
      const effectStyle: "mixed" | "petals" | "sparkles" | "skyline" =
        record.effectStyle === "petals" ||
        record.effectStyle === "sparkles" ||
        record.effectStyle === "skyline"
          ? record.effectStyle
          : "mixed";
      const rawBurstTarget = Number(record.burstTarget);
      const burstTarget =
        Number.isInteger(rawBurstTarget) && rawBurstTarget >= 3 && rawBurstTarget <= 12
          ? rawBurstTarget
          : 5;
      const replayLabel = optionalText(
        record,
        "replayLabel",
        "Replay label",
        60,
        errors,
        "Celebrate again",
      );
      const data: ConfettiFireworksContent = {
        eyebrow: optionalText(record, "eyebrow", "Eyebrow", 100, errors, defaults.eyebrow),
        title: requireText(record, "title", "Title", 120, errors, defaults.title),
        intro: requireText(record, "intro", "Intro", 400, errors, defaults.intro),
        launchLabel: requireText(record, "launchLabel", "Launch button label", 80, errors, defaults.launchLabel),
        skyHint: optionalText(record, "skyHint", "Sky hint", 160, errors, defaults.skyHint),
        celebrationTitle: requireText(record, "celebrationTitle", "Celebration title", 160, errors, defaults.celebrationTitle),
        celebrationLine: requireText(record, "celebrationLine", "Celebration line", 400, errors, defaults.celebrationLine),
        effectStyle,
        burstTarget,
        replayLabel,
        isSampleContent: Boolean(record.isSampleContent),
      };
      return { ok: errors.length === 0, errors, data };
    }
  }
}

/**
 * Layered server-side check against known static sample fixtures.
 * Even if a client strips `isSampleContent` / `isSample` flags, exact matches
 * to the shipped temporary sample content cannot be published.
 *
 * Limitation: This catches unchanged known sample fixtures, not arbitrary
 * owner-authored placeholder prose like "TODO" or "test".
 */
export function findSampleFixtureMatches(
  slug: CmsManagedChapterSlug,
  data: AnyChapterPayload,
): string[] {
  const defaults = getDefaultChapterContent(slug);
  const matches: string[] = [];

  switch (slug) {
    case "treasure-hunt": {
      const d = data as TreasureHuntContent;
      const def = defaults as TreasureHuntContent;
      const defaultRiddles = new Set(def.clues.map((c) => c.riddle.trim()));
      const matching = d.clues.filter((c) => defaultRiddles.has(c.riddle.trim())).length;
      if (matching > 0) {
        matches.push(`${matching} Treasure Hunt clue(s) still match the sample fixture riddles.`);
      }
      if (d.treasureLine.trim() === def.treasureLine.trim()) {
        matches.push("Treasure final message still matches the sample fixture.");
      }
      break;
    }
    case "photo-puzzle": {
      const d = data as PhotoPuzzleContent;
      const def = defaults as PhotoPuzzleContent;
      if (d.photoAlt.trim() === def.photoAlt.trim()) {
        matches.push("Photo Puzzle alt text still matches the temporary placeholder fixture.");
      }
      break;
    }
    case "scratch-cards": {
      const d = data as ScratchCardsContent;
      const def = defaults as ScratchCardsContent;
      const defaultMsgs = new Set(def.cards.map((c) => c.message.trim()));
      const matching = d.cards.filter((c) => defaultMsgs.has(c.message.trim())).length;
      if (matching > 0) {
        matches.push(`${matching} Scratch Card(s) still match the sample fixture promises.`);
      }
      break;
    }
    case "wheel-of-wishes": {
      const d = data as SurpriseWheelContent;
      const def = defaults as SurpriseWheelContent;
      const defaultNotes = new Set(def.segments.map((s) => s.note.trim()));
      const matching = d.segments.filter((s) => defaultNotes.has(s.note.trim())).length;
      if (matching > 0) {
        matches.push(`${matching} Wheel segment(s) still match the sample fixture notes.`);
      }
      break;
    }
    case "our-constellation": {
      const d = data as OurConstellationContent;
      const def = defaults as OurConstellationContent;
      const defaultMsgs = new Set(def.stars.map((s) => s.message.trim()));
      const matching = d.stars.filter((s) => defaultMsgs.has(s.message.trim())).length;
      if (matching > 0) {
        matches.push(`${matching} Constellation star(s) still match the sample fixture messages.`);
      }
      break;
    }
    case "personal-letter": {
      const d = data as LovePuzzleContent;
      const def = defaults as LovePuzzleContent;
      if (d.completedLine.trim() === def.completedLine.trim()) {
        matches.push("Love Puzzle closing message still matches the sample fixture.");
      }
      break;
    }
    case "open-when-letters": {
      const d = data as OpenWhenLettersContent;
      const def = defaults as OpenWhenLettersContent;
      const defaultBodies = new Set(def.envelopes.map((e) => e.body.trim()));
      const matching = d.envelopes.filter((e) => defaultBodies.has(e.body.trim())).length;
      if (matching > 0) {
        matches.push(`${matching} Open When letter(s) still match the sample fixture bodies.`);
      }
      break;
    }
    case "birthday-cake": {
      const d = data as BirthdayCakeContent;
      const def = defaults as BirthdayCakeContent;
      const normalize = (value: string) =>
        value.trim().replace(/\s+/g, " ").toLowerCase();
      const titleIsDefault =
        normalize(d.finaleTitle) === normalize(def.finaleTitle);
      const lineIsDefault = normalize(d.finaleLine) === normalize(def.finaleLine);
      // Reject when either core dedication field still uses the sample fixture,
      // so changing only one field cannot make sample content publishable.
      if (titleIsDefault || lineIsDefault) {
        matches.push(
          "Birthday Cake dedication copy still contains the default sample fixture.",
        );
      }
      break;
    }
    case "virtual-gifts": {
      const d = data as VirtualGiftsContent;
      const def = defaults as VirtualGiftsContent;
      const defaultMsgs = new Set(def.gifts.map((g) => g.message.trim()));
      const matching = d.gifts.filter((g) => defaultMsgs.has(g.message.trim())).length;
      if (matching > 0) {
        matches.push(`${matching} Virtual Gift(s) still match the sample fixture messages.`);
      }
      break;
    }
    case "confetti-fireworks": {
      const d = data as ConfettiFireworksContent;
      const def = defaults as ConfettiFireworksContent;
      if (d.celebrationLine.trim() === def.celebrationLine.trim()) {
        matches.push("Confetti & Fireworks celebration message still matches the sample fixture.");
      }
      break;
    }
  }

  return matches;
}

/**
 * Strict server-side publish gate. Never trusts only the client checkbox:
 * inspects DB flag, payload `isSampleContent`, per-item `isSample` flags,
 * exact sample fixture matches, and placeholder media references.
 */
export function validateChapterForPublish(
  slug: CmsManagedChapterSlug,
  rawPayload: unknown,
  dbIsSampleFlag: boolean,
): ChapterValidationResult {
  const result = validateChapterPayload(slug, rawPayload);
  const errors = [...result.errors];

  if (dbIsSampleFlag || result.data?.isSampleContent) {
    errors.push(
      "Sample content cannot be published as final birthday content.",
    );
  }

  if (result.data && typeof result.data === "object") {
    const rec = result.data as unknown as Record<string, unknown>;
    const collectionKeys = ["clues", "cards", "segments", "stars", "envelopes"] as const;
    for (const key of collectionKeys) {
      const list = rec[key];
      if (!Array.isArray(list)) continue;
      const sampleCount = list.filter(
        (item) =>
          item &&
          typeof item === "object" &&
          (item as Record<string, unknown>).isSample === true,
      ).length;
      if (sampleCount > 0) {
        errors.push(
          `${sampleCount} item(s) in "${key}" are still marked as sample content. Replace them before publishing.`,
        );
      }
    }

    errors.push(...findSampleFixtureMatches(slug, result.data));
  }

  if (slug === "photo-puzzle" && result.data) {
    const pp = result.data as PhotoPuzzleContent;
    if (isPlaceholderImageSrc(pp.photoSrc)) {
      errors.push(
        `Placeholder image "${pp.photoSrc}" cannot be published. Upload or select a real photo first.`,
      );
    }
  }

  if (slug === "birthday-cake" && result.data) {
    const bc = result.data as BirthdayCakeContent;
    const photos = bc.journeyPhotos ?? [];
    if (photos.length !== BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT) {
      errors.push(
        `All ${BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT} memory photo slots are required before publishing.`,
      );
    } else {
      const missingCount = photos.filter((p) => !p.imagePath.trim()).length;
      if (missingCount > 0) {
        errors.push(
          `${missingCount} of ${BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT} Chapter 13 memory slots still need an assigned private photo before publishing.`,
        );
      }
      const invalidCount = photos.filter(
        (p) => Boolean(p.imagePath.trim()) && !isValidStoryMediaPath(p.imagePath),
      ).length;
      if (invalidCount > 0) {
        errors.push(
          `${invalidCount} of ${BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT} Chapter 13 memory slots use an invalid private storage path.`,
        );
      }
      const uniquePaths = new Set(
        photos.map((p) => p.imagePath).filter(Boolean),
      );
      if (uniquePaths.size !== photos.filter((p) => Boolean(p.imagePath)).length) {
        errors.push(
          "All 19 Chapter 13 memory slots must use unique photo assignments before publishing.",
        );
      }
      const disabledCount = photos.filter((p) => !p.enabled).length;
      if (disabledCount > 0) {
        errors.push(
          `${disabledCount} of ${BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT} Chapter 13 memory slots are disabled. Enable all 19 slots before publishing.`,
        );
      }
    }

    const dedicationFields: Array<[string, string]> = [
      [bc.finaleEyebrow, "Finale eyebrow"],
      [bc.finaleTitle, "Finale title"],
      [bc.finaleLine, "Finale message"],
      [bc.finaleSignature, "Finale signature"],
    ];
    for (const [value, label] of dedicationFields) {
      if (!value || !value.trim()) {
        errors.push(`${label} is required before publishing Chapter 13.`);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    data: result.data,
  };
}
