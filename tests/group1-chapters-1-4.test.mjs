import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  getQuizAttemptHint,
  isNearMatchAnswer,
  normalizeQuizText,
} from "../src/lib/adventures/quiz-matching.ts";

test("Ch 4 quiz-matching normalizes text and evaluates near-matches safely", () => {
  assert.equal(normalizeQuizText("  Café  au  Lait! "), "cafe au lait");

  assert.equal(isNearMatchAnswer("coffee shop", "Coffee Shop"), true);
  assert.equal(isNearMatchAnswer("cofee shop", "Coffee Shop"), true);
  assert.equal(isNearMatchAnswer("the cafe in paris", "Cafe in Paris"), true);
  assert.equal(
    isNearMatchAnswer("our first coffee", "Coffee Shop", ["First Coffee"]),
    true,
  );
  // Must not accept unrelated answers sharing only stop words
  assert.equal(isNearMatchAnswer("the dog in a park", "Cafe in Paris"), false);
  assert.equal(isNearMatchAnswer("banana", "Coffee Shop"), false);
  assert.equal(isNearMatchAnswer("   ", "Coffee Shop"), false);
});

test("Ch 4 getQuizAttemptHint escalates clues across attempts 1-4 without revealing full answer", () => {
  const h1 = getQuizAttemptHint(1, "Sunset Pier");
  const h2 = getQuizAttemptHint(2, "Sunset Pier");
  const h3 = getQuizAttemptHint(3, "Sunset Pier");
  const h4 = getQuizAttemptHint(4, "Sunset Pier");

  assert.notEqual(h1, h2);
  assert.notEqual(h2, h3);
  assert.notEqual(h3, h4);
  assert.doesNotMatch(h1, /Sunset Pier/i);
  assert.doesNotMatch(h2, /Sunset Pier/i);
  assert.doesNotMatch(h3, /Sunset Pier/i);
  assert.doesNotMatch(h4, /Sunset Pier/i);
});

test("Group 1 components preserve core contracts and new interactions", () => {
  const timeline = fs.readFileSync(
    path.resolve("src/components/story/RelationshipTimelineExperience.tsx"),
    "utf8",
  );
  assert.match(timeline, /Milestone jump navigation/);
  assert.match(timeline, /Walk from Milestone 01/);
  assert.match(timeline, /onCompleted\(CHAPTER_SLUG\)/);

  const reasons = fs.readFileSync(
    path.resolve("src/components/story/TenReasonsExperience.tsx"),
    "utf8",
  );
  assert.match(reasons, /Tenth Reason Finale/);
  assert.match(reasons, /Re-seal &amp; Replay/);
  assert.match(reasons, /onCompleted\?\.\(CHAPTER_SLUG\)/);

  const quiz = fs.readFileSync(
    path.resolve("src/components/story/LoveQuizExperience.tsx"),
    "utf8",
  );
  assert.match(quiz, /MAX_ATTEMPTS = 5/);
  assert.match(quiz, /isNearMatchAnswer/);
  assert.match(quiz, /getQuizAttemptHint/);
  assert.match(quiz, /outcome: "skipped"/);
  assert.match(quiz, /advancingRef/);
});
