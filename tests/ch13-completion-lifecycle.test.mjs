import assert from "node:assert/strict";
import test from "node:test";
import {
  CH13_COMPLETION_SLUG,
  Ch13CompletionController,
} from "../src/lib/ch13-world/completion-lifecycle.ts";

test("1 & 13: intermediate stages and initial dedication entry never call onCompleted", () => {
  const calls = [];
  let returns = 0;
  const ctrl = new Ch13CompletionController({
    onCompleted: (slug) => {
      calls.push(slug);
      return true;
    },
    onReturn: () => {
      returns += 1;
    },
  });

  const nonDedicationPhases = [
    "locked",
    "blackout-fade-in",
    "blackout-hold",
    "transitioning",
    "exploring",
  ];

  for (const phase of nonDedicationPhases) {
    const st = ctrl.confirmCompletion(phase);
    assert.equal(st.phase, "dedication");
    assert.equal(st.completionRecorded, false);
    assert.equal(st.canReturn, false);
  }

  assert.deepEqual(calls, []);
  assert.equal(returns, 0);
});

test("2, 3, 7, 11, 12, 14: pressing completion calls onCompleted('birthday-cake') once, enables return, and never auto-returns", () => {
  const calls = [];
  let returns = 0;
  const ctrl = new Ch13CompletionController({
    onCompleted: (slug) => {
      calls.push(slug);
      return true;
    },
    onReturn: () => {
      returns += 1;
    },
  });

  // Return before completion is blocked
  const earlyReturn = ctrl.returnToGarden();
  assert.equal(earlyReturn.phase, "dedication");
  assert.equal(returns, 0);

  // Confirm completion on dedication
  const afterSave = ctrl.confirmCompletion("dedication");
  assert.equal(afterSave.phase, "completed");
  assert.equal(afterSave.completionRecorded, true);
  assert.equal(afterSave.canReturn, true);
  assert.deepEqual(calls, [CH13_COMPLETION_SLUG]);
  // No automatic return
  assert.equal(returns, 0);

  // Duplicate submission / double click does not fire a second callback
  const afterSecondConfirm = ctrl.confirmCompletion("dedication");
  assert.equal(afterSecondConfirm.phase, "completed");
  assert.deepEqual(calls, [CH13_COMPLETION_SLUG]);

  // Explicit return fires onReturn once
  const afterReturn = ctrl.returnToGarden();
  assert.equal(afterReturn.phase, "returning");
  assert.equal(returns, 1);

  // Duplicate return does not fire again
  ctrl.returnToGarden();
  assert.equal(returns, 1);
});

test("4 & 6: false callback shows retry and succeeds cleanly on retry", () => {
  let attempt = 0;
  let returns = 0;
  const ctrl = new Ch13CompletionController({
    onCompleted: () => {
      attempt += 1;
      return attempt >= 2;
    },
    onReturn: () => {
      returns += 1;
    },
  });

  const failed = ctrl.confirmCompletion("dedication");
  assert.equal(failed.phase, "save-error");
  assert.equal(failed.completionRecorded, false);
  assert.equal(failed.canReturn, false);
  assert.ok(failed.errorMessage);
  assert.equal(returns, 0);

  // Return still blocked while in save-error
  ctrl.returnToGarden();
  assert.equal(returns, 0);

  // Retry succeeds
  const retried = ctrl.confirmCompletion("dedication");
  assert.equal(retried.phase, "completed");
  assert.equal(retried.completionRecorded, true);
  assert.equal(retried.canReturn, true);
  assert.equal(retried.errorMessage, null);
  assert.equal(attempt, 2);
});

test("5: thrown callback is caught, preserves dedication, and allows retry", () => {
  let shouldThrow = true;
  const ctrl = new Ch13CompletionController({
    onCompleted: () => {
      if (shouldThrow) throw new Error("Simulated storage error");
      return true;
    },
  });

  const failed = ctrl.confirmCompletion("dedication");
  assert.equal(failed.phase, "save-error");
  assert.equal(failed.completionRecorded, false);
  assert.ok(failed.errorMessage);

  shouldThrow = false;
  const recovered = ctrl.confirmCompletion("dedication");
  assert.equal(recovered.phase, "completed");
  assert.equal(recovered.completionRecorded, true);
});

test("9: isChapterCompleted suppresses duplicate persistence while allowing return", () => {
  const calls = [];
  let returns = 0;
  const ctrl = new Ch13CompletionController({
    isChapterCompleted: true,
    onCompleted: (slug) => {
      calls.push(slug);
      return true;
    },
    onReturn: () => {
      returns += 1;
    },
  });

  const st = ctrl.confirmCompletion("dedication");
  assert.equal(st.phase, "completed");
  assert.equal(st.canReturn, true);
  assert.deepEqual(calls, []);

  ctrl.returnToGarden();
  assert.equal(returns, 1);
});

test("10: ownerPreview never writes guest progression", () => {
  const calls = [];
  let returns = 0;
  const ctrl = new Ch13CompletionController({
    ownerPreview: true,
    onCompleted: (slug) => {
      calls.push(slug);
      return true;
    },
    onReturn: () => {
      returns += 1;
    },
  });

  const st = ctrl.confirmCompletion("dedication");
  assert.equal(st.phase, "completed");
  assert.deepEqual(calls, []);
  assert.equal(returns, 0);
});
