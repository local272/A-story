import assert from "node:assert/strict";
import test from "node:test";
import { StageFCandleController } from "../src/lib/ch13-world/stage-f-candles.ts";
import { StageGWishController } from "../src/lib/ch13-world/stage-g-wish.ts";

test("StageGWishController stays locked at 18/19 lit and unlocks at 19/19", () => {
  const f = new StageFCandleController();
  const g = new StageGWishController();

  for (let i = 0; i < 18; i++) f.lightCandle(i);
  g.syncFromCandles(f.getState().allLit);
  assert.equal(g.getState().phase, "locked");
  assert.equal(g.extinguishCandle(0, true), false);

  f.lightCandle(18);
  g.syncFromCandles(f.getState().allLit);
  assert.equal(g.getState().phase, "wish-pause");

  // Advance wish pause into blowing-out
  g.update(2.5, false, false);
  assert.equal(g.getState().phase, "blowing-out");
});

test("StageGWishController allows arbitrary-order extinguishing, prevents duplicates, and requires 19/19", () => {
  const f = new StageFCandleController();
  const g = new StageGWishController();
  for (let i = 0; i < 19; i++) f.lightCandle(i);
  g.syncFromCandles(true);
  g.update(2.5, false, false);

  assert.equal(g.extinguishCandle(15, true), true);
  assert.equal(g.extinguishCandle(2, true), true);
  assert.equal(g.extinguishCandle(15, true), false);
  assert.equal(g.extinguishCandle(99, true), false);
  assert.equal(g.extinguishCandle(4, false), false);
  assert.equal(g.getState().extinguishedCount, 2);
  assert.equal(g.getState().readyForNextStage, false);

  for (let i = 0; i < 19; i++) {
    g.extinguishCandle(i, true);
  }
  assert.equal(g.getState().extinguishedCount, 19);
  assert.equal(g.getState().allExtinguished, true);

  // Paused update does not complete blowout animation
  g.update(1.5, true, false);
  assert.equal(g.getState().phase, "blowing-out");
  assert.equal(g.getState().readyForNextStage, false);

  // Unpaused update finishes smoke/blowout animation and marks readyForNextStage
  g.update(1.2, false, false);
  assert.equal(g.getState().phase, "completed");
  assert.equal(g.getState().readyForNextStage, true);
});
