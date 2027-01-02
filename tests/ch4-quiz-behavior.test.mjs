import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  getQuizAttemptHint,
  isNearMatchAnswer,
  normalizeQuizText,
} from "../src/lib/adventures/quiz-matching.ts";

test("Ch 4 near-match: accepts close answers and rejects unrelated or stop-word-only answers", () => {
  assert.equal(normalizeQuizText("  La  Vie  en Rose! "), "la vie en rose");

  // Accepted near-matches
  assert.equal(isNearMatchAnswer("sunset pier", "Sunset Pier"), true);
  assert.equal(isNearMatchAnswer("sunst pier", "Sunset Pier"), true);
  assert.equal(isNearMatchAnswer("pier at sunset", "Sunset Pier"), true);
  assert.equal(
    isNearMatchAnswer("old oak bench", "Garden Bench", ["Oak Bench"]),
    true,
  );

  // Rejected unrelated answers
  assert.equal(isNearMatchAnswer("in the and of", "Cafe in Paris"), false);
  assert.equal(isNearMatchAnswer("midnight train", "Sunset Pier"), false);
  assert.equal(isNearMatchAnswer("", "Sunset Pier"), false);
});

test("Ch 4 progressive hints: attempts 1-4 escalate without leaking full answer", () => {
  const hints = [1, 2, 3, 4].map((attempt) =>
    getQuizAttemptHint(attempt, "Moonlight Garden", "Where we walked after dinner"),
  );
  assert.equal(new Set(hints).size, 4);
  assert.match(hints[1], /Where we walked after dinner/);
  for (const hint of hints) {
    assert.doesNotMatch(hint, /Moonlight Garden/i);
  }
});

test("Ch 4 LoveQuizExperience enforces 5 attempts, auto-skip, separate counts, reset, and MCQ compatibility", () => {
  const src = fs.readFileSync(
    path.resolve("src/components/story/LoveQuizExperience.tsx"),
    "utf8",
  );

  // 5-attempt cap & reset per question
  assert.match(src, /const MAX_ATTEMPTS = 5;/);
  assert.match(src, /progressById\[question\.id\]/);
  assert.match(src, /if \(nextAttempts >= MAX_ATTEMPTS\)/);

  // Skipped never counts as correct; separate tracking
  assert.match(src, /outcome:\s*"skipped"/);
  assert.match(src, /if \(p\.outcome === "correct"\) correct \+= 1;/);
  assert.match(src, /if \(p\.outcome === "skipped"\) skipped \+= 1;/);
  assert.match(src, /\{score\} correct\{skippedCount > 0 \? ` · \$\{skippedCount\} skipped` : ""\}/);

  // Duplicate submission & race-condition protection
  assert.match(src, /if \(!question \|\| advancingRef\.current\) return;/);
  assert.match(src, /if \(prev\.outcome !== null\) return;/);

  // Backward-compatible MCQ support
  assert.match(src, /option\.id === question\.correctOptionId/);
  assert.match(src, /question\.options\.map/);
});
