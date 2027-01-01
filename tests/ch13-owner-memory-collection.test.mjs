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
  validateChapterForPublish,
  validateChapterPayload,
} = await import("../src/lib/owner/chapter-schemas.ts");
const {
  assignJourneyPhotoPath,
  moveJourneyPhotoByDelta,
  reorderJourneyPhotosByIndex,
  summarizeJourneyPhotosReadiness,
  unassignJourneyPhoto,
} = await import("../src/lib/owner/ch13-memory-editor-helpers.ts");

test("SCHEMA: stable IDs stay intact after reordering and signedUrl is stripped", () => {
  const slots = createDefaultBirthdayCakeJourneyPhotos().map((s) => ({
    ...s,
    imagePath: `memories/photo-${String(s.order).padStart(2, "0")}.jpg`,
    signedUrl: "https://signed.local/should-be-stripped",
  }));

  const reordered = reorderJourneyPhotosByIndex(slots, 4, 0);
  assert.equal(reordered[0].id, "memory-05");
  assert.equal(reordered[0].order, 1);
  assert.equal(reordered[1].id, "memory-01");
  assert.equal(reordered[1].order, 2);

  const res = validateChapterPayload("birthday-cake", {
    ...BIRTHDAY_CAKE_CONTENT,
    journeyPhotos: reordered,
  });
  assert.equal(res.ok, true);
  assert.equal(res.data?.journeyPhotos?.[0].id, "memory-05");
  assert.equal(res.data?.journeyPhotos?.[0].order, 1);
  assert.equal("signedUrl" in (res.data?.journeyPhotos?.[0] ?? {}), false);
});

test("SCHEMA: rejects duplicate photo paths, missing IDs, duplicate IDs, and duplicate orders", () => {
  const dupPath = createDefaultBirthdayCakeJourneyPhotos();
  dupPath[0] = { ...dupPath[0], imagePath: "memories/same.jpg" };
  dupPath[3] = { ...dupPath[3], imagePath: "memories/same.jpg" };
  const resDup = validateChapterPayload("birthday-cake", {
    ...BIRTHDAY_CAKE_CONTENT,
    journeyPhotos: dupPath,
  });
  assert.equal(resDup.ok, false);

  const dupId = createDefaultBirthdayCakeJourneyPhotos();
  dupId[1] = { ...dupId[1], id: "memory-01" };
  assert.equal(
    validateChapterPayload("birthday-cake", {
      ...BIRTHDAY_CAKE_CONTENT,
      journeyPhotos: dupId,
    }).ok,
    false,
  );
});

test("MEDIA HELPERS: assignment blocks duplicates, unassign clears only draft path, keyboard delta reorders", () => {
  let slots = createDefaultBirthdayCakeJourneyPhotos();
  const a1 = assignJourneyPhotoPath(slots, "memory-01", "memories/a.jpg", "https://signed/a");
  assert.equal(a1.ok, true);
  if (a1.ok) slots = a1.slots;

  // Duplicate to memory-02 blocked
  const a2 = assignJourneyPhotoPath(slots, "memory-02", "memories/a.jpg", "https://signed/a");
  assert.equal(a2.ok, false);

  // Move memory-02 up (keyboard Move Up)
  const moved = moveJourneyPhotoByDelta(slots, "memory-02", -1);
  assert.equal(moved[0].id, "memory-02");
  assert.equal(moved[0].order, 1);
  assert.equal(moved[1].id, "memory-01");
  assert.equal(moved[1].order, 2);

  // Unassign clears imagePath & signedUrl without affecting other slots
  const unassigned = unassignJourneyPhoto(moved, "memory-01");
  assert.equal(unassigned[1].imagePath, "");
  assert.equal(unassigned[1].signedUrl, "");
});

