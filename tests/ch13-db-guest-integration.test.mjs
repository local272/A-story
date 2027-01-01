import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/supabase/admin") {
      return { url: "mock:ch13-admin", shortCircuit: true };
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(process.cwd(), "src", `${specifier.slice(2)}.ts`);
      return nextResolve(pathToFileURL(target).href, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "mock:ch13-admin") {
      return {
        format: "module",
        shortCircuit: true,
        source:
          "export function createSupabaseAdminClient() { return globalThis.__ch13AdminMock ?? null; }",
      };
    }
    return nextLoad(url, context);
  },
});

const {
  BIRTHDAY_CAKE_CONTENT,
  createDefaultBirthdayCakeJourneyPhotos,
} = await import("../src/lib/adventures/birthday-cake-data.ts");
const {
  getOwnerStaticChapters,
  getPublishedStaticChapters,
} = await import("../src/lib/story/chapter-content.ts");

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

function makeRow(overrides = {}) {
  return {
    chapter_slug: "birthday-cake",
    version: 3,
    is_sample_content: false,
    payload: makePublishedContent(),
    ...overrides,
  };
}

function createAdminMock({
  rowsResult = { data: [], error: null },
  signedError = null,
  signThrow = false,
} = {}) {
  const calls = { queries: 0, signedPathsCalls: [] };
  const loadResult = () =>
    Promise.resolve().then(() =>
      typeof rowsResult === "function" ? rowsResult() : rowsResult,
    );

  const admin = {
    calls,
    from(table) {
      assert.equal(table, "chapter_content");
      calls.queries += 1;
      const builder = {
        select() {
          return builder;
        },
        eq() {
          return builder;
        },
        in() {
          return builder;
        },
        order() {
          return builder;
        },
        maybeSingle() {
          return loadResult().then((result) => ({
            data: Array.isArray(result?.data) ? (result.data[0] ?? null) : null,
            error: result?.error ?? null,
          }));
        },
        then(resolve, reject) {
          return loadResult().then(resolve, reject);
        },
      };
      return builder;
    },
    storage: {
      from(table) {
        assert.equal(table, "story-media");
        return {
          async createSignedUrls(paths) {
            calls.signedPathsCalls.push([...paths]);
            if (signThrow) {
              throw new Error("storage unavailable");
            }
            if (signedError) {
              return { data: null, error: signedError };
            }
            return {
              data: paths.map((p) => ({
                path: p,
                signedUrl: `https://signed.local/${p}`,
              })),
              error: null,
            };
          },
        };
      },
    },
  };
  return admin;
}

async function withAdmin(admin, run) {
  globalThis.__ch13AdminMock = admin;
  try {
    return await run(admin);
  } finally {
    delete globalThis.__ch13AdminMock;
  }
}

test("DB: missing admin fails closed without guest Chapter 13 sample content", async () => {
  globalThis.__ch13AdminMock = null;
  const result = await getPublishedStaticChapters();

  assert.equal("birthday-cake" in result.chapters, false);
  assert.equal(result.meta["birthday-cake"].state, "error");
  assert.equal(result.meta["birthday-cake"].isSampleContent, true);
  assert.equal(result.meta["birthday-cake"].error, "Database is not configured.");
  assert.equal("personal-letter" in result.chapters, true);

  const serialized = JSON.stringify(result);
  assert.equal(serialized.includes(BIRTHDAY_CAKE_CONTENT.finaleTitle), false);
  assert.equal(serialized.includes(BIRTHDAY_CAKE_CONTENT.finaleLine), false);
});

test("DB: missing chapter_content relation reports migration-pending and keeps guest fallback empty", async () => {
  const errors = [
    { code: "42P01", message: "relation chapter_content does not exist" },
    { code: "PGRST205", message: "schema cache miss" },
    { message: "relation chapter_content does not exist" },
  ];

  for (const error of errors) {
    const admin = createAdminMock({ rowsResult: { data: null, error } });
    const result = await withAdmin(admin, () => getPublishedStaticChapters());

    assert.equal(result.meta["birthday-cake"].state, "migration-pending");
    assert.equal(result.meta["birthday-cake"].isSampleContent, true);
    assert.equal(
      result.meta["birthday-cake"].error,
      "chapter_content migration has not been applied.",
    );
    assert.equal("birthday-cake" in result.chapters, false);
  }
});

test("DB: returned failures, thrown failures, and unexpected responses use safe fallbacks", async () => {
  const failureCases = [
    {
      admin: createAdminMock({
        rowsResult: { data: null, error: { message: "permission denied" } },
      }),
      expectedError: "permission denied",
    },
    {
      admin: createAdminMock({
        rowsResult: () => {
          throw new Error("socket hang up");
        },
      }),
      expectedError: "Could not load published chapter content.",
    },
    {
      admin: createAdminMock({
        rowsResult: { data: { unexpected: true }, error: null },
      }),
      expectedError: "Unexpected chapter content response.",
    },
  ];

  for (const { admin, expectedError } of failureCases) {
    const result = await withAdmin(admin, () => getPublishedStaticChapters());
    assert.equal(result.meta["birthday-cake"].state, "error");
    assert.equal(result.meta["birthday-cake"].error, expectedError);
    assert.equal("birthday-cake" in result.chapters, false);
    assert.equal(
      JSON.stringify(result).includes(BIRTHDAY_CAKE_CONTENT.finaleLine),
      false,
    );
  }

  const malformedRowsAdmin = createAdminMock({
    rowsResult: {
      data: [null, 42, { chapter_slug: "unknown", payload: {} }],
      error: null,
    },
  });
  const malformedRows = await withAdmin(malformedRowsAdmin, () =>
    getPublishedStaticChapters(),
  );
  assert.equal(malformedRows.meta["birthday-cake"].state, "static-fallback");
  assert.equal(malformedRows.meta["birthday-cake"].isSampleContent, true);
  assert.equal("birthday-cake" in malformedRows.chapters, false);

  const emptyAdmin = createAdminMock({ rowsResult: { data: null, error: null } });
  const empty = await withAdmin(emptyAdmin, () => getPublishedStaticChapters());
  assert.equal(empty.meta["birthday-cake"].state, "static-fallback");
  assert.equal("birthday-cake" in empty.chapters, false);
});

