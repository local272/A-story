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
const {
  buildDefaultStaticChapters,
  buildGuestDefaultStaticChapters,
  evaluatePublishedChapterRow,
} = await import("../src/lib/story/chapter-content.ts");
const { LOVE_PUZZLE_CONTENT } = await import(
  "../src/lib/adventures/love-puzzle-data.ts"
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

test("7M RESOLVER: rejects sample fixture variations that change only one core dedication field", () => {
  const photos = makeValid19Photos();
  const variants = [
    // Only title changed; sample line remains.
    {
      ...BIRTHDAY_CAKE_CONTENT,
      isSampleContent: false,
      finaleTitle: "A custom title only",
      journeyPhotos: photos,
    },
    // Only line changed; sample title remains.
    {
      ...BIRTHDAY_CAKE_CONTENT,
      isSampleContent: false,
      finaleLine: "A custom line only.",
      journeyPhotos: photos,
    },
    // Whitespace/case-only change to the sample title plus custom line.
    {
      ...BIRTHDAY_CAKE_CONTENT,
      isSampleContent: false,
      finaleTitle: "  YOU ARE THE WISH I KEEP MAKING.  ",
      finaleLine: "A custom line only.",
      journeyPhotos: photos,
    },
    // Only eyebrow changed; both core dedication fields remain sample.
    {
      ...BIRTHDAY_CAKE_CONTENT,
      isSampleContent: false,
      finaleEyebrow: "a custom eyebrow",
      journeyPhotos: photos,
    },
  ];

  for (const payload of variants) {
    const res = evaluatePublishedChapterRow("birthday-cake", {
      version: 1,
      is_sample_content: false,
      payload,
    });
    assert.equal(res.ok, false);
    assert.equal(res.meta.state, "invalid");
  }
});

test("7M RESOLVER: accepts custom core dedication copy while optional dedication fields stay generic", () => {
  const res = evaluatePublishedChapterRow("birthday-cake", {
    version: 4,
    is_sample_content: false,
    payload: makeValidCustomPayload(),
  });
  assert.equal(res.ok, true);
  assert.equal(res.meta.state, "published");
  // makeValidCustomPayload keeps default finaleEyebrow and finaleSignature.
  assert.equal(res.data?.finaleEyebrow, BIRTHDAY_CAKE_CONTENT.finaleEyebrow);
  assert.equal(res.data?.finaleSignature, BIRTHDAY_CAKE_CONTENT.finaleSignature);
});

test("7M GUEST PAYLOAD: unpublished Chapter 13 defaults are omitted while owner defaults remain", () => {
  const guest = buildGuestDefaultStaticChapters();
  assert.equal("birthday-cake" in guest.chapters, false);
  assert.equal(guest.meta["birthday-cake"].state, "static-fallback");
  assert.equal(guest.meta["birthday-cake"].isSampleContent, true);

  const serialized = JSON.stringify(guest);
  assert.equal(serialized.includes(BIRTHDAY_CAKE_CONTENT.finaleTitle), false);
  assert.equal(serialized.includes(BIRTHDAY_CAKE_CONTENT.finaleLine), false);
  assert.equal(serialized.includes(BIRTHDAY_CAKE_CONTENT.title), false);

  // Other guest chapters still keep their existing defaults.
  assert.equal("personal-letter" in guest.chapters, true);
  assert.equal("photo-puzzle" in guest.chapters, true);

  // Owner editing and owner preview still use the full default bundle.
  const owner = buildDefaultStaticChapters();
  assert.ok(owner.chapters["birthday-cake"]);
  assert.equal(owner.meta["birthday-cake"].state, "static-fallback");
  assert.equal(owner.meta["birthday-cake"].isSampleContent, true);
});

test("7M RESOLVER: a valid published non-Chapter-13 chapter is unaffected", () => {
  const res = evaluatePublishedChapterRow("personal-letter", {
    version: 2,
    is_sample_content: false,
    payload: {
      ...LOVE_PUZZLE_CONTENT,
      isSampleContent: false,
      completedLine: "A genuinely custom closing message for this chapter.",
    },
  });
  assert.equal(res.ok, true);
  assert.equal(res.meta.state, "published");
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

test("7M OWNER PREVIEW: owner gate bypass and Chapter 13 draft preview wiring remain intact", () => {
  const shell = fs.readFileSync(
    path.join(process.cwd(), "src/components/garden/GardenChapterShell.tsx"),
    "utf8",
  );
  const preview = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerPreviewStudio.tsx"),
    "utf8",
  );

  assert.match(shell, /const ch13CanOpen = Boolean\(ownerPreview\) \|\| ch13ReadyForGuest/);
  assert.match(preview, /includeDrafts[\s\S]*storyContent\.staticChapterDrafts\?\.\["birthday-cake"\]/);
  assert.match(preview, /previewDraft=\{includeDrafts\}/);
  assert.match(preview, /ownerPreview/);
});

test("7M RESOLVER B1/B2: rejects disabled photo slots and blank dedication fields", () => {
  const blankCases = [
    { finaleEyebrow: "   " },
    { finaleSignature: "" },
    { finaleTitle: "   " },
    { finaleLine: " \n " },
  ];
  for (const overrides of blankCases) {
    const res = evaluatePublishedChapterRow("birthday-cake", {
      version: 3,
      is_sample_content: false,
      payload: { ...makeValidCustomPayload(), ...overrides },
    });
    assert.equal(res.ok, false, JSON.stringify(overrides));
    assert.equal(res.meta.state, "invalid");
  }

  const disabledPhotos = makeValid19Photos().map((slot, idx) => ({
    ...slot,
    enabled: idx !== 8,
  }));
  const disabledRes = evaluatePublishedChapterRow("birthday-cake", {
    version: 3,
    is_sample_content: false,
    payload: { ...makeValidCustomPayload(), journeyPhotos: disabledPhotos },
  });
  assert.equal(disabledRes.ok, false);
  assert.equal(disabledRes.meta.state, "invalid");
});

test("7M DEDICATION SAFETY: guest dedication card never renders developer placeholder copy", () => {
  const card = fs.readFileSync(
    path.join("src/components/story/ch13-world/StageHDedicationCard.tsx"),
    "utf8",
  );
  assert.doesNotMatch(card, /STAGE_H_DEDICATION_PLACEHOLDER/);
  assert.doesNotMatch(card, /Editable Placeholder|Dedication Heading|Main Dedication Placeholder/);
  assert.match(card, /dedication\?\.eyebrow\?\.trim\(\)/);
  assert.match(card, /dedication\?\.heading\?\.trim\(\)/);
  assert.match(card, /dedication\?\.message\?\.trim\(\)/);
  assert.match(card, /dedication\?\.closing\?\.trim\(\)/);
});