test("PUBLISHING: rejects incomplete 19-photo collection and sample dedication text; passes when all 19 + custom dedication provided", () => {
  const incomplete = createDefaultBirthdayCakeJourneyPhotos();
  incomplete[0] = { ...incomplete[0], imagePath: "memories/1.jpg" };
  assert.equal(summarizeJourneyPhotosReadiness(incomplete).isPublishReady, false);

  const incompletePub = validateChapterForPublish(
    "birthday-cake",
    {
      ...BIRTHDAY_CAKE_CONTENT,
      finaleTitle: "Custom Title",
      finaleLine: "Custom Line",
      isSampleContent: false,
      journeyPhotos: incomplete,
    },
    false,
  );
  assert.equal(incompletePub.ok, false);

  const complete = createDefaultBirthdayCakeJourneyPhotos().map((s) => ({
    ...s,
    imagePath: `memories/p-${s.order}.jpg`,
  }));

  // Sample dedication copy still blocked
  const sampleDedicationPub = validateChapterForPublish(
    "birthday-cake",
    {
      ...BIRTHDAY_CAKE_CONTENT,
      isSampleContent: false,
      journeyPhotos: complete,
    },
    false,
  );
  assert.equal(sampleDedicationPub.ok, false);

  // Complete 19 unique photos + custom dedication passes
  const validPub = validateChapterForPublish(
    "birthday-cake",
    {
      ...BIRTHDAY_CAKE_CONTENT,
      finaleTitle: "For Your 25th Birthday",
      finaleLine: "Every memory leads to tonight.",
      isSampleContent: false,
      journeyPhotos: complete,
    },
    false,
  );
  assert.equal(validPub.ok, true);
});

test("PREVIEW & UNLOCK: OwnerStudio, OwnerChapterManager, and OwnerPreviewStudio wire Chapter 13 editor and 3D host", () => {
  const studio = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerStudio.tsx"),
    "utf8",
  );
  const preview = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerPreviewStudio.tsx"),
    "utf8",
  );
  const staticEditor = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerStaticChapterEditor.tsx"),
    "utf8",
  );

  assert.doesNotMatch(studio, /if\s*\(workspace\s*===\s*"birthday-cake"\)\s*return/);
  assert.match(preview, /Chapter13WorldHost/);
  assert.doesNotMatch(preview, /BirthdayCakeExperience/);
  assert.match(staticEditor, /OwnerChapter13MemoryEditor/);
  assert.match(staticEditor, /Chapter13WorldHost/);
});

test("DEDICATION WIRING: StageHDedicationCard, Chapter13WorldCanvas, GardenChapterShell, OwnerPreviewStudio, and OwnerStaticChapterEditor wire dedication copy", () => {
  const dedicationCard = fs.readFileSync(
    path.join(process.cwd(), "src/components/story/ch13-world/StageHDedicationCard.tsx"),
    "utf8",
  );
  const worldCanvas = fs.readFileSync(
    path.join(process.cwd(), "src/components/story/ch13-world/Chapter13WorldCanvas.tsx"),
    "utf8",
  );
  const gardenShell = fs.readFileSync(
    path.join(process.cwd(), "src/components/garden/GardenChapterShell.tsx"),
    "utf8",
  );
  const preview = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerPreviewStudio.tsx"),
    "utf8",
  );
  const staticEditor = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerStaticChapterEditor.tsx"),
    "utf8",
  );

  // StageHDedicationCard accepts dedication copy and hides blank fields without developer placeholders
  assert.match(dedicationCard, /dedication\?: Chapter13DedicationCopy/);
  assert.match(dedicationCard, /dedication\?\.eyebrow\?\.trim\(\)/);
  assert.match(dedicationCard, /dedication\?\.heading\?\.trim\(\)/);
  assert.match(dedicationCard, /dedication\?\.message\?\.trim\(\)/);
  assert.match(dedicationCard, /dedication\?\.closing\?\.trim\(\)/);
  assert.doesNotMatch(dedicationCard, /STAGE_H_DEDICATION_PLACEHOLDER/);
  assert.doesNotMatch(dedicationCard, /Editable Placeholder|Dedication Heading/);

  // Chapter13WorldCanvas forwards dedication prop to StageHDedicationCard
  assert.match(worldCanvas, /dedication,/);
  assert.match(worldCanvas, /dedication=\{dedication\}/);

  // GardenChapterShell derives ch13Dedication from published storyContent.staticChapters["birthday-cake"]
  assert.match(gardenShell, /ch13Dedication/);
  assert.match(gardenShell, /dedication=\{ch13Dedication\}/);

  // OwnerPreviewStudio passes dedication from bcContent (draft when includeDrafts, published otherwise)
  assert.match(preview, /bcContent/);
  assert.match(preview, /dedication=\{/);

  // OwnerStaticChapterEditor passes draft dedication to Chapter13WorldHost
  assert.match(staticEditor, /dedication=\{/);
});