test("DB: valid published row resolves 19 signed photos and ignores missing content paths", async () => {
  const admin = createAdminMock({
    rowsResult: {
      data: [
        makeRow(),
        { chapter_slug: "unknown", version: 1, is_sample_content: false, payload: {} },
      ],
      error: null,
    },
  });
  const result = await withAdmin(admin, () => getPublishedStaticChapters());

  assert.equal(result.meta["birthday-cake"].state, "published");
  assert.equal(result.meta["birthday-cake"].isSampleContent, false);
  assert.equal(result.meta["birthday-cake"].version, 3);
  const content = result.chapters["birthday-cake"];
  assert.equal(content.finaleTitle, "For Your 25th Birthday");
  assert.equal(content.journeyPhotos.length, 19);
  assert.equal(
    content.journeyPhotos[0].signedUrl,
    "https://signed.local/memories/photo-01.jpg",
  );
  assert.equal(admin.calls.signedPathsCalls.length, 1);
  assert.equal(admin.calls.signedPathsCalls[0].length, 19);
});

test("DB: invalid or incomplete Chapter 13 rows remove guest content and keep generic metadata", async () => {
  const invalidRows = [
    makeRow({ is_sample_content: true }),
    makeRow({ payload: null }),
    makeRow({ payload: "not-an-object" }),
    makeRow({
      payload: makePublishedContent({
        journeyPhotos: createDefaultBirthdayCakeJourneyPhotos(),
      }),
    }),
    makeRow({
      payload: makePublishedContent({
        finaleTitle: BIRTHDAY_CAKE_CONTENT.finaleTitle,
        finaleLine: BIRTHDAY_CAKE_CONTENT.finaleLine,
      }),
    }),
    makeRow({ payload: makePublishedContent({ isSampleContent: true }) }),
    makeRow({ payload: makePublishedContent({ finaleEyebrow: "   " }) }),
    makeRow({ payload: makePublishedContent({ finaleSignature: "" }) }),
    makeRow({ payload: makePublishedContent({ finaleLine: "   " }) }),
    makeRow({
      payload: makePublishedContent({
        journeyPhotos: createDefaultBirthdayCakeJourneyPhotos().map((slot) => ({
          ...slot,
          imagePath: `memories/photo-${String(slot.order).padStart(2, "0")}.jpg`,
          caption: `Memory ${slot.order}`,
          alt: `Alt ${slot.order}`,
          enabled: slot.order !== 5,
        })),
      }),
    }),
  ];

  for (const row of invalidRows) {
    const admin = createAdminMock({ rowsResult: { data: [row], error: null } });
    const result = await withAdmin(admin, () => getPublishedStaticChapters());

    assert.equal(result.meta["birthday-cake"].state, "invalid");
    assert.equal(result.meta["birthday-cake"].isSampleContent, true);
    assert.equal("birthday-cake" in result.chapters, false);

    const serialized = JSON.stringify(result);
    assert.equal(serialized.includes(BIRTHDAY_CAKE_CONTENT.finaleTitle), false);
    assert.equal(serialized.includes(BIRTHDAY_CAKE_CONTENT.finaleLine), false);
  }
});

test("DB: signed URL failure or throw falls back to empty signed URLs without dropping published content", async () => {
  const cases = [
    createAdminMock({
      rowsResult: { data: [makeRow()], error: null },
      signedError: { message: "signing failed" },
    }),
    createAdminMock({
      rowsResult: { data: [makeRow()], error: null },
      signThrow: true,
    }),
  ];

  for (const admin of cases) {
    const result = await withAdmin(admin, () => getPublishedStaticChapters());
    assert.equal(result.meta["birthday-cake"].state, "published");
    const content = result.chapters["birthday-cake"];
    assert.equal(content.journeyPhotos.length, 19);
    assert.equal(content.journeyPhotos.every((p) => p.signedUrl === ""), true);
    assert.equal(content.finaleTitle, "For Your 25th Birthday");
  }
});

test("DB: owner static loader returns safe defaults on thrown and unexpected database responses", async () => {
  const thrownAdmin = createAdminMock({
    rowsResult: () => {
      throw new Error("network failed");
    },
  });
  const thrown = await withAdmin(thrownAdmin, () => getOwnerStaticChapters());
  assert.equal(thrown.meta["birthday-cake"].state, "error");
  assert.equal(thrown.meta["birthday-cake"].error, "Could not load chapter content.");
  assert.ok(thrown.drafts["birthday-cake"]);
  assert.equal(thrown.meta["birthday-cake"].isSampleContent, true);

  const unexpectedAdmin = createAdminMock({
    rowsResult: { data: "unexpected", error: null },
  });
  const unexpected = await withAdmin(unexpectedAdmin, () =>
    getOwnerStaticChapters(),
  );
  assert.equal(unexpected.meta["birthday-cake"].state, "error");
  assert.equal(
    unexpected.meta["birthday-cake"].error,
    "Unexpected chapter content response.",
  );
  assert.ok(unexpected.drafts["birthday-cake"]);
});
