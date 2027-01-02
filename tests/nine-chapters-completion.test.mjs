import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { validatePlannedChapterPayload } from "../src/lib/owner/planned-chapter-schemas.ts";

test("Batch 1: photo-puzzle supports 4x4 difficulty, photoCaption, and media picker", () => {
  const schemaSrc = fs.readFileSync(
    path.resolve("src/lib/owner/chapter-schemas.ts"),
    "utf8",
  );
  const expSrc = fs.readFileSync(
    path.resolve("src/components/story/PhotoPuzzleExperience.tsx"),
    "utf8",
  );
  const editorSrc = fs.readFileSync(
    path.resolve("src/components/owner/OwnerStaticChapterEditor.tsx"),
    "utf8",
  );
  assert.match(schemaSrc, /gridSize/);
  assert.match(schemaSrc, /photoCaption/);
  assert.match(expSrc, /content\.gridSize === 4 \? 4 : 3/);
  assert.match(expSrc, /content\.photoCaption/);
  assert.match(editorSrc, /OwnerMediaPickerField/);
  assert.match(editorSrc, /Puzzle Difficulty/);
});

test("Batch 1: scratch-cards supports canvas scratch-off, card titles, and full completion copy", () => {
  const expSrc = fs.readFileSync(
    path.resolve("src/components/story/ScratchCardsExperience.tsx"),
    "utf8",
  );
  const editorSrc = fs.readFileSync(
    path.resolve("src/components/owner/OwnerStaticChapterEditor.tsx"),
    "utf8",
  );
  assert.match(expSrc, /ScratchFoilOverlay/);
  assert.match(expSrc, /destination-out/);
  assert.match(editorSrc, /Completed Eyebrow/);
  assert.match(editorSrc, /Move card/);
});

test("Batch 2: ten-reasons, story-quiz, and treasure-hunt gates and sample reset", () => {
  const shellSrc = fs.readFileSync(
    path.resolve("src/components/garden/GardenChapterShell.tsx"),
    "utf8",
  );
  const editorSrc = fs.readFileSync(
    path.resolve("src/components/owner/OwnerStaticChapterEditor.tsx"),
    "utf8",
  );
  assert.match(shellSrc, /ten-reasons[\s\S]*?ChapterPreparingState/);
  assert.match(shellSrc, /story-quiz[\s\S]*?ChapterPreparingState/);
  assert.match(editorSrc, /Move clue/);
  assert.match(editorSrc, /clue, label: e\.target\.value, isSample: false/);
});

test("Batch 3: virtual-gifts supports gift images & completion; confetti-fireworks supports effects & completion", () => {
  const giftsSrc = fs.readFileSync(
    path.resolve("src/components/story/VirtualGiftsExperience.tsx"),
    "utf8",
  );
  const fwSrc = fs.readFileSync(
    path.resolve("src/components/story/ConfettiFireworksExperience.tsx"),
    "utf8",
  );
  const contentSrc = fs.readFileSync(
    path.resolve("src/lib/story/chapter-content.ts"),
    "utf8",
  );
  assert.match(giftsSrc, /onCompleted\(CHAPTER_SLUG\)/);
  assert.match(giftsSrc, /gift\.signedUrl/);
  assert.match(fwSrc, /onCompleted\(CHAPTER_SLUG\)/);
  assert.match(fwSrc, /effectStyle/);
  assert.match(fwSrc, /burstTarget/);
  assert.match(contentSrc, /resolveVirtualGiftsSignedImages/);
});

test("Batch 4: future-chapter supports interactive sections and completion fields", () => {
  const res = validatePlannedChapterPayload("future-chapter", {
    eyebrow: "Ahead",
    title: "Our Next Chapters",
    description: "Every season waiting for us.",
    badgeLabel: "For tomorrow",
    sections: [
      { id: "s1", horizon: "Spring", heading: "First Trip", note: "A quiet coast." },
      { id: "s2", horizon: "Home", heading: "Sunday Mornings", note: "Coffee together." },
    ],
    completedEyebrow: "Always",
    completedTitle: "Every tomorrow with you",
    completedLine: "Looking forward to every page.",
    isSampleContent: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.data?.sections?.length, 2);
  assert.equal(res.data?.completedTitle, "Every tomorrow with you");
});
