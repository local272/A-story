import assert from "node:assert/strict";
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
const { validateChapterPayload } = await import("../src/lib/owner/chapter-schemas.ts");
const { resolveBirthdayCakeSignedPhotos } = await import("../src/lib/story/chapter-content.ts");
const { handleCh13PhotosGet } = await import("../src/lib/story/ch13-photos-handler.ts");
const { mergeChapter13Photos } = await import("../src/lib/ch13-world/stage-d-memories.ts");
const { Ch13PhotoRefreshCoordinator } = await import("../src/lib/ch13-world/photo-refresh.ts");
const { payloadReferencesMediaPath } = await import("../src/lib/media/path-usage.ts");

test("CONTENT: default 19 slots validate cleanly and empty imagePaths are allowed", () => {
  const slots = createDefaultBirthdayCakeJourneyPhotos();
  assert.equal(slots.length, 19);
  assert.equal(slots[0].id, "memory-01");
  assert.equal(slots[18].id, "memory-19");

  const res = validateChapterPayload("birthday-cake", {
    ...BIRTHDAY_CAKE_CONTENT,
    journeyPhotos: slots,
  });
  assert.equal(res.ok, true);
  assert.equal(res.data?.journeyPhotos?.length, 19);
});

test("CONTENT: rejects wrong count, invalid IDs, duplicate IDs/orders, and invalid storage paths", () => {
  const base = createDefaultBirthdayCakeJourneyPhotos();

  // Wrong length
  const shortRes = validateChapterPayload("birthday-cake", {
    ...BIRTHDAY_CAKE_CONTENT,
    journeyPhotos: base.slice(0, 18),
  });
  assert.equal(shortRes.ok, false);

  // Invalid ID
  const badId = createDefaultBirthdayCakeJourneyPhotos();
  badId[2] = { ...badId[2], id: "wrong-id" };
  assert.equal(
    validateChapterPayload("birthday-cake", {
      ...BIRTHDAY_CAKE_CONTENT,
      journeyPhotos: badId,
    }).ok,
    false,
  );

  // Duplicate order
  const dupOrder = createDefaultBirthdayCakeJourneyPhotos();
  dupOrder[1] = { ...dupOrder[1], order: 1 };
  assert.equal(
    validateChapterPayload("birthday-cake", {
      ...BIRTHDAY_CAKE_CONTENT,
      journeyPhotos: dupOrder,
    }).ok,
    false,
  );

  // Invalid storage path (external URL / traversal)
  const badPath = createDefaultBirthdayCakeJourneyPhotos();
  badPath[0] = { ...badPath[0], imagePath: "https://evil.example/photo.jpg" };
  assert.equal(
    validateChapterPayload("birthday-cake", {
      ...BIRTHDAY_CAKE_CONTENT,
      journeyPhotos: badPath,
    }).ok,
    false,
  );
  badPath[0] = { ...badPath[0], imagePath: "../memories/a.jpg" };
  assert.equal(
    validateChapterPayload("birthday-cake", {
      ...BIRTHDAY_CAKE_CONTENT,
      journeyPhotos: badPath,
    }).ok,
    false,
  );
});

test("SIGNING: resolveBirthdayCakeSignedPhotos signs only enabled valid paths and preserves 19 slots", async () => {
  const slots = createDefaultBirthdayCakeJourneyPhotos();
  slots[0] = { ...slots[0], imagePath: "memories/test-01.jpg", enabled: true };
  slots[1] = { ...slots[1], imagePath: "memories/test-02.jpg", enabled: false };
  slots[2] = { ...slots[2], imagePath: "", enabled: true };

  let signedPathsRequested = [];
  const resolved = await resolveBirthdayCakeSignedPhotos(
    { ...BIRTHDAY_CAKE_CONTENT, journeyPhotos: slots },
    async (paths) => {
      signedPathsRequested = paths;
      return new Map([["memories/test-01.jpg", "https://signed.local/test-01.jpg?token=abc"]]);
    },
  );

  assert.deepEqual(signedPathsRequested, ["memories/test-01.jpg"]);
  assert.equal(resolved.photos.length, 19);
  assert.equal(resolved.photos[0].signedUrl, "https://signed.local/test-01.jpg?token=abc");
  assert.equal(resolved.photos[1].signedUrl, "");
  assert.equal(resolved.photos[1].enabled, false);
  assert.equal(resolved.photos[2].signedUrl, "");
});

