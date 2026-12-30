import assert from "node:assert/strict";
import test from "node:test";
import { StageEArrivalController } from "../src/lib/ch13-world/stage-e-arrival.ts";

test("arrival cannot trigger before all 19 memories are completed", () => {
  const ctrl = new StageEArrivalController();
  for (let i = 1; i <= 18; i++) {
    ctrl.markMemoryOpened();
    assert.equal(ctrl.markMemoryClosed(i), false);
  }
  assert.equal(ctrl.getState().phase, "locked");
  assert.equal(ctrl.canTriggerArrival(), false);
});

test("arrival does not trigger when memory 19 is merely opened, only after modal closes", () => {
  const ctrl = new StageEArrivalController();
  for (let i = 1; i <= 18; i++) {
    ctrl.markMemoryOpened();
    ctrl.markMemoryClosed(i);
  }
  ctrl.markMemoryOpened();
  assert.equal(ctrl.canTriggerArrival(), false);
  assert.equal(ctrl.getState().phase, "locked");

  const triggered = ctrl.markMemoryClosed(19);
  assert.equal(triggered, true);
  assert.equal(ctrl.getState().phase, "curtain-parting");
});

test("arrival can only trigger once", () => {
  const ctrl = new StageEArrivalController();
  for (let i = 1; i <= 19; i++) {
    ctrl.markMemoryOpened();
    ctrl.markMemoryClosed(i);
  }
  assert.equal(ctrl.tryTriggerArrival(), false);
  assert.equal(ctrl.getState().arrivalTriggered, true);
});

test("skipArrival reaches final revealed destination without skipping it", () => {
  const ctrl = new StageEArrivalController();
  for (let i = 1; i <= 19; i++) {
    ctrl.markMemoryOpened();
    ctrl.markMemoryClosed(i);
  }
  assert.equal(ctrl.skipArrival(), true);
  const st = ctrl.getState();
  assert.equal(st.phase, "revealed");
  assert.equal(st.curtainOpen, 1);
  assert.equal(st.skipped, true);
});

test("reduced-motion mode reaches the same final revealed destination", () => {
  const ctrl = new StageEArrivalController();
  for (let i = 1; i <= 19; i++) {
    ctrl.markMemoryOpened();
    ctrl.markMemoryClosed(i);
  }
  ctrl.update(0.5, false, true);
  const st = ctrl.getState(true);
  assert.equal(st.phase, "revealed");
  assert.equal(st.curtainOpen, 1);
  assert.equal(st.cameraBlend, 0);
});

test("pause freezes transition and resume completes it cleanly", () => {
  const ctrl = new StageEArrivalController();
  for (let i = 1; i <= 19; i++) {
    ctrl.markMemoryOpened();
    ctrl.markMemoryClosed(i);
  }
  ctrl.update(1.2, false, false);
  const beforePause = ctrl.getState(false).curtainOpen;
  ctrl.update(2.0, true, false);
  assert.equal(ctrl.getState(false).curtainOpen, beforePause);

  ctrl.update(3.0, false, false);
  assert.equal(ctrl.getState(false).phase, "revealed");
  assert.equal(ctrl.getState(false).curtainOpen, 1);
});
