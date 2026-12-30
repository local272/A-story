import assert from "node:assert/strict";
import test from "node:test";
import {
  STAGE_F_CANDLE_COUNT,
  StageFCandleController,
} from "../src/lib/ch13-world/stage-f-candles.ts";

test("StageFCandleController initializes exactly 19 unlit candles", () => {
  const ctrl = new StageFCandleController();
  const state = ctrl.getState();
  assert.equal(state.total, 19);
  assert.equal(STAGE_F_CANDLE_COUNT, 19);
  assert.equal(state.litCount, 0);
  assert.equal(state.allLit, false);
  assert.equal(state.candles.length, 19);
  assert.ok(state.candles.every((c) => c.phase === "unlit" && c.progress === 0));
});

test("candles can be lit in arbitrary order and duplicate activations do not increment count", () => {
  const ctrl = new StageFCandleController();
  assert.equal(ctrl.lightCandle(18), true);
  assert.equal(ctrl.lightCandle(4), true);
  assert.equal(ctrl.lightCandle(18), false);
  assert.equal(ctrl.lightCandle(-1), false);
  assert.equal(ctrl.lightCandle(19), false);

  const state = ctrl.getState();
  assert.equal(state.litCount, 2);
  assert.deepEqual(state.litIndices, [18, 4]);
  assert.equal(state.allLit, false);
});

test("all 19 candles reach lit state, respect pause/resume and reduced motion, without blowing out", () => {
  const ctrl = new StageFCandleController();
  for (let i = 18; i >= 0; i--) {
    assert.equal(ctrl.lightCandle(i), true);
  }
  assert.equal(ctrl.getState().litCount, 19);
  assert.equal(ctrl.getState().allLit, true);

  // Paused update should not advance progress
  const beforePause = ctrl.getState().candles[0].progress;
  ctrl.update(0.5, true, false);
  assert.equal(ctrl.getState().candles[0].progress, beforePause);

  // Unpaused reduced-motion update completes flames cleanly and keeps them lit
  ctrl.update(0.2, false, true);
  const finalState = ctrl.getState();
  assert.equal(finalState.litCount, 19);
  assert.equal(finalState.allLit, true);
  assert.ok(finalState.candles.every((c) => c.phase === "lit" && c.progress === 1));
});