function makePublishedContent(overrides = {}) {
  const slots = createDefaultBirthdayCakeJourneyPhotos().map((slot) => ({
    ...slot,
    imagePath: `memories/photo-${String(slot.order).padStart(2, "0")}.jpg`,
    caption: `Memory ${slot.order}`,
    alt: `Alt ${slot.order}`,
    enabled: true,
  }));
  return {
    ...BIRTHDAY_CAKE_CONTENT,
    isSampleContent: false,
    finaleTitle: "For Your 25th Birthday",
    finaleLine: "Every single memory leads us right here.",
    journeyPhotos: slots,
    ...overrides,
  };
}

async function realResolveSignedPhotos(content) {
  const resolved = await resolveBirthdayCakeSignedPhotos(content, async (paths) =>
    new Map(paths.map((p) => [p, `https://signed.local/${p}`])),
  );
  return { photos: resolved.photos, expiresAt: resolved.expiresAt };
}

function makeDeps(role, publishedResult, ownerContent) {
  return {
    getSession: async () => (role ? { role } : null),
    getPublishedBirthdayCake: async () => publishedResult,
    getOwnerBirthdayCake: async () => ownerContent,
    resolveSignedPhotos: realResolveSignedPhotos,
  };
}

test("SECURITY: /api/story/ch13-photos enforces auth, guest published-only, owner scope, and ignores arbitrary paths", async () => {
  const validContent = makePublishedContent();
  const draftContent = makePublishedContent({
    journeyPhotos: createDefaultBirthdayCakeJourneyPhotos().map((slot) => ({
      ...slot,
      imagePath: `memories/draft-${String(slot.order).padStart(2, "0")}.jpg`,
      enabled: true,
    })),
  });
  const publishedResult = {
    content: validContent,
    state: "published",
    isSampleContent: false,
  };

  const unauth = await handleCh13PhotosGet(
    new Request("http://127.0.0.1/api/story/ch13-photos"),
    makeDeps(null, publishedResult, draftContent),
  );
  assert.equal(unauth.status, 401);

  // Guest requesting scope=draft and arbitrary path still receives published only
  const guestRes = await handleCh13PhotosGet(
    new Request("http://127.0.0.1/api/story/ch13-photos?scope=draft&path=memories/hack.jpg"),
    makeDeps("guest", publishedResult, draftContent),
  );
  assert.equal(guestRes.status, 200);
  assert.equal(guestRes.body.ok, true);
  assert.equal(guestRes.body.photos.length, 19);
  assert.equal(guestRes.body.photos[0].signedUrl, "https://signed.local/memories/photo-01.jpg");

  // Owner requesting scope=draft receives authorized draft
  const ownerDraftRes = await handleCh13PhotosGet(
    new Request("http://127.0.0.1/api/story/ch13-photos?scope=draft"),
    makeDeps("owner", publishedResult, draftContent),
  );
  assert.equal(ownerDraftRes.status, 200);
  if (ownerDraftRes.body.ok) {
    assert.equal(ownerDraftRes.body.photos[0].signedUrl, "https://signed.local/memories/draft-01.jpg");
  }
});

test("SECURITY: guest photo API rejects missing, unpublished, invalid and undefined content", async () => {
  const content = makePublishedContent();
  const cases = [
    null,
    undefined,
    { content: null, state: "static-fallback", isSampleContent: true },
    { content: null, state: "invalid", isSampleContent: true },
    { content: undefined, state: "error", isSampleContent: true },
    { content, state: "migration-pending", isSampleContent: true },
  ];

  for (const publishedResult of cases) {
    const res = await handleCh13PhotosGet(
      new Request("http://127.0.0.1/api/story/ch13-photos"),
      makeDeps("guest", publishedResult, content),
    );
    assert.equal(res.status, 404);
    assert.equal(res.body.ok, false);
    assert.equal("photos" in res.body, false);
  }
});

