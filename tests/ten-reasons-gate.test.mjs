import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { areAllTenReasonsPublished } from "../src/lib/story/ten-reasons-gate.ts";

function makeReason(reasonNumber, overrides = {}) {
  return {
    id: `reason-${reasonNumber}`,
    reasonNumber,
    title: `Personal Reason ${reasonNumber}`,
    message: `Heartfelt personal message for reason ${reasonNumber}.`,
    isPublished: true,
    updatedAt: "2027-01-02T00:00:00.000Z",
    ...overrides,
  };
}

function makeTenReasons(publishedCount) {
  return Array.from({ length: 10 }, (_, idx) =>
    makeReason(idx + 1, { isPublished: idx < publishedCount }),
  );
}

test("Ten Reasons guest gate blocks 0/10, 1/10, 3/10, and 9/10 published slots", () => {
  assert.equal(areAllTenReasonsPublished([]), false);
  assert.equal(areAllTenReasonsPublished(makeTenReasons(0)), false);
  assert.equal(areAllTenReasonsPublished(makeTenReasons(1)), false);
  assert.equal(areAllTenReasonsPublished(makeTenReasons(3)), false);
  assert.equal(areAllTenReasonsPublished(makeTenReasons(9)), false);
  assert.equal(
    areAllTenReasonsPublished([makeReason(1), makeReason(2), makeReason(3)]),
    false,
  );
});

test("Ten Reasons guest gate allows 10/10 valid unique published slots and blocks after unpublishing one", () => {
  const allPublished = makeTenReasons(10);
  assert.equal(areAllTenReasonsPublished(allPublished), true);

  // Unpublish slot 5 after full publication
  const afterUnpublish = allPublished.map((item) =>
    item.reasonNumber === 5 ? { ...item, isPublished: false } : item,
  );
  assert.equal(areAllTenReasonsPublished(afterUnpublish), false);

  // Remove slot 10 after full publication
  assert.equal(areAllTenReasonsPublished(allPublished.slice(0, 9)), false);
});

test("Ten Reasons guest gate rejects malformed, duplicate, blank, placeholder, or out-of-range slots", () => {
  const valid = makeTenReasons(10);

  // Duplicate slot 1 (missing slot 10)
  const duplicateSlot = [...valid.slice(0, 9), makeReason(1, { id: "dup-1" })];
  assert.equal(areAllTenReasonsPublished(duplicateSlot), false);

  // Blank title
  const blankTitle = valid.map((item) =>
    item.reasonNumber === 4 ? { ...item, title: "   " } : item,
  );
  assert.equal(areAllTenReasonsPublished(blankTitle), false);

  // Blank message
  const blankMessage = valid.map((item) =>
    item.reasonNumber === 7 ? { ...item, message: "" } : item,
  );
  assert.equal(areAllTenReasonsPublished(blankMessage), false);

  // Placeholder flag
  const placeholderSlot = valid.map((item) =>
    item.reasonNumber === 2 ? { ...item, isPlaceholder: true } : item,
  );
  assert.equal(areAllTenReasonsPublished(placeholderSlot), false);

  // Out-of-range slot number
  const outOfRange = valid.map((item) =>
    item.reasonNumber === 10 ? { ...item, reasonNumber: 11 } : item,
  );
  assert.equal(areAllTenReasonsPublished(outOfRange), false);

  // Null/undefined input
  assert.equal(areAllTenReasonsPublished(null), false);
  assert.equal(areAllTenReasonsPublished(undefined), false);
});

test("GardenChapterShell wires areAllTenReasonsPublished while preserving ownerPreview", () => {
  const shell = fs.readFileSync(
    path.join(process.cwd(), "src/components/garden/GardenChapterShell.tsx"),
    "utf8",
  );
  assert.match(shell, /ownerPreview \|\| areAllTenReasonsPublished\(storyContent\.reasons\)/);
  assert.doesNotMatch(shell, /storyContent\.reasons\.some\(/);
});
