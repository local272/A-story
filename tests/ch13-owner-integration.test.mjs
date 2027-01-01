import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    const synthetic = {
      "@/lib/auth/guards": "mock:ch13-guards",
      "@/lib/auth/rate-limit": "mock:ch13-rate-limit",
      "@/lib/env": "mock:ch13-env",
      "@/lib/owner/activity-log": "mock:ch13-activity-log",
      "@/lib/supabase/admin": "mock:ch13-admin",
    };
    if (synthetic[specifier]) {
      return { url: synthetic[specifier], shortCircuit: true };
    }
    if (["next/server", "next/headers", "next/navigation", "next/cache"].includes(specifier)) {
      const target = path.join(
        process.cwd(),
        "node_modules",
        "next",
        `${specifier.slice(5)}.js`,
      );
      return nextResolve(pathToFileURL(target).href, context);
    }
    if (specifier.startsWith("@/")) {
      const target = path.join(process.cwd(), "src", `${specifier.slice(2)}.ts`);
      return nextResolve(pathToFileURL(target).href, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "mock:ch13-guards") {
      return {
        format: "module",
        shortCircuit: true,
        source: `
          export async function requireOwnerApiUser() { return globalThis.__ownerUser ?? null; }
          export async function getVerifiedOwnerUser() { return globalThis.__ownerUser ?? null; }
          export async function getGuestSession() { return globalThis.__guestSession ?? null; }
        `,
      };
    }
    if (url === "mock:ch13-rate-limit") {
      return {
        format: "module",
        shortCircuit: true,
        source:
          "export async function checkRateLimit() { return { allowed: globalThis.__rateAllowed !== false, retryAfterSeconds: 5 }; }",
      };
    }
    if (url === "mock:ch13-env") {
      return {
        format: "module",
        shortCircuit: true,
        source: `
          export const publicEnv = { siteUrl: "http://127.0.0.1:3000" };
          export function getServerEnv() {
            return globalThis.__serverEnv ?? { ownerEmail: "", ownerUserId: "", supabaseServiceRoleKey: "" };
          }
        `,
      };
    }
    if (url === "mock:ch13-activity-log") {
      return {
        format: "module",
        shortCircuit: true,
        source: `
          export async function recordOwnerActivity(admin, entry) {
            globalThis.__ownerActivity ??= [];
            globalThis.__ownerActivity.push(entry);
            return { logged: true };
          }
        `,
      };
    }
    if (url === "mock:ch13-admin") {
      return {
        format: "module",
        shortCircuit: true,
        source:
          "export function createSupabaseAdminClient() { return globalThis.__adminMock ?? null; }",
      };
    }
    return nextLoad(url, context);
  },
});

const {
  BIRTHDAY_CAKE_CONTENT,
  createDefaultBirthdayCakeJourneyPhotos,
} = await import("../src/lib/adventures/birthday-cake-data.ts");
const chapterRoute = await import(
  pathToFileURL(
    path.join(process.cwd(), "src/app/api/owner/chapters/[slug]/route.ts"),
  ).href
);
const publishRoute = await import(
  pathToFileURL(
    path.join(process.cwd(), "src/app/api/owner/chapters/[slug]/publish/route.ts"),
  ).href
);