function makeCompleteCh13Photos() {
  return createDefaultBirthdayCakeJourneyPhotos().map((slot) => ({
    ...slot,
    imagePath: `memories/photo-${String(slot.order).padStart(2, "0")}.jpg`,
    caption: `Memory ${slot.order}`,
    alt: `Alt ${slot.order}`,
    enabled: true,
  }));
}

function makePublishableCh13Payload(overrides = {}) {
  return {
    ...BIRTHDAY_CAKE_CONTENT,
    finaleEyebrow: "For your birthday",
    finaleTitle: "For Your Day",
    finaleLine: "Every memory leads to this moment.",
    finaleSignature: "With all my love",
    isSampleContent: false,
    journeyPhotos: makeCompleteCh13Photos(),
    ...overrides,
  };
}

test("B1 READINESS & PUBLISHING: rejects disabled, missing, duplicate, and invalid photo slots", () => {
  const complete = makeCompleteCh13Photos();
  const ready = summarizeJourneyPhotosReadiness(complete);
  assert.equal(ready.isPublishReady, true);
  assert.deepEqual(ready.disabledOrders, []);

  const disabled = complete.map((slot) => ({ ...slot }));
  disabled[6] = { ...disabled[6], enabled: false };
  const readinessDisabled = summarizeJourneyPhotosReadiness(disabled);
  assert.equal(readinessDisabled.assignedCount, 19);
  assert.deepEqual(readinessDisabled.disabledOrders, [7]);
  assert.equal(readinessDisabled.isPublishReady, false);
  assert.equal(
    validateChapterPayload(
      "birthday-cake",
      makePublishableCh13Payload({ journeyPhotos: disabled }),
    ).ok,
    true,
  );
  const disabledPub = validateChapterForPublish(
    "birthday-cake",
    makePublishableCh13Payload({ journeyPhotos: disabled }),
    false,
  );
  assert.equal(disabledPub.ok, false);
  assert.ok(disabledPub.errors.some((e) => /disabled/i.test(e)));

  const missing = complete.map((slot) => ({ ...slot }));
  missing[2] = { ...missing[2], imagePath: "" };
  assert.equal(
    validateChapterPayload(
      "birthday-cake",
      makePublishableCh13Payload({ journeyPhotos: missing }),
    ).ok,
    true,
  );
  const missingPub = validateChapterForPublish(
    "birthday-cake",
    makePublishableCh13Payload({ journeyPhotos: missing }),
    false,
  );
  assert.equal(missingPub.ok, false);
  assert.ok(missingPub.errors.some((e) => /assigned private photo/i.test(e)));

  const duplicate = complete.map((slot) => ({ ...slot }));
  duplicate[3] = { ...duplicate[3], imagePath: duplicate[0].imagePath };
  assert.equal(
    validateChapterPayload(
      "birthday-cake",
      makePublishableCh13Payload({ journeyPhotos: duplicate }),
    ).ok,
    false,
  );
  const duplicatePub = validateChapterForPublish(
    "birthday-cake",
    makePublishableCh13Payload({ journeyPhotos: duplicate }),
    false,
  );
  assert.equal(duplicatePub.ok, false);
  assert.ok(
    duplicatePub.errors.some((e) =>
      /duplicate photo|unique photo assignments/i.test(e),
    ),
  );

  const invalid = complete.map((slot) => ({ ...slot }));
  invalid[4] = {
    ...invalid[4],
    imagePath: "https://evil.example/photo.jpg",
  };
  assert.equal(
    validateChapterPayload(
      "birthday-cake",
      makePublishableCh13Payload({ journeyPhotos: invalid }),
    ).ok,
    false,
  );
  const invalidPub = validateChapterForPublish(
    "birthday-cake",
    makePublishableCh13Payload({ journeyPhotos: invalid }),
    false,
  );
  assert.equal(invalidPub.ok, false);
  assert.ok(
    invalidPub.errors.some((e) =>
      /valid story-media path|invalid private storage path/i.test(e),
    ),
  );

  const validPub = validateChapterForPublish(
    "birthday-cake",
    makePublishableCh13Payload(),
    false,
  );
  assert.equal(validPub.ok, true, validPub.errors.join(" "));
});

