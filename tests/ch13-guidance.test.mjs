import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolveChapter13Guidance } from "../src/lib/ch13-world/guidance.ts";

const BASE = {
  arrivalPhase: "locked",
  completedCount: 0,
  nearestMemoryOrder: null,
  nearLockedArchway: false,
  insideDestination: false,
  litCandlesCount: 0,
  wishPhase: "locked",
  extinguishedCount: 0,
  stageHPhase: "locked",
  modalOpen: false,
};

test("guidance covers every interactive stage accurately without future spoilers", () => {
  const start = resolveChapter13Guidance(BASE);
  assert.equal(start?.stage, "exploring-start");
  assert.doesNotMatch(start?.text ?? "", /cake|candle|exhibition|dedication/i);

  const nearby = resolveChapter13Guidance({ ...BASE, nearestMemoryOrder: 3 });
  assert.equal(nearby?.stage, "memory-nearby");
  assert.match(nearby?.text ?? "", /Memory 3/);

  const progress = resolveChapter13Guidance({
    ...BASE,
    completedCount: 5,
    completedMemoryOrders: [1, 2, 3, 4, 5],
    nearestMemoryOrder: 1,
  });
  assert.equal(progress?.stage, "exploring-progress");
  assert.match(progress?.text ?? "", /14 left/);

  const lockedArch = resolveChapter13Guidance({
    ...BASE,
    completedCount: 18,
    nearLockedArchway: true,
  });
  assert.equal(lockedArch?.stage, "archway-locked");
  assert.match(lockedArch?.text ?? "", /1 left/);

  const opening = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "curtain-parting",
  });
  assert.equal(opening?.stage, "archway-opening");

  const unlocked = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
  });
  assert.equal(unlocked?.stage, "archway-unlocked");

  const lighting = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
    insideDestination: true,
    litCandlesCount: 4,
  });
  assert.equal(lighting?.stage, "candles-lighting");
  assert.match(lighting?.text ?? "", /15 left/);

  const wish = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
    insideDestination: true,
    litCandlesCount: 19,
    wishPhase: "wish-pause",
  });
  assert.equal(wish?.stage, "wish-pause");

  const blowout = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
    insideDestination: true,
    litCandlesCount: 19,
    wishPhase: "blowing-out",
    extinguishedCount: 10,
  });
  assert.equal(blowout?.stage, "candles-blowout");
  assert.match(blowout?.text ?? "", /9 left/);

  const exhReady = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
    insideDestination: true,
    litCandlesCount: 19,
    wishPhase: "completed",
    extinguishedCount: 19,
  });
  assert.equal(exhReady?.stage, "exhibition-ready");

  const exhTransition = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
    insideDestination: true,
    wishPhase: "completed",
    stageHPhase: "transitioning",
  });
  assert.equal(exhTransition?.stage, "exhibition-transition");

  const exhExploring = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
    insideDestination: true,
    wishPhase: "completed",
    stageHPhase: "exploring",
  });
  assert.equal(exhExploring?.stage, "exhibition-exploring");

  const dedication = resolveChapter13Guidance({
    ...BASE,
    completedCount: 19,
    arrivalPhase: "revealed",
    insideDestination: true,
    wishPhase: "completed",
    stageHPhase: "dedication",
  });
  assert.equal(dedication?.stage, "dedication");
});

test("guidance hides during open modal and complete blackout", () => {
  assert.equal(resolveChapter13Guidance({ ...BASE, modalOpen: true }), null);
  assert.equal(
    resolveChapter13Guidance({ ...BASE, stageHPhase: "blackout-fade-in" }),
    null,
  );
  assert.equal(
    resolveChapter13Guidance({ ...BASE, stageHPhase: "blackout-hold" }),
    null,
  );
});

test("guidance UI never blinks and respects reduced motion", () => {
  const src = fs.readFileSync(
    path.resolve("src/components/story/ch13-world/StageCMobileControls.tsx"),
    "utf8",
  );
  assert.match(src, /data-ch13-guidance=""/);
  assert.match(src, /motion-reduce:transition-none/);
});
