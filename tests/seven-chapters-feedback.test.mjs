import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { validateFeedbackSubmission } from "../src/lib/story/feedback.ts";

test("validateFeedbackSubmission accepts valid payload with star rating and strips control chars", () => {
  const result = validateFeedbackSubmission({
    rating: 5,
    favoriteChapter: "Chapter 10\u0007",
    lovedMost: "The puzzle and lyric heart.\u0000",
    suggestions: "None at all",
    personalMessage: "Thank you for making this.\u000B",
  });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.rating, 5);
    assert.equal(result.data.favoriteChapter, "Chapter 10");
    assert.equal(result.data.lovedMost, "The puzzle and lyric heart.");
    assert.equal(result.data.suggestions, "None at all");
    assert.equal(result.data.personalMessage, "Thank you for making this.");
  }
});

test("validateFeedbackSubmission supports optional null/empty rating and falls back personalMessage", () => {
  const resNull = validateFeedbackSubmission({
    rating: null,
    favoriteChapter: "",
    lovedMost: "The bouquet animation",
    suggestions: "",
    personalMessage: "",
  });
  assert.equal(resNull.ok, true);
  if (resNull.ok) {
    assert.equal(resNull.data.rating, null);
    assert.equal(resNull.data.personalMessage, "The bouquet animation");
  }

  const resEmptyRating = validateFeedbackSubmission({
    rating: "",
    lovedMost: "",
    suggestions: "Maybe add another song",
    personalMessage: "",
  });
  assert.equal(resEmptyRating.ok, true);
  if (resEmptyRating.ok) {
    assert.equal(resEmptyRating.data.rating, null);
    assert.equal(resEmptyRating.data.personalMessage, "Maybe add another song");
  }
});

test("validateFeedbackSubmission rejects out-of-range ratings and empty submissions", () => {
  assert.equal(
    validateFeedbackSubmission({ rating: 0, personalMessage: "Hi" }).ok,
    false,
  );
  assert.equal(
    validateFeedbackSubmission({ rating: 6, personalMessage: "Hi" }).ok,
    false,
  );
  assert.equal(
    validateFeedbackSubmission({ rating: 3.5, personalMessage: "Hi" }).ok,
    false,
  );
  assert.equal(
    validateFeedbackSubmission({
      rating: 5,
      favoriteChapter: "Ch 14",
      lovedMost: "   ",
      suggestions: "",
      personalMessage: "",
    }).ok,
    false,
  );
  assert.equal(validateFeedbackSubmission(null).ok, false);
  assert.equal(validateFeedbackSubmission([]).ok, false);
});

test("guest and owner feedback API routes enforce privacy and auth guards", () => {
  const guestRoute = fs.readFileSync(
    path.resolve("src/app/api/guest/feedback/route.ts"),
    "utf8",
  );
  assert.doesNotMatch(guestRoute, /export\s+async\s+function\s+GET\b/);
  assert.match(guestRoute, /export\s+async\s+function\s+POST\b/);
  assert.match(guestRoute, /isSameOriginRequest/);
  assert.match(guestRoute, /getGuestSession/);
  assert.match(guestRoute, /getVerifiedOwnerUser/);
  assert.match(guestRoute, /checkRateLimit/);
  assert.match(guestRoute, /status:\s*401/);

  const ownerRoute = fs.readFileSync(
    path.resolve("src/app/api/owner/feedback/route.ts"),
    "utf8",
  );
  assert.match(ownerRoute, /export\s+async\s+function\s+GET\b/);
  assert.match(ownerRoute, /export\s+async\s+function\s+PATCH\b/);
  assert.match(ownerRoute, /requireOwnerApiUser/);
  assert.match(ownerRoute, /requireOwnerMutationGuard/);
  assert.match(ownerRoute, /recordOwnerActivity/);
});

test("seven-chapter batch wiring and OwnerFeedbackInbox integration are intact", () => {
  const checks = [
    ["src/components/story/LovePuzzleExperience.tsx", /LyricHeartCanvas/],
    ["src/components/story/OpenWhenLettersExperience.tsx", /GlassRoseBookCanvas/],
    ["src/components/story/VirtualGiftsExperience.tsx", /DiamondArtBouquetCanvas/],
    ["src/components/story/ConfettiFireworksExperience.tsx", /AsciiFireworksSkyCanvas/],
    ["src/components/story/FinalBirthdayMessageExperience.tsx", /MultilingualRoseCanvas/],
    ["src/components/story/Chapter16Placeholder.tsx", /CodedFlowersCanvas/],
    ["src/components/story/Chapter16Placeholder.tsx", /\/api\/guest\/feedback/],
    ["src/components/story/ProposalExperience.tsx", /GlowingHeartCanvas/],
    ["src/components/owner/OwnerStudio.tsx", /OwnerFeedbackInbox/],
    ["src/components/owner/OwnerStudio.tsx", /feedback-inbox/],
    ["src/components/garden/GardenChapterShell.tsx", /<Chapter16Placeholder[\s\S]*ownerPreview=\{ownerPreview\}/],
  ];

  for (const [relPath, pattern] of checks) {
    const src = fs.readFileSync(path.resolve(relPath), "utf8");
    assert.match(src, pattern, `${relPath} missing expected pattern ${pattern}`);
  }
});