test("SECURITY: guest photo API rejects DB sample flag, payload sample flag, and fixture variations", async () => {
  const valid = makePublishedContent();
  const slotSample = makePublishedContent({ isSampleContent: true });
  const dbSample = {
    content: valid,
    state: "published",
    isSampleContent: true,
  };
  const payloadSample = {
    content: slotSample,
    state: "published",
    isSampleContent: false,
  };
  const fixtureSample = makePublishedContent({
    finaleTitle: BIRTHDAY_CAKE_CONTENT.finaleTitle,
    finaleLine: BIRTHDAY_CAKE_CONTENT.finaleLine,
  });
  const oneFieldChanged = makePublishedContent({
    finaleLine: BIRTHDAY_CAKE_CONTENT.finaleLine,
  });

  for (const publishedResult of [
    dbSample,
    payloadSample,
    { content: fixtureSample, state: "published", isSampleContent: false },
    { content: oneFieldChanged, state: "published", isSampleContent: false },
  ]) {
    const res = await handleCh13PhotosGet(
      new Request("http://127.0.0.1/api/story/ch13-photos"),
      makeDeps("guest", publishedResult, valid),
    );
    assert.equal(res.status, 404);
    assert.equal(res.body.ok, false);
    assert.equal("photos" in res.body, false);
  }
});

test("SIGNING: resolveBirthdayCakeSignedPhotos handles undefined content without sample slots", async () => {
  let signerCalled = false;
  const resolved = await resolveBirthdayCakeSignedPhotos(undefined, async () => {
    signerCalled = true;
    return new Map();
  });
  assert.equal(resolved.content, null);
  assert.deepEqual(resolved.photos, []);
  assert.equal(signerCalled, false);
  assert.ok(Number.isFinite(Date.parse(resolved.expiresAt)));
});

test("PHOTO IDENTITY: mergeChapter13Photos preserves deterministic 1..19 order and disabled/missing null state", () => {
  const merged = mergeChapter13Photos([
    { id: "memory-02", order: 2, signedUrl: "https://signed.local/2.jpg", alt: "Two", enabled: true },
    { id: "memory-01", order: 1, signedUrl: "https://signed.local/1.jpg", alt: "One", enabled: false },
  ]);

  assert.equal(merged.length, 19);
  assert.equal(merged[0].order, 1);
  assert.equal(merged[0].id, "memory-01");
  assert.equal(merged[0].imageSrc, null);
  assert.equal(merged[0].enabled, false);
  assert.equal(merged[1].order, 2);
  assert.equal(merged[1].id, "memory-02");
  assert.equal(merged[1].imageSrc, "https://signed.local/2.jpg");
  assert.equal(merged[18].order, 19);
  assert.equal(merged[18].imageSrc, null);
});

test("URL REFRESH: deduplicates concurrent calls, retries once per order, handles errors & unmount", async () => {
  let fetchCount = 0;
  const coord = new Ch13PhotoRefreshCoordinator(async () => {
    fetchCount += 1;
    await new Promise((r) => setTimeout(r, 15));
    return {
      photos: [
        { id: "memory-01", order: 1, signedUrl: "https://signed.local/new-1.jpg", alt: "", enabled: true },
      ],
      expiresAt: "2027-01-01T00:00:00.000Z",
    };
  });

  // Concurrent calls for two different orders trigger only 1 fetch
  const [u1, u2] = await Promise.all([
    coord.refreshForFailedOrder(1),
    coord.refreshForFailedOrder(2),
  ]);
  assert.equal(fetchCount, 1);
  assert.equal(u1, "https://signed.local/new-1.jpg");
  assert.equal(u2, null);

  // Second failure for order 1 does not retry infinitely
  const retryAgain = await coord.refreshForFailedOrder(1);
  assert.equal(retryAgain, null);
  assert.equal(fetchCount, 1);

  // Dispose prevents late refreshes
  coord.dispose();
  assert.equal(await coord.refreshAll(), null);
});

test("MEDIA PROTECTION: payloadReferencesMediaPath detects journeyPhotos paths", () => {
  const slots = createDefaultBirthdayCakeJourneyPhotos();
  slots[14] = { ...slots[14], imagePath: "memories/ch13-slot-15.jpg" };
  const payload = { ...BIRTHDAY_CAKE_CONTENT, journeyPhotos: slots };
  assert.equal(payloadReferencesMediaPath(payload, "memories/ch13-slot-15.jpg"), true);
  assert.equal(payloadReferencesMediaPath(payload, "memories/other.jpg"), false);
});
