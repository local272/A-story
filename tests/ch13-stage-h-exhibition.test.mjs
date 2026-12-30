import assert from "node:assert/strict";
import test from "node:test";
import {
  STAGE_H_BLACKOUT_HOLD_SEC,
  STAGE_H_DEDICATION_PLACEHOLDER,
  STAGE_H_MEMORY_COUNT,
  StageHExhibitionController,
} from "../src/lib/ch13-world/stage-h-exhibition.ts";

test("StageHExhibitionController stays locked until Stage G is completed", () => {
  const h = new StageHExhibitionController();
  h.syncGate(false);
  assert.equal(h.enterExhibition(), false);
  assert.equal(h.getState().phase, "locked");
  assert.equal(h.getState().unlocked, false);

  h.syncGate(true);
  assert.equal(h.getState().unlocked, true);
  assert.equal(h.enterExhibition(), true);
  assert.equal(h.getState().phase, "blackout-fade-in");
});

test("StageHExhibitionController enforces exact 2-second complete blackout (respecting pause and reduced-motion)", () => {
  const h = new StageHExhibitionController();
  h.syncGate(true);
  h.enterExhibition();

  // Complete fade-in (reduced motion still enters full 2.0s hold)
  h.update(0.25, false, true);
  assert.equal(h.getState().phase, "blackout-hold");
  assert.equal(h.getState().blackoutOpacity, 1);

  // Paused during blackout hold must not advance timer
  h.update(1.5, true, true);
  assert.equal(h.getState().phase, "blackout-hold");
  assert.equal(h.getState().blackoutHoldElapsedSec, 0);

  // 1.9s unpaused is still in complete darkness
  h.update(1.9, false, true);
  assert.equal(h.getState().phase, "blackout-hold");
  assert.equal(h.getState().blackoutOpacity, 1);

  // Reaching 2.0s transitions to reveal
  h.update(0.15, false, true);
  assert.equal(STAGE_H_BLACKOUT_HOLD_SEC, 2.0);
  assert.equal(h.getState().phase, "transitioning");
});

test("StageHExhibitionController transitions to exploring, tracks 19 visited memories, and enters dedication", () => {
  const h = new StageHExhibitionController();
  h.syncGate(true);
  h.enterExhibition();
  h.update(0.6, false, false); // fade-in -> blackout-hold
  h.update(2.05, false, false); // blackout-hold -> transitioning
  h.update(2.5, false, false); // transitioning -> exploring
  assert.equal(h.getState().phase, "exploring");
  assert.equal(h.getState().blackoutOpacity, 0);
  assert.equal(h.getState().nightBlend, 1);

  for (let order = 1; order <= STAGE_H_MEMORY_COUNT; order++) {
    h.markMemoryOpened(order);
    h.markMemoryClosed();
  }
  assert.equal(h.getState().visitedCount, 19);

  assert.equal(h.enterDedication(), true);
  h.update(2.0, false, false);
  assert.equal(h.getState().phase, "dedication");
  assert.equal(h.getState().dedicationBlend, 1);
  assert.ok(STAGE_H_DEDICATION_PLACEHOLDER.heading.includes("Placeholder"));
});