function makeContent(overrides = {}) {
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

function context(slug = "birthday-cake") {
  return { params: Promise.resolve({ slug }) };
}

function makeRequest(pathname, method, body, options = {}) {
  const {
    host = "127.0.0.1:3000",
    origin = "http://127.0.0.1:3000",
  } = options;
  const init = {
    method,
    headers: { host, origin },
  };
  if (body !== undefined) {
    init.headers["content-type"] = "application/json";
    init.body = typeof body === "string" ? body : JSON.stringify(body);
  }
  return new Request(`http://${host}${pathname}`, init);
}

function createAdminMock({
  rows = [],
  rowsError = null,
  rpcResult = {
    data: [
      {
        version: 1,
        chapter_content_id: "cc-1",
        published_version: 2,
        new_draft_version: 3,
        published_id: "pub-2",
        new_draft_id: "draft-3",
      },
    ],
    error: null,
  },
  draftRow = null,
  draftError = null,
  infoResult = { error: null },
} = {}) {
  const calls = { rpc: [], info: [], queries: [] };

  const admin = {
    calls,
    from(table) {
      assert.equal(table, "chapter_content");
      const state = { table, filters: [] };
      calls.queries.push(state);
      const builder = {
        select() {
          return builder;
        },
        eq(column, value) {
          state.filters.push([column, value]);
          return builder;
        },
        in(column, value) {
          state.filters.push([column, value]);
          return builder;
        },
        order() {
          return builder;
        },
        maybeSingle() {
          if (draftError) {
            return Promise.resolve({ data: null, error: draftError });
          }
          return Promise.resolve({ data: draftRow, error: null });
        },
        then(resolve, reject) {
          return Promise.resolve(
            rowsError ? { data: null, error: rowsError } : { data: rows, error: null },
          ).then(resolve, reject);
        },
      };
      return builder;
    },
    rpc(name, params) {
      calls.rpc.push({ name, params });
      return Promise.resolve(
        typeof rpcResult === "function" ? rpcResult(name, params) : rpcResult,
      );
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, "story-media");
        return {
          async info(photoPath) {
            calls.info.push(photoPath);
            return typeof infoResult === "function"
              ? infoResult(photoPath)
              : infoResult;
          },
          async createSignedUrls(paths) {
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

function configure({
  owner = { id: "owner-1", email: "owner@example.com", name: "Owner" },
  rateAllowed = true,
  admin = null,
} = {}) {
  globalThis.__ownerUser = owner;
  globalThis.__guestSession = null;
  globalThis.__rateAllowed = rateAllowed;
  globalThis.__adminMock = admin;
  globalThis.__ownerActivity = [];
  delete globalThis.__ascuOwnerMutationBurst;
}

test("OWNER AUTH: chapter routes reject unauthenticated, cross-origin, and rate-limited requests", async () => {
  const pathname = "/api/owner/chapters/birthday-cake";
  const publishPath = "/api/owner/chapters/birthday-cake/publish";

  const adminNoOwner = createAdminMock();
  configure({ owner: null, admin: adminNoOwner });
  const noOwnerGet = await chapterRoute.GET(
    makeRequest(pathname, "GET"),
    context(),
  );
  assert.equal(noOwnerGet.status, 401);

  const adminCrossOrigin = createAdminMock();
  configure({ admin: adminCrossOrigin });
  const crossOriginPut = await chapterRoute.PUT(
    makeRequest(pathname, "PUT", { expectedVersion: 0, payload: makeContent() }, {
      origin: "https://evil.example",
    }),
    context(),
  );
  assert.equal(crossOriginPut.status, 403);
  assert.equal(adminCrossOrigin.calls.rpc.length, 0);

  const adminNoOwnerPut = createAdminMock();
  configure({ owner: null, admin: adminNoOwnerPut });
  const unauthorizedPut = await chapterRoute.PUT(
    makeRequest(pathname, "PUT", { expectedVersion: 0, payload: makeContent() }),
    context(),
  );
  assert.equal(unauthorizedPut.status, 401);
  assert.equal(adminNoOwnerPut.calls.rpc.length, 0);

  const adminNoOwnerPublish = createAdminMock();
  configure({ owner: null, admin: adminNoOwnerPublish });
  const unauthorizedPublish = await publishRoute.POST(
    makeRequest(publishPath, "POST", { expectedVersion: 1 }),
    context(),
  );
  assert.equal(unauthorizedPublish.status, 401);
  assert.equal(adminNoOwnerPublish.calls.rpc.length, 0);

  const adminRateLimited = createAdminMock();
  configure({ rateAllowed: false, admin: adminRateLimited });
  const limitedPut = await chapterRoute.PUT(
    makeRequest(pathname, "PUT", { expectedVersion: 0, payload: makeContent() }),
    context(),
  );
  assert.equal(limitedPut.status, 429);
  assert.equal(adminRateLimited.calls.rpc.length, 0);
});

test("OWNER PAYLOAD: invalid Chapter 13 draft payloads are rejected before any database write", async () => {
  const pathname = "/api/owner/chapters/birthday-cake";
  const content = makeContent();
  const duplicatePaths = makeContent();
  duplicatePaths.journeyPhotos[1] = {
    ...duplicatePaths.journeyPhotos[1],
    imagePath: duplicatePaths.journeyPhotos[0].imagePath,
  };

  const invalidBodies = [
    { expectedVersion: -1, payload: content },
    { expectedVersion: 0, payload: { ...content, journeyPhotos: content.journeyPhotos.slice(0, 18) } },
    { expectedVersion: 0, payload: duplicatePaths },
    { expectedVersion: 0, payload: { ...content, finaleTitle: "" } },
  ];

  for (const body of invalidBodies) {
    const admin = createAdminMock();
    configure({ admin });
    const response = await chapterRoute.PUT(
      makeRequest(pathname, "PUT", body),
      context(),
    );
    assert.equal(response.status, 400);
    assert.equal((await response.json()).ok, false);
    assert.equal(admin.calls.rpc.length, 0);
  }

  const adminInvalidJson = createAdminMock();
  configure({ admin: adminInvalidJson });
  const invalidJson = await chapterRoute.PUT(
    makeRequest(pathname, "PUT", "{"),
    context(),
  );
  assert.equal(invalidJson.status, 400);
  assert.equal(adminInvalidJson.calls.rpc.length, 0);

  const adminBadSlug = createAdminMock();
  configure({ admin: adminBadSlug });
  const badSlug = await chapterRoute.PUT(
    makeRequest("/api/owner/chapters/not-a-chapter", "PUT", {
      expectedVersion: 0,
      payload: content,
    }),
    context("not-a-chapter"),
  );
  assert.equal(badSlug.status, 404);
  assert.equal(adminBadSlug.calls.rpc.length, 0);
});

test("OWNER DRAFT SAVE: valid Chapter 13 draft saves 19 photo paths without signed URLs", async () => {
  const admin = createAdminMock();
  configure({ admin });
  const content = makeContent();
  content.journeyPhotos[0].signedUrl = "https://signed.local/should-not-save";

  const response = await chapterRoute.PUT(
    makeRequest("/api/owner/chapters/birthday-cake", "PUT", {
      expectedVersion: 0,
      payload: content,
    }),
    context(),
  );

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.version, 1);
  assert.equal(admin.calls.rpc.length, 1);
  const call = admin.calls.rpc[0];
  assert.equal(call.name, "save_chapter_draft");
  assert.equal(call.params.p_chapter_slug, "birthday-cake");
  assert.equal(call.params.p_expected_version, 0);
  assert.equal(call.params.p_is_sample_content, false);
  assert.equal(call.params.p_payload.journeyPhotos.length, 19);
  assert.equal(call.params.p_payload.journeyPhotos[0].imagePath, "memories/photo-01.jpg");
  assert.equal("signedUrl" in call.params.p_payload.journeyPhotos[0], false);
  assert.equal(globalThis.__ownerActivity[0].action, "save_draft");
});

test("OWNER CHAPTER READ: returns draft and published photos with signed URLs and protects database failures", async () => {
  const draft = makeContent({ finaleTitle: "Owner Draft Title" });
  const published = makeContent({ finaleTitle: "Owner Published Title" });
  const admin = createAdminMock({
    rows: [
      {
        id: "draft-1",
        status: "draft",
        version: 2,
        payload: draft,
        is_sample_content: false,
        published_at: null,
        updated_at: "2026-12-30T00:00:00.000Z",
      },
      {
        id: "published-1",
        status: "published",
        version: 2,
        payload: published,
        is_sample_content: false,
        published_at: "2026-12-30T00:00:00.000Z",
        updated_at: "2026-12-30T00:00:00.000Z",
      },
    ],
  });
  configure({ admin });

  const response = await chapterRoute.GET(
    makeRequest("/api/owner/chapters/birthday-cake", "GET"),
    context(),
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.draft.finaleTitle, "Owner Draft Title");
  assert.equal(body.published.finaleTitle, "Owner Published Title");
  assert.equal(body.draft.journeyPhotos.length, 19);
  assert.equal(
    body.draft.journeyPhotos[0].signedUrl,
    "https://signed.local/memories/photo-01.jpg",
  );
  assert.equal(body.hasPublishedVersion, true);
  assert.equal(body.publishedVersion, 2);

  const failingAdmin = createAdminMock({ rowsError: { message: "database down" } });
  configure({ admin: failingAdmin });
  const failing = await chapterRoute.GET(
    makeRequest("/api/owner/chapters/birthday-cake", "GET"),
    context(),
  );
  assert.equal(failing.status, 500);
  assert.equal((await failing.json()).ok, false);
});

test("OWNER PUBLISH: rejects missing, stale, sample, incomplete, and missing-storage drafts", async () => {
  const pathname = "/api/owner/chapters/birthday-cake/publish";
  const validDraft = makeContent();

  const missingAdmin = createAdminMock({ draftRow: null });
  configure({ admin: missingAdmin });
  const missing = await publishRoute.POST(
    makeRequest(pathname, "POST", { expectedVersion: 1 }),
    context(),
  );
  assert.equal(missing.status, 404);
  assert.equal(missingAdmin.calls.rpc.length, 0);

  const staleAdmin = createAdminMock({
    draftRow: { id: "draft-1", version: 4, payload: validDraft, is_sample_content: false },
  });
  configure({ admin: staleAdmin });
  const stale = await publishRoute.POST(
    makeRequest(pathname, "POST", { expectedVersion: 3 }),
    context(),
  );
  assert.equal(stale.status, 409);
  assert.equal(staleAdmin.calls.rpc.length, 0);

  const sampleAdmin = createAdminMock({
    draftRow: { id: "draft-1", version: 4, payload: validDraft, is_sample_content: true },
  });
  configure({ admin: sampleAdmin });
  const sample = await publishRoute.POST(
    makeRequest(pathname, "POST", { expectedVersion: 4 }),
    context(),
  );
  assert.equal(sample.status, 400);
  assert.equal(sampleAdmin.calls.rpc.length, 0);

  const incompleteAdmin = createAdminMock({
    draftRow: {
      id: "draft-1",
      version: 4,
      payload: { ...validDraft, journeyPhotos: validDraft.journeyPhotos.slice(0, 18) },
      is_sample_content: false,
    },
  });
  configure({ admin: incompleteAdmin });
  const incomplete = await publishRoute.POST(
    makeRequest(pathname, "POST", { expectedVersion: 4 }),
    context(),
  );
  assert.equal(incomplete.status, 400);
  assert.equal(incompleteAdmin.calls.rpc.length, 0);

  const missingStorageAdmin = createAdminMock({
    draftRow: { id: "draft-1", version: 4, payload: validDraft, is_sample_content: false },
    infoResult: (photoPath) =>
      photoPath.endsWith("photo-07.jpg")
        ? { error: { message: "not found" } }
        : { error: null },
  });
  configure({ admin: missingStorageAdmin });
  const missingStorage = await publishRoute.POST(
    makeRequest(pathname, "POST", { expectedVersion: 4 }),
    context(),
  );
  assert.equal(missingStorage.status, 400);
  assert.equal(missingStorageAdmin.calls.rpc.length, 0);
  assert.equal(missingStorageAdmin.calls.info.length, 7);
});

test("OWNER PUBLISH B1/B2: rejects disabled, missing, duplicate, invalid photos and blank dedication", async () => {
  const pathname = "/api/owner/chapters/birthday-cake/publish";
  const base = makeContent();
  const cases = [];

  const disabled = makeContent();
  disabled.journeyPhotos[5] = { ...disabled.journeyPhotos[5], enabled: false };
  cases.push(["disabled slot", disabled]);

  const missing = makeContent();
  missing.journeyPhotos[2] = { ...missing.journeyPhotos[2], imagePath: "" };
  cases.push(["missing path", missing]);

  const duplicate = makeContent();
  duplicate.journeyPhotos[3] = {
    ...duplicate.journeyPhotos[3],
    imagePath: duplicate.journeyPhotos[0].imagePath,
  };
  cases.push(["duplicate path", duplicate]);

  const invalid = makeContent();
  invalid.journeyPhotos[4] = {
    ...invalid.journeyPhotos[4],
    imagePath: "memories/../secret.jpg",
  };
  cases.push(["invalid path", invalid]);

  cases.push(["blank finaleEyebrow", makeContent({ finaleEyebrow: "   " })]);
  cases.push(["blank finaleTitle", makeContent({ finaleTitle: "   " })]);
  cases.push(["blank finaleLine", makeContent({ finaleLine: " \n " })]);
  cases.push(["blank finaleSignature", makeContent({ finaleSignature: "" })]);

  for (const [label, payload] of cases) {
    const admin = createAdminMock({
      draftRow: { id: "draft-1", version: 4, payload, is_sample_content: false },
    });
    configure({ admin });
    const response = await publishRoute.POST(
      makeRequest(pathname, "POST", { expectedVersion: 4 }),
      context(),
    );
    assert.equal(response.status, 400, label);
    const body = await response.json();
    assert.equal(body.ok, false, label);
    assert.equal(admin.calls.rpc.length, 0, label);
    assert.equal(admin.calls.info.length, 0, label);
  }

  const validAdmin = createAdminMock({
    draftRow: { id: "draft-1", version: 4, payload: base, is_sample_content: false },
  });
  configure({ admin: validAdmin });
  const valid = await publishRoute.POST(
    makeRequest(pathname, "POST", { expectedVersion: 4 }),
    context(),
  );
  assert.equal(valid.status, 200);
  assert.equal(validAdmin.calls.info.length, 19);
});

test("OWNER PUBLISH: valid Chapter 13 draft with verified photos calls publish RPC", async () => {
  const validDraft = makeContent();
  const admin = createAdminMock({
    draftRow: { id: "draft-1", version: 4, payload: validDraft, is_sample_content: false },
    rpcResult: {
      data: [
        {
          published_id: "pub-2",
          published_version: 2,
          new_draft_id: "draft-3",
          new_draft_version: 3,
        },
      ],
      error: null,
    },
  });
  configure({ admin });

  const response = await publishRoute.POST(
    makeRequest("/api/owner/chapters/birthday-cake/publish", "POST", {
      expectedVersion: 4,
    }),
    context(),
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.publishedVersion, 2);
  assert.equal(body.newDraftVersion, 3);
  assert.equal(admin.calls.info.length, 19);
  assert.equal(admin.calls.rpc.length, 1);
  assert.equal(admin.calls.rpc[0].name, "publish_chapter_content");
  assert.deepEqual(admin.calls.rpc[0].params, {
    p_chapter_slug: "birthday-cake",
    p_expected_version: 4,
  });
  assert.equal(globalThis.__ownerActivity[0].action, "publish");
});
