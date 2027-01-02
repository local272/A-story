import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  SCRATCH_REVEAL_THRESHOLD,
  computeScratchedRatio,
} from "../src/lib/adventures/scratch-area.ts";

test("Ch 7 computeScratchedRatio accurately measures cleared area against reveal threshold", () => {
  // 100 pixels (400 bytes), all opaque (alpha=255)
  const intact = new Uint8ClampedArray(400).fill(255);
  assert.equal(computeScratchedRatio(intact, 1), 0);
  assert.ok(computeScratchedRatio(intact, 1) < SCRATCH_REVEAL_THRESHOLD);

  // 25% cleared (below 45% threshold -> stays covered)
  const partial = new Uint8ClampedArray(400).fill(255);
  for (let i = 0; i < 25; i++) partial[i * 4 + 3] = 0;
  assert.equal(computeScratchedRatio(partial, 1), 0.25);
  assert.ok(computeScratchedRatio(partial, 1) < SCRATCH_REVEAL_THRESHOLD);

  // 50% cleared (above 45% threshold -> reveals)
  const half = new Uint8ClampedArray(400).fill(255);
  for (let i = 0; i < 50; i++) half[i * 4 + 3] = 0;
  assert.equal(computeScratchedRatio(half, 1), 0.5);
  assert.ok(computeScratchedRatio(half, 1) >= SCRATCH_REVEAL_THRESHOLD);
});

test("Group 2 components use area-based scratch detection and preserve completion contracts", () => {
  const scratch = fs.readFileSync(
    path.resolve("src/components/story/ScratchCardsExperience.tsx"),
    "utf8",
  );
  assert.match(scratch, /computeScratchedRatio/);
  assert.match(scratch, /SCRATCH_REVEAL_THRESHOLD/);
  assert.match(scratch, /setPointerCapture/);
  assert.match(scratch, /touch-none/);
  assert.doesNotMatch(scratch, /strokeCountRef/);

  const puzzle = fs.readFileSync(
    path.resolve("src/components/story/PhotoPuzzleExperience.tsx"),
    "utf8",
  );
  assert.match(puzzle, /onCompleted\(CHAPTER_SLUG\)/);

  const hunt = fs.readFileSync(
    path.resolve("src/components/story/TreasureHuntExperience.tsx"),
    "utf8",
  );
  assert.match(hunt, /border-dotted/);
  assert.match(hunt, /onCompleted\(CHAPTER_SLUG\)/);

  const wheel = fs.readFileSync(
    path.resolve("src/components/story/SurpriseWheelExperience.tsx"),
    "utf8",
  );
  assert.match(wheel, /blur-\[0\.7px\]/);
  assert.match(wheel, /onCompleted\?\.\(CHAPTER_SLUG\)/);
});
