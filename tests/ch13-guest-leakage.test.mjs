import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = path.join(process.cwd(), "src", `${specifier.slice(2)}.ts`);
      return nextResolve(pathToFileURL(target).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const {
  BIRTHDAY_CAKE_CONTENT,
  createDefaultBirthdayCakeJourneyPhotos,
} = await import("../src/lib/adventures/birthday-cake-data.ts");
const { evaluatePublishedChapterRow } = await import(
  "../src/lib/story/chapter-content.ts"
);

function makeValid19Photos() {
  return createDefaultBirthdayCakeJourneyPhotos().map((slot) => ({
    ...slot,
    imagePath: `memories/photo-${String(slot.order).padStart(2, "0")}.jpg`,
    caption: `Memory ${slot.order}`,
    alt: `Alt ${slot.order}`,
    enabled: true,
  }));
}

function makeValidCustomPayload() {
  return {
    ...BIRTHDAY_CAKE_CONTENT,
    isSampleContent: false,
    finaleTitle: "For Your 25th Birthday",
    finaleLine: "Every single memory leads us right here.",
    journeyPhotos: makeValid19Photos(),
  };
}

test("7M RESOLVER: accepts published valid 19-photo Chapter 13 row with custom dedication", () => {
  const res = evaluatePublishedChapterRow("birthday-cake", {
    version: 3,
    is_sample_content: false,
    payload: makeValidCustomPayload(),
  });
  assert.equal(res.ok, true);
  assert.equal(res.meta.state, "published");
  assert.equal(res.meta.isSampleContent, false);
  assert.equal((res.data)?.finaleTitle, "For Your 25th Birthday");
});

test("7M RESOLVER: rejects DB is_sample_content=true, payload isSampleContent=true, and exact sample fixture copy", () => {
  // 1. Published DB sample flag
  const dbSample = evaluatePublishedChapterRow("birthday-cake", {
    version: 1,
    is_sample_content: true,
    payload: makeValidCustomPayload(),
  });
  assert.equal(dbSample.ok, false);
  assert.equal(dbSample.meta.state, "invalid");

  // 2. Payload isSampleContent=true despite DB flag false
  const payloadSample = evaluatePublishedChapterRow("birthday-cake", {
    version: 1,
    is_sample_content: false,
    payload: {
      ...makeValidCustomPayload(),
      isSampleContent: true,
    },
  });
  assert.equal(payloadSample.ok, false);
  assert.equal(payloadSample.meta.state, "invalid");

  // 3. Exact sample fixture copy despite DB flag false & payload flag false
  const fixtureMatch = evaluatePublishedChapterRow("birthday-cake", {
    version: 1,
    is_sample_content: false,
    payload: {
      ...BIRTHDAY_CAKE_CONTENT,
      isSampleContent: false,
      journeyPhotos: makeValid19Photos(),
    },
  });
  assert.equal(fixtureMatch.ok, false);
  assert.equal(fixtureMatch.meta.state, "invalid");
});

test("7M RESOLVER: rejects incomplete 19-photo payload and invalid published payload", () => {
  // Incomplete (< 19 photos)
  const incomplete = evaluatePublishedChapterRow("birthday-cake", {
    version: 1,
    is_sample_content: false,
    payload: {
      ...makeValidCustomPayload(),
      journeyPhotos: createDefaultBirthdayCakeJourneyPhotos(),
    },
  });
  assert.equal(incomplete.ok, false);
  assert.equal(incomplete.meta.state, "invalid");

  // Invalid payload (wrong type)
  const malformed = evaluatePublishedChapterRow("birthday-cake", {
    version: 1,
    is_sample_content: false,
    payload: "not-an-object",
  });
  assert.equal(malformed.ok, false);
  assert.equal(malformed.meta.state, "invalid");
});

test("7M SHELL GATE: GardenChapterShell gates BOTH 3D world and 2D fallback behind published state for guests while preserving ownerPreview", () => {
  const shell = fs.readFileSync(
    path.join(process.cwd(), "src/components/garden/GardenChapterShell.tsx"),
    "utf8",
  );
  const contentLoader = fs.readFileSync(
    path.join(process.cwd(), "src/lib/story/chapter-content.ts"),
    "utf8",
  );

  // Guest readiness gate
  assert.match(shell, /ch13ReadyForGuest\s*=\s*[\s\S]*staticChapterMeta\?\.\["birthday-cake"\]\?\.state\s*===\s*"published"/);
  assert.match(shell, /!ch13Content\?\.isSampleContent/);
  assert.match(shell, /const ch13CanOpen = Boolean\(ownerPreview\) \|\| ch13ReadyForGuest/);

  // Both 3D and 2D paths gated
  assert.match(shell, /const isCh13WorldActive = isBirthdayCake && ch13CanOpen && !ch13UseFallback/);
  assert.match(shell, /ch13CanOpen \? \(\s*<BirthdayCakeExperience/);
  assert.match(shell, /data-ch13-coming-soon=""/);

  // On rejection, resolver deletes default sample fallback for birthday-cake
  assert.match(contentLoader, /if \(slug === "birthday-cake"\)\s*\{\s*delete \(chapters as Record<string, unknown>\)\[slug\];\s*\}/);
});
