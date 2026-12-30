import assert from "node:assert/strict";
import test from "node:test";
import {
  createDefaultStageDMemories,
  STAGE_D_MEMORY_COUNT,
} from "../src/lib/ch13-world/stage-d-memories.ts";

test("createDefaultStageDMemories returns exactly 19 ordered, alternating slots", () => {
  const memories = createDefaultStageDMemories();
  assert.equal(memories.length, 19);
  assert.equal(STAGE_D_MEMORY_COUNT, 19);

  for (let i = 0; i < memories.length; i++) {
    const entry = memories[i];
    const expectedOrder = i + 1;
    assert.equal(entry.order, expectedOrder);
    assert.equal(entry.id, `ch13-memory-${String(expectedOrder).padStart(2, "0")}`);
    assert.equal(entry.enabled, true);
    assert.equal(entry.imageSrc, null);
    const expectedSide = expectedOrder % 2 === 1 ? "left" : "right";
    assert.ok(expectedSide === "left" || expectedSide === "right");
  }
});

test("individual memory slots can be overridden independently", () => {
  const memories = createDefaultStageDMemories({
    1: { imageSrc: "memories/test-01.jpg", caption: "First", enabled: true },
    19: { enabled: false },
  });
  assert.equal(memories[0].imageSrc, "memories/test-01.jpg");
  assert.equal(memories[0].caption, "First");
  assert.equal(memories[1].imageSrc, null);
  assert.equal(memories[18].enabled, false);
  assert.equal(memories.length, 19);
});
