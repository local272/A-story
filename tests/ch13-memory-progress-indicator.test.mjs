import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  buildMemoryProgressItems,
  formatRemainingMemoriesLabel,
} from "../src/lib/ch13-world/memory-progress.ts";

test("initial state has 19 uncompleted items and 19 memories left", () => {
  const items = buildMemoryProgressItems([]);
  assert.equal(items.length, 19);
  assert.equal(items[0].order, 1);
  assert.equal(items[18].order, 19);
  assert.ok(items.every((item) => item.completed === false));
  assert.equal(formatRemainingMemoriesLabel(0), "19 memories left");
});

test("completing 1 memory marks only that order completed and updates remaining count", () => {
  const items = buildMemoryProgressItems([7]);
  assert.equal(items.filter((i) => i.completed).length, 1);
  assert.equal(items[6].completed, true);
  assert.equal(items[0].completed, false);
  assert.equal(formatRemainingMemoriesLabel(1), "18 memories left");
  assert.equal(formatRemainingMemoriesLabel(18), "1 memory left");
});

test("completing all 19 memories marks all green and shows completed label", () => {
  const all = Array.from({ length: 19 }, (_, idx) => idx + 1);
  const items = buildMemoryProgressItems(all);
  assert.ok(items.every((item) => item.completed === true));
  assert.equal(formatRemainingMemoriesLabel(19), "All 19 memories opened");
});

test("indicator respects reduced motion and removes archway reminder at 19/19", () => {
  const src = fs.readFileSync(
    path.resolve("src/components/story/ch13-world/StageDMemoryProgressIndicator.tsx"),
    "utf8",
  );
  assert.match(src, /motion-safe:animate-pulse/);
  assert.match(src, /Open all 19 memories to unlock the archway\./);
  assert.match(src, /\{!allCompleted \?/);
});