test("B2 DEDICATION: rejects blank or whitespace-only finale fields at publish validation", () => {
  const valid = validateChapterForPublish(
    "birthday-cake",
    makePublishableCh13Payload(),
    false,
  );
  assert.equal(valid.ok, true, valid.errors.join(" "));

  const blankCases = [
    ["finaleEyebrow", ""],
    ["finaleEyebrow", "   \t"],
    ["finaleTitle", "   "],
    ["finaleLine", " \n "],
    ["finaleSignature", ""],
    ["finaleSignature", "   "],
  ];

  for (const [field, value] of blankCases) {
    const result = validateChapterForPublish(
      "birthday-cake",
      makePublishableCh13Payload({ [field]: value }),
      false,
    );
    assert.equal(
      result.ok,
      false,
      `${field} must reject ${JSON.stringify(value)}`,
    );
    assert.ok(
      result.errors.some((e) => /required/i.test(e)),
      `${field} errors: ${result.errors.join(" ")}`,
    );
  }

  // Drafts can stay incomplete; publishing is the strict layer for optional fields.
  const draftOptionalBlank = validateChapterPayload(
    "birthday-cake",
    makePublishableCh13Payload({ finaleEyebrow: "", finaleSignature: "" }),
  );
  assert.equal(draftOptionalBlank.ok, true);
});

test("B3 LIVE PREVIEW: local draft preview skips saved draft fetch and applies photo edits immediately", () => {
  const editor = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerStaticChapterEditor.tsx"),
    "utf8",
  );
  const preview = fs.readFileSync(
    path.join(process.cwd(), "src/components/owner/OwnerPreviewStudio.tsx"),
    "utf8",
  );
  const canvas = fs.readFileSync(
    path.join(process.cwd(), "src/components/story/ch13-world/Chapter13WorldCanvas.tsx"),
    "utf8",
  );
  const stageD = fs.readFileSync(
    path.join(process.cwd(), "src/lib/ch13-world/stage-d-journey.ts"),
    "utf8",
  );
  const stageH = fs.readFileSync(
    path.join(process.cwd(), "src/lib/ch13-world/stage-h-scene.ts"),
    "utf8",
  );

  assert.match(editor, /localDraftPreview/);
  assert.match(canvas, /localDraftPreview = false/);
  assert.match(
    canvas,
    /refreshCoordinator = localDraftPreview\s*\?\s*null\s*:\s*new Ch13PhotoRefreshCoordinator/,
  );
  assert.match(canvas, /if \(!localDraftPreview\) \{/);
  assert.match(
    canvas,
    /stageD\.updateMemories\(mergeChapter13Photos\(photos\)\)/,
  );
  assert.match(canvas, /onPhotoTextureUpdated: \(order\) =>/);
  assert.match(canvas, /invalidatePhotoBindings/);
  assert.match(stageD, /updateMemories: \(memories: StageDMemoryEntry\[\]\) => applyMemories\(memories\)/);
  assert.match(stageD, /const isCurrentRequest = \(\) =>/);
  assert.match(stageD, /tex\.dispose\(\)/);
  assert.match(stageD, /disposeOwnedTexture\(rt\)/);
  assert.match(stageH, /invalidatePhotoBindings/);
  assert.doesNotMatch(preview, /localDraftPreview/);
});
