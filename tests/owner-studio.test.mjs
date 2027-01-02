import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();

function readProjectFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

// ---------------------------------------------------------------------------
// 1. Media storage path validation (behavioral)
// ---------------------------------------------------------------------------
test("storage-path helper enforces strict folder and extension allowlists", async () => {
  const mod = await import("../src/lib/media/storage-path.ts");
  assert.equal(mod.isValidStoryMediaPath("memories/1700000000000-abc.jpg"), true);
  assert.equal(mod.isValidStoryMediaPath("timeline/photo_1.webp"), true);
  assert.equal(mod.isValidStoryMediaPath("../memories/a.jpg"), false);
  assert.equal(mod.isValidStoryMediaPath("memories/../secret.jpg"), false);
  assert.equal(mod.isValidStoryMediaPath("/memories/a.jpg"), false);
  assert.equal(mod.isValidStoryMediaPath("memories\\a.jpg"), false);
  assert.equal(mod.isValidStoryMediaPath("memories/a.svg"), false);
  assert.equal(mod.isValidStoryMediaPath("memories/a.jpg?token=1"), false);
  assert.equal(mod.isValidStoryMediaPath("memories/%2e%2e/a.jpg"), false);
});

// ---------------------------------------------------------------------------
// 2. Recursive media payload scanner (behavioral — M9)
// ---------------------------------------------------------------------------
test("payloadReferencesMediaPath detects direct and nested media references", async () => {
  const mod = await import("../src/lib/media/path-usage.ts");
  assert.equal(
    mod.payloadReferencesMediaPath({ photoSrc: "memories/123.jpg" }, "memories/123.jpg"),
    true,
  );
  assert.equal(
    mod.payloadReferencesMediaPath(
      { items: [{ imagePath: "timeline/456.webp" }] },
      "timeline/456.webp",
    ),
    true,
  );
  assert.equal(
    mod.payloadReferencesMediaPath(
      { nested: { imageSrc: "memories/789.png" } },
      "memories/789.png",
    ),
    true,
  );
  assert.equal(
    mod.payloadReferencesMediaPath(
      { photoSrc: "memories/other.jpg" },
      "memories/123.jpg",
    ),
    false,
  );
});

// ---------------------------------------------------------------------------
// 3. Activity log sanitization (behavioral)
// ---------------------------------------------------------------------------
test("activity log sanitizer redacts secrets, strips control chars, and clamps length", async () => {
  const mod = await import("../src/lib/owner/activity-log.ts");
  const dirty = "Saved draft\n\tBearer eyJhbGciOiJIUzI1NiJ9.abcdefg12345 password=supersecret";
  const cleaned = mod.sanitizeActivitySummary(dirty);
  assert.equal(cleaned.includes("\n"), false);
  assert.equal(cleaned.includes("eyJhbGciOiJIUzI1NiJ9"), false);
  assert.equal(cleaned.includes("supersecret"), false);
  assert.equal(cleaned.includes("[redacted]"), true);

  const longInput = "a".repeat(400);
  const clamped = mod.sanitizeActivitySummary(longInput, 240);
  assert.equal(clamped.length, 240);
  assert.equal(clamped.endsWith("…"), true);
});

// ---------------------------------------------------------------------------
// 4. Garden progression & dead query helper removal (behavioral)
// ---------------------------------------------------------------------------
test("progression keeps Chapter 13 isolated and removes dead query-string bypasses", async () => {
  const prog = await import("../src/lib/garden/progression.ts");
  assert.equal("SPECIAL_SKIP_QUERY_KEY" in prog, false);
  assert.equal("SPECIAL_SKIP_QUERY_VALUE" in prog, false);
  assert.equal("hasChapter13SpecialSkipRequest" in prog, false);

  const manifest = {
    greetingEyebrow: "",
    title: "Test Garden",
    subtitle: "",
    groupMarkers: [],
    hiddenDiscoveries: [],
    chapters: [
      { slug: "relationship-timeline", order: 1, contentStatus: "ready", group: "Our Story", title: "1", subtitle: "", flowerSrc: "", desktopPos: { xPct: 0, yPct: 0 }, mobileAlign: "left", placeholderNote: "" },
      { slug: "memories-gallery", order: 2, contentStatus: "ready", group: "Our Story", title: "2", subtitle: "", flowerSrc: "", desktopPos: { xPct: 0, yPct: 0 }, mobileAlign: "right", placeholderNote: "" },
      { slug: "story-quiz", order: 4, contentStatus: "preview", group: "Just for Fun", title: "4", subtitle: "", flowerSrc: "", desktopPos: { xPct: 0, yPct: 0 }, mobileAlign: "right", placeholderNote: "" },
      { slug: "birthday-cake", order: 13, contentStatus: "ready", group: "Birthday Celebration", title: "13", subtitle: "", flowerSrc: "", desktopPos: { xPct: 0, yPct: 0 }, mobileAlign: "left", placeholderNote: "" },
      { slug: "virtual-gifts", order: 12, contentStatus: "planned", group: "Love & Surprises", title: "12", subtitle: "", flowerSrc: "", desktopPos: { xPct: 0, yPct: 0 }, mobileAlign: "right", placeholderNote: "" },
    ],
  };

  const initial = prog.EMPTY_GUEST_PROGRESSION;
  assert.equal(prog.applyChapter13SpecialSkip(initial, "13").chapter13SpecialSkip, false);

  const skipped = prog.applyChapter13SpecialSkip(initial, "birthday-cake");
  const unlockedSkip = prog.getUnlockedGuestChapters(manifest, skipped);
  assert.equal(unlockedSkip.has("birthday-cake"), true);
  assert.equal(unlockedSkip.has("memories-gallery"), false);
  assert.equal(unlockedSkip.has("story-quiz"), false);

  const completed1 = prog.completeChapter(initial, "relationship-timeline");
  const unlocked1 = prog.getUnlockedGuestChapters(manifest, completed1);
  assert.equal(unlocked1.has("memories-gallery"), true);
  assert.equal(unlocked1.has("story-quiz"), false);
});

// ---------------------------------------------------------------------------
// 5. M9: Archived reference coverage & reservation protocol
// ---------------------------------------------------------------------------
test("Media usage and deletion include archived chapter versions and reservation RPCs", () => {
  const usage = readProjectFile("src/lib/media/path-usage.ts");
  assert.match(usage, /\["draft", "published", "archived"\]/);
  assert.match(usage, /isMediaReservedForDeletion/);

  const lib = readProjectFile("src/app/api/owner/media/library/route.ts");
  assert.match(lib, /reserve_media_deletion/);
  assert.match(lib, /finalize_media_deletion/);
  assert.match(lib, /\["draft", "published", "archived"\]/);

  const mig = readProjectFile("supabase/migrations/20261222100400_media_deletion_reservations.sql");
  assert.match(mig, /REVOKE ALL ON TABLE public\.media_deletion_reservations FROM PUBLIC, anon, authenticated/);
  assert.match(mig, /pg_advisory_xact_lock/);
  assert.match(mig, /owner_studio_health_metadata/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.reserve_media_deletion.*FROM PUBLIC, anon, authenticated/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.owner_studio_health_metadata\(\) TO service_role/);
});

// ---------------------------------------------------------------------------
// 6. M1/M4: Sample fixture detection even when client strips flags
// ---------------------------------------------------------------------------
test("Sample fixture guard blocks unchanged sample content even when flags are false", () => {
  const src = readProjectFile("src/lib/owner/chapter-schemas.ts");
  assert.match(src, /export function findSampleFixtureMatches/);
  assert.match(src, /findSampleFixtureMatches\(slug, result\.data\)/);
  assert.match(src, /collectionKeys = \["clues", "cards", "segments", "stars", "envelopes"\]/);
});

// ---------------------------------------------------------------------------
// 7. H5: Quiz independent draft vs published synchronization
// ---------------------------------------------------------------------------
test("Quiz draft API returns published independently and OwnerStudio never aliases draft as published", () => {
  const api = readProjectFile("src/app/api/owner/quiz/draft/route.ts");
  assert.match(api, /getPublishedQuizContent/);
  assert.match(api, /published:\s*publishedResult\.content \?\? null/);

  const studio = readProjectFile("src/components/owner/OwnerStudio.tsx");
  assert.match(studio, /setLivePublishedQuiz\(data\.published \?\? null\)/);
  assert.doesNotMatch(studio, /setLivePublishedQuiz\(data\.draft/);
});

// ---------------------------------------------------------------------------
// 8. M10: Reasons concurrency, ISO timestamp check, no two-step fallback
// ---------------------------------------------------------------------------
test("Reasons API rejects missing/malformed timestamps and never uses non-atomic two-step swap", () => {
  const src = readProjectFile("src/app/api/owner/reasons/route.ts");
  assert.match(src, /isValidIsoTimestamp/);
  assert.match(src, /Malformed expectedUpdatedAt timestamp/);
  assert.match(src, /if \(existingSlot && !expectedUpdatedAt\)/);
  assert.match(src, /migrationPending:\s*true/);
  assert.doesNotMatch(src, /step1\.error/);
  assert.doesNotMatch(src, /step2\.error/);

  const tl = readProjectFile("src/app/api/owner/timeline/route.ts");
  assert.match(tl, /Malformed expectedUpdatedAt timestamp/);
  assert.match(tl, /isMediaReservedForDeletion/);

  const mem = readProjectFile("src/app/api/owner/memories/route.ts");
  assert.match(mem, /Malformed expectedUpdatedAt timestamp/);
  assert.match(mem, /isMediaReservedForDeletion/);
});

// ---------------------------------------------------------------------------
// 9. M6: Health route uses metadata inspection (zero mutation RPC calls)
// ---------------------------------------------------------------------------
test("Health route uses non-mutating metadata RPC and never invokes mutation RPCs", () => {
  const src = readProjectFile("src/app/api/owner/health/route.ts");
  assert.match(src, /owner_studio_health_metadata/);
  assert.match(src, /not-verified/);
  assert.doesNotMatch(src, /\.rpc\("swap_love_reasons"/);
  assert.doesNotMatch(src, /\.rpc\("save_chapter_draft"/);
  assert.doesNotMatch(src, /\.rpc\("publish_chapter_content"/);
  assert.doesNotMatch(src, /\.rpc\("restore_chapter_version"/);
});

// ---------------------------------------------------------------------------
// 10. M8: Activity logging covers upload-url and multipart upload
// ---------------------------------------------------------------------------
test("Media upload-url, multipart upload, cleanup, and confirm routes log activity", () => {
  assert.match(readProjectFile("src/app/api/owner/media/upload-url/route.ts"), /recordOwnerActivity/);
  assert.match(readProjectFile("src/app/api/owner/media/route.ts"), /recordOwnerActivity/);
  assert.match(readProjectFile("src/app/api/owner/media/cleanup/route.ts"), /recordOwnerActivity/);
  assert.match(readProjectFile("src/app/api/owner/media/confirm/route.ts"), /recordOwnerActivity/);
});

// ---------------------------------------------------------------------------
// 11. Chapter 13 19-candle regression protection
// ---------------------------------------------------------------------------
test("Chapter 13 preserves 19 candles and optional content prop", () => {
  const cakeSrc = readProjectFile("src/components/story/BirthdayCakeExperience.tsx");
  const layoutMatch = cakeSrc.match(/const CANDLE_LAYOUT[\s\S]*?\];/);
  assert.ok(layoutMatch);
  const candleEntries = layoutMatch[0].match(/\{\s*x:\s*\d+/g) ?? [];
  assert.equal(candleEntries.length, 19);
  assert.match(cakeSrc, /content\?:\s*BirthdayCakeContent/);
});

// ---------------------------------------------------------------------------
// 12. Shared lock trigger, recursive GET/DELETE parity, and SQL publish checks
// ---------------------------------------------------------------------------
test("Media GET/DELETE share recursive extractor and DB enforces lock trigger & publish checks", async () => {
  const usage = await import("../src/lib/media/path-usage.ts");
  assert.deepEqual(
    usage.extractMediaPathsFromPayload({
      photoSrc: "memories/b.jpg",
      nested: [{ imagePath: "timeline/a.png" }, { imageSrc: "memories/b.jpg" }],
    }),
    ["memories/b.jpg", "timeline/a.png"],
  );

  const lib = readProjectFile("src/app/api/owner/media/library/route.ts");
  assert.match(lib, /extractMediaPathsFromPayload\(row\.payload\)/);

  const resMig = readProjectFile("supabase/migrations/20261222100400_media_deletion_reservations.sql");
  assert.match(resMig, /FUNCTION public\.jsonb_extract_media_paths/);
  assert.match(resMig, /FUNCTION public\.guard_media_reference_write/);
  assert.match(resMig, /CREATE TRIGGER timeline_events_guard_media_ref/);
  assert.match(resMig, /CREATE TRIGGER memories_guard_media_ref/);
  assert.match(resMig, /chapter_content_guard_media_ref/);

  const ccMig = readProjectFile("supabase/migrations/20261222100000_chapter_content_versions.sql");
  assert.match(ccMig, /contains unresolved sample items/);
  assert.match(ccMig, /\/flowers\/flower-07\.png/);
  assert.match(ccMig, /ARRAY\['clues', 'cards', 'segments', 'stars', 'envelopes'\]/);
  assert.match(ccMig, /jsonb_typeof\(v_draft_payload->'isSampleContent'\) <> 'boolean'/);
  assert.match(ccMig, /jsonb_typeof\(v_item->'isSample'\) <> 'boolean'/);
  assert.doesNotMatch(ccMig, /::boolean/);

  assert.match(resMig, /v_path := btrim\(p_path\)/);
  assert.match(resMig, /position\(E'\\\\' in v_path\) > 0/);
  assert.doesNotMatch(resMig, /LIKE '%\\%'/);
  assert.match(resMig, /'triggers', jsonb_build_object/);
  assert.match(resMig, /t\.tgfoid = to_regprocedure\('public\.guard_media_reference_write\(\)'\)/);
  assert.match(resMig, /\(t\.tgtype & 1\) <> 0/);
  assert.match(resMig, /\(t\.tgtype & 2\) <> 0/);
  assert.match(resMig, /\(t\.tgtype & 4\) <> 0/);
  assert.match(resMig, /\(t\.tgtype & 16\) <> 0/);
  assert.match(ccMig, /unchanged sample clue riddle/);
  assert.match(ccMig, /unchanged sample card message/);
  assert.match(ccMig, /unchanged sample segment note/);
  assert.match(ccMig, /unchanged sample star message/);
  assert.match(ccMig, /unchanged sample letter body/);

  const health = readProjectFile("src/app/api/owner/health/route.ts");
  assert.match(health, /guard_media_reference_write/);
  assert.match(health, /release_media_deletion/);
  assert.match(health, /triggersReady/);
});

test("GardenChapterShell never exposes sample Photo Puzzle or Scratch Cards to guests", () => {
  const shell = readProjectFile("src/components/garden/GardenChapterShell.tsx");
  assert.match(shell, /photoPuzzleReadyForGuest/);
  assert.match(shell, /scratchCardsReadyForGuest/);
  assert.match(shell, /ownerPreview \|\| photoPuzzleReadyForGuest/);
  assert.match(shell, /ownerPreview \|\| scratchCardsReadyForGuest/);
});

test("Chapters 12, 14, and 15 have bespoke UI components while remaining planned in Garden manifest", () => {
  const shell = readProjectFile("src/components/garden/GardenChapterShell.tsx");
  const gardenData = readProjectFile("src/lib/garden/data.ts");
  assert.match(shell, /VirtualGiftsExperience/);
  assert.match(shell, /ConfettiFireworksExperience/);
  assert.match(shell, /FinalBirthdayMessageExperience/);
  assert.match(gardenData, /slug:\s*"virtual-gifts"[\s\S]*?contentStatus:\s*"planned"/);
  assert.match(gardenData, /slug:\s*"confetti-fireworks"[\s\S]*?contentStatus:\s*"planned"/);
  assert.match(gardenData, /slug:\s*"final-birthday-message"[\s\S]*?contentStatus:\s*"planned"/);
});

test("Chapter 16 placeholder and Chapter 17 proposal remain planned and gate completion on YES", () => {
  const gardenData = readProjectFile("src/lib/garden/data.ts");
  const ch16 = readProjectFile("src/components/story/Chapter16Placeholder.tsx");
  const ch17 = readProjectFile("src/components/story/ProposalExperience.tsx");
  assert.match(gardenData, /slug:\s*"future-chapter"[\s\S]*?contentStatus:\s*"planned"/);
  assert.match(gardenData, /slug:\s*"will-you-marry-me"[\s\S]*?contentStatus:\s*"planned"/);
  assert.match(ch16, /onCompleted\(CHAPTER_SLUG\)/);
  assert.match(ch17, /handleAcceptYes[\s\S]*?onCompleted\?\.\(CHAPTER_SLUG\)/);
});

test("saveGuestProgression updates cache only after durable localStorage write and recovers on retry", async () => {
  const prog = await import("../src/lib/garden/progression.ts");
  const store = new Map();
  let failWrites = true;

  const mockStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (failWrites && key === "ascu:guest-progression:v1") {
        const err = new Error("Simulated storage quota exceeded");
        err.name = "QuotaExceededError";
        throw err;
      }
      store.set(key, String(value));
    },
  };

  const origWindow = globalThis.window;
  globalThis.window = {
    localStorage: mockStorage,
    addEventListener() {},
    removeEventListener() {},
  };

  try {
    // Seed last-known persisted snapshot
    failWrites = false;
    assert.equal(prog.saveGuestProgression(prog.EMPTY_GUEST_PROGRESSION), true);
    assert.equal(prog.getGuestProgressionSnapshot().chapter13SpecialSkip, false);

    // Test B: QuotaExceededError must not poison cache or report success
    failWrites = true;
    const skipped = prog.applyChapter13SpecialSkip(
      prog.getGuestProgressionSnapshot(),
      "birthday-cake",
    );
    assert.equal(prog.saveGuestProgression(skipped), false);
    assert.equal(prog.getGuestProgressionSnapshot().chapter13SpecialSkip, false);
    assert.equal(
      JSON.parse(store.get("ascu:guest-progression:v1")).chapter13SpecialSkip,
      false,
    );

    // Test A / Retry: once storage recovers, write succeeds and cache matches localStorage
    failWrites = false;
    assert.equal(prog.saveGuestProgression(skipped), true);
    assert.equal(prog.getGuestProgressionSnapshot().chapter13SpecialSkip, true);
    assert.equal(
      JSON.parse(store.get("ascu:guest-progression:v1")).chapter13SpecialSkip,
      true,
    );
  } finally {
    globalThis.window = origWindow;
  }
});

test("GardenExperience checks durable progression and guards against Strict Mode duplicate activation", () => {
  const garden = readProjectFile("src/components/garden/GardenExperience.tsx");
  assert.match(garden, /const persistedBefore = readGuestProgression\(\)/);
  assert.match(garden, /if \(!persisted\)[\s\S]*?return;[\s\S]*?activationInFlightRef\.current/);
  assert.match(garden, /if \(activationInFlightRef\.current\) return;/);
});

test("All mutating /api/owner/* routes enforce requireOwnerMutationGuard (CSRF, owner auth, rate limit)", async () => {
  const apiGuard = readProjectFile("src/lib/owner/api-guard.ts");
  assert.match(apiGuard, /isSameOriginRequest/);
  assert.match(apiGuard, /requireOwnerApiUser/);
  assert.match(apiGuard, /status:\s*403/);
  assert.match(apiGuard, /status:\s*401/);
  assert.match(apiGuard, /status:\s*429/);

  const mutatingRoutes = [
    "src/app/api/owner/timeline/route.ts",
    "src/app/api/owner/memories/route.ts",
    "src/app/api/owner/reasons/route.ts",
    "src/app/api/owner/quiz/draft/route.ts",
    "src/app/api/owner/quiz/publish/route.ts",
    "src/app/api/owner/quiz/restore/route.ts",
    "src/app/api/owner/chapters/[slug]/route.ts",
    "src/app/api/owner/chapters/[slug]/publish/route.ts",
    "src/app/api/owner/chapters/[slug]/restore/route.ts",
    "src/app/api/owner/media/route.ts",
    "src/app/api/owner/media/upload-url/route.ts",
    "src/app/api/owner/media/confirm/route.ts",
    "src/app/api/owner/media/cleanup/route.ts",
    "src/app/api/owner/media/library/route.ts",
  ];

  for (const rel of mutatingRoutes) {
    const src = readProjectFile(rel);
    assert.match(src, /requireOwnerMutationGuard/, `${rel} must call requireOwnerMutationGuard`);
  }

  // Behavioral check: cross-origin POST must be rejected by same-origin guard
  const { getAllowedOriginsForRequest, isSameOriginRequest } = await import(
    "../src/lib/birthday/security.ts"
  );
  const crossOriginReq = new Request("http://127.0.0.1:3000/api/owner/timeline", {
    method: "POST",
    headers: {
      host: "127.0.0.1:3000",
      origin: "https://evil.example",
    },
  });
  const allowed = getAllowedOriginsForRequest(crossOriginReq, "http://127.0.0.1:3000");
  assert.equal(isSameOriginRequest(crossOriginReq, allowed), false);

  const sameOriginReq = new Request("http://127.0.0.1:3000/api/owner/timeline", {
    method: "POST",
    headers: {
      host: "127.0.0.1:3000",
      origin: "http://127.0.0.1:3000",
    },
  });
  assert.equal(isSameOriginRequest(sameOriginReq, allowed), true);
});

test("OwnerStudio organizes navigation into the six Control Centre sections", () => {
  const studio = readProjectFile("src/components/owner/OwnerStudio.tsx");
  for (const label of [
    "Overview",
    "Chapters & Design",
    "Content Studio",
    "Media Library",
    "Guest & Birthday Preview",
    "System & Audit",
  ]) {
    assert.match(studio, new RegExp(label.replace("&", "\\&")));
  }
});

test("recordOwnerFailure sanitizes secrets and prefixes [FAILED] without breaking append-only constraints", async () => {
  const { recordOwnerFailure } = await import("../src/lib/owner/activity-log.ts");
  let inserted = null;
  const fakeAdmin = {
    from() {
      return {
        insert(row) {
          inserted = row;
          return Promise.resolve({ error: null });
        },
      };
    },
  };
  const res = await recordOwnerFailure(fakeAdmin, {
    ownerId: "owner-1",
    ownerEmail: "owner@example.com",
    action: "publish",
    area: "chapter",
    entityType: "chapter_content",
    entityId: "story-quiz",
    reason: "Publish failed with token=sk_secret_1234567890",
  });
  assert.equal(res.logged, true);
  assert.ok(inserted.summary.startsWith("[FAILED] "));
  assert.equal(inserted.summary.includes("sk_secret_"), false);
  assert.match(inserted.summary, /\[redacted\]/);
});

test("Design settings validation enforces allowlisted blush-pink tokens and rejects arbitrary fields", async () => {
  const ds = await import("../src/lib/owner/design-tokens.ts");
  const okGlobal = ds.validateGlobalDesignSettings({
    palettePreset: "warm-petal",
    typographyPairing: "editorial-serif",
    cardStyle: "rose-tinted",
  });
  assert.equal(okGlobal.ok, true);

  const badGlobal = ds.validateGlobalDesignSettings({
    palettePreset: "classic-blush",
    customCss: "body { background: black; }",
  });
  assert.equal(badGlobal.ok, false);

  const badChapter = ds.validateChapterDesignMetadata({
    themeVariant: "blush-warm",
    script: "alert(1)",
  });
  assert.equal(badChapter.ok, false);

  const settingsRoute = readProjectFile("src/app/api/owner/chapters/[slug]/settings/route.ts");
  const designRoute = readProjectFile("src/app/api/owner/design/route.ts");
  assert.match(settingsRoute, /requireOwnerMutationGuard/);
  assert.match(designRoute, /requireOwnerMutationGuard/);

  const sql = readProjectFile("supabase/migrations/20261224100000_site_design_settings.sql");
  assert.match(sql, /REVOKE ALL ON TABLE public\.site_design_settings FROM PUBLIC, anon, authenticated/);
});

test("Chapters 12 and 14 have owner-editable CMS schemas, editors, and sample fixture protection", () => {
  const schemas = readProjectFile("src/lib/owner/chapter-schemas.ts");
  const registry = readProjectFile("src/lib/owner/chapter-registry.ts");
  const editor = readProjectFile("src/components/owner/OwnerStaticChapterEditor.tsx");
  const shell = readProjectFile("src/components/garden/GardenChapterShell.tsx");
  const preview = readProjectFile("src/components/owner/OwnerPreviewStudio.tsx");
  const mig = readProjectFile("supabase/migrations/20261224100100_chapter_content_ch12_ch14.sql");

  assert.match(schemas, /"virtual-gifts"/);
  assert.match(schemas, /"confetti-fireworks"/);
  assert.match(schemas, /Virtual Gift\(s\) still match the sample fixture messages/);
  assert.match(schemas, /Confetti & Fireworks celebration message still matches the sample fixture/);

  assert.match(registry, /slug:\s*"virtual-gifts"[\s\S]*?editorWorkspace:\s*"virtual-gifts"/);
  assert.match(registry, /slug:\s*"confetti-fireworks"[\s\S]*?editorWorkspace:\s*"confetti-fireworks"/);

  assert.match(editor, /case "virtual-gifts":/);
  assert.match(editor, /case "confetti-fireworks":/);
  assert.match(shell, /staticChapters\?\.\["virtual-gifts"\]/);
  assert.match(shell, /staticChapters\?\.\["confetti-fireworks"\]/);
  assert.match(preview, /staticChapterDrafts\?\.\["virtual-gifts"\]/);
  assert.match(preview, /staticChapterDrafts\?\.\["confetti-fireworks"\]/);
  assert.match(mig, /'virtual-gifts'/);
  assert.match(mig, /'confetti-fireworks'/);
});

test("Media path usage checks chapter_settings & site_design_settings and replace swaps safely", async () => {
  const { replaceMediaPathInPayload } = await import("../src/lib/media/path-usage.ts");
  const sample = {
    photoSrc: "memories/old.png",
    nested: [{ imagePath: "memories/old.png" }, { imagePath: "memories/keep.png" }],
  };
  const swapped = replaceMediaPathInPayload(sample, "memories/old.png", "memories/new.png");
  assert.equal(swapped.changed, true);
  assert.equal(swapped.updated.photoSrc, "memories/new.png");
  assert.equal(swapped.updated.nested[0].imagePath, "memories/new.png");
  assert.equal(swapped.updated.nested[1].imagePath, "memories/keep.png");

  const pathUsageSrc = readProjectFile("src/lib/media/path-usage.ts");
  assert.match(pathUsageSrc, /from\("chapter_settings"\)/);
  assert.match(pathUsageSrc, /from\("site_design_settings"\)/);

  const replaceRoute = readProjectFile("src/app/api/owner/media/replace/route.ts");
  assert.match(replaceRoute, /requireOwnerMutationGuard/);
  assert.match(replaceRoute, /isMediaReservedForDeletion/);
});

test("Revision diff modal and PreviewStudio include comparison, reduced-motion & isolated reset", () => {
  const diffModal = readProjectFile("src/components/owner/OwnerRevisionDiffModal.tsx");
  assert.match(diffModal, /computeRevisionDiff/);
  assert.match(diffModal, /Currently Published/);
  assert.match(diffModal, /Draft Value/);

  const staticEditor = readProjectFile("src/components/owner/OwnerStaticChapterEditor.tsx");
  assert.match(staticEditor, /OwnerRevisionDiffModal/);
  assert.match(staticEditor, /Compare Changes/);

  const preview = readProjectFile("src/components/owner/OwnerPreviewStudio.tsx");
  assert.match(preview, /Reduced Motion/);
  assert.match(preview, /Reset Isolated Test Session/);
  assert.doesNotMatch(preview, /localStorage\.(setItem|getItem|removeItem|clear)/);
});

test("Blocker A: Ch 12 & 14 SQL RPCs accept new slugs, validate payloads, and preserve service_role-only grants", () => {
  const mig = readProjectFile("supabase/migrations/20261224100100_chapter_content_ch12_ch14.sql");
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.save_chapter_draft\(/);
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.publish_chapter_content\(/);
  assert.match(mig, /'virtual-gifts'/);
  assert.match(mig, /'confetti-fireworks'/);
  assert.match(mig, /ARRAY\['clues', 'cards', 'segments', 'stars', 'envelopes', 'gifts'\]/);
  assert.match(mig, /ELSIF p_chapter_slug = 'virtual-gifts' THEN/);
  assert.match(mig, /ELSIF p_chapter_slug = 'confetti-fireworks' THEN/);
  assert.match(mig, /SECURITY DEFINER[\s\S]*?SET search_path = public, pg_temp/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.save_chapter_draft\(text, integer, jsonb, boolean\) FROM PUBLIC, anon, authenticated/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.save_chapter_draft\(text, integer, jsonb, boolean\) TO service_role/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.publish_chapter_content\(text, integer\) FROM PUBLIC, anon, authenticated/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.publish_chapter_content\(text, integer\) TO service_role/);
});

test("Blocker B: Guest rendering consumes published global and per-chapter design tokens safely", async () => {
  const ds = await import("../src/lib/owner/design-tokens.ts");

  const validGlobal = ds.resolveGlobalDesignPresentation({
    palettePreset: "warm-petal",
    typographyPairing: "editorial-serif",
    backgroundTreatment: "warm-linen",
    cardStyle: "rose-tinted",
    decorativeAccent: "hearts-and-petals",
    animationIntensity: "reduced",
  });
  assert.equal(validGlobal.resolved.palettePreset, "warm-petal");
  assert.equal(validGlobal.styleVars["--rose-500"], "#c2536b");
  assert.equal(validGlobal.dataAttributes["data-design-palette"], "warm-petal");
  assert.equal(validGlobal.reducedMotion, true);

  const invalidGlobal = ds.resolveGlobalDesignPresentation({
    palettePreset: "neon-hacker",
    customCss: "body{display:none}",
  });
  assert.equal(invalidGlobal.resolved.palettePreset, "classic-blush");
  assert.equal(invalidGlobal.styleVars["--rose-500"], "#c45478");
  assert.equal(invalidGlobal.reducedMotion, false);

  const missingChapter = ds.resolveChapterDesignPresentation(undefined);
  assert.deepEqual(missingChapter.styleVars, {});
  assert.equal(missingChapter.reducedMotion, null);

  const validChapter = ds.resolveChapterDesignPresentation({
    themeVariant: "blush-warm",
    backgroundTint: "warm-peach",
    motionSetting: "reduced",
  });
  assert.equal(validChapter.styleVars["--background"], "#fff1eb");
  assert.equal(validChapter.dataAttributes["data-chapter-theme"], "blush-warm");
  assert.equal(validChapter.reducedMotion, true);

  const layout = readProjectFile("src/app/layout.tsx");
  const gardenPage = readProjectFile("src/app/garden/page.tsx");
  const gardenExp = readProjectFile("src/components/garden/GardenExperience.tsx");
  const chapterShell = readProjectFile("src/components/garden/GardenChapterShell.tsx");

  assert.match(layout, /getPublishedDesignSettings/);
  assert.match(layout, /resolveGlobalDesignPresentation/);
  assert.match(gardenPage, /getPublishedDesignSettings/);
  assert.match(gardenPage, /getChapterSettingsMap/);
  assert.match(gardenExp, /resolveGlobalDesignPresentation/);
  assert.match(chapterShell, /resolveChapterDesignPresentation/);
  assert.match(chapterShell, /PROTECTED_CHAPTER_SLUGS/);
});

test("Blocker C: Atomic media replacement RPC covers all 5 tables and route enforces transactional swap", () => {
  const mig = readProjectFile("supabase/migrations/20261224100200_atomic_media_replace.sql");
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.jsonb_replace_media_path/);
  assert.match(mig, /CREATE OR REPLACE FUNCTION public\.replace_media_path/);
  assert.match(mig, /pg_advisory_xact_lock/);
  assert.match(mig, /media_deletion_reservations/);
  assert.match(mig, /UPDATE public\.timeline_events/);
  assert.match(mig, /UPDATE public\.memories/);
  assert.match(mig, /UPDATE public\.chapter_content[\s\S]*?status IN \('draft', 'published', 'archived'\)/);
  assert.match(mig, /UPDATE public\.chapter_settings/);
  assert.match(mig, /UPDATE public\.site_design_settings/);
  assert.match(mig, /REVOKE EXECUTE ON FUNCTION public\.replace_media_path\(text, text\) FROM PUBLIC, anon, authenticated/);
  assert.match(mig, /GRANT EXECUTE ON FUNCTION public\.replace_media_path\(text, text\) TO service_role/);

  const route = readProjectFile("src/app/api/owner/media/replace/route.ts");
  assert.match(route, /\.rpc\("replace_media_path"/);
  assert.match(route, /isMediaReservedForDeletion\(admin, oldPath\)/);
  assert.match(route, /isMediaReservedForDeletion\(admin, newPath\)/);
});

test("Chapters 15, 16, and 17 are owner-editable, guarded, and exclude Chapter 13", async () => {
  const ps = await import("../src/lib/owner/planned-chapter-schemas.ts");

  assert.equal(ps.isPlannedEditableSlug("final-birthday-message"), true);
  assert.equal(ps.isPlannedEditableSlug("future-chapter"), true);
  assert.equal(ps.isPlannedEditableSlug("will-you-marry-me"), true);
  assert.equal(ps.isPlannedEditableSlug("birthday-cake"), false);

  const badCh15 = ps.validatePlannedChapterPayload("final-birthday-message", {
    ...ps.DEFAULT_FINAL_BIRTHDAY_MESSAGE,
    paragraphs: [],
  });
  assert.equal(badCh15.ok, false);

  const sampleCheck15 = ps.checkPlannedChapterPublishReadiness(
    "final-birthday-message",
    { ...ps.DEFAULT_FINAL_BIRTHDAY_MESSAGE, isSampleContent: false },
  );
  assert.equal(sampleCheck15.ok, false);

  const validCh16 = ps.validatePlannedChapterPayload("future-chapter", {
    eyebrow: "next chapter",
    title: "Our Next Adventure",
    description: "Custom future chapter description.",
    badgeLabel: "Soon",
    isSampleContent: false,
  });
  assert.equal(validCh16.ok, true);
  assert.equal(
    ps.checkPlannedChapterPublishReadiness("future-chapter", validCh16.data).ok,
    true,
  );

  const validCh17 = ps.validatePlannedChapterPayload("will-you-marry-me", {
    ...ps.DEFAULT_PROPOSAL_CONTENT,
    intro: "Custom heartfelt proposal note.",
    isSampleContent: false,
  });
  assert.equal(validCh17.ok, true);
  assert.equal(
    ps.checkPlannedChapterPublishReadiness("will-you-marry-me", validCh17.data).ok,
    true,
  );

  const apiRoute = readProjectFile("src/app/api/owner/planned-chapters/[slug]/route.ts");
  assert.match(apiRoute, /requireOwnerApiUser/);
  assert.match(apiRoute, /requireOwnerMutationGuard/);
  assert.match(apiRoute, /isPlannedEditableSlug/);

  const designSettings = readProjectFile("src/lib/owner/design-settings.ts");
  assert.match(designSettings, /plannedChapters/);
  const designRoute = readProjectFile("src/app/api/owner/design/route.ts");
  assert.match(designRoute, /plannedChapters/);

  const shell = readProjectFile("src/components/garden/GardenChapterShell.tsx");
  assert.match(shell, /storyContent\.plannedChapters\?\.\["final-birthday-message"\]/);
  assert.match(shell, /storyContent\.plannedChapters\?\.\["future-chapter"\]/);
  assert.match(shell, /storyContent\.plannedChapters\?\.\["will-you-marry-me"\]/);

  const chapterManager = readProjectFile("src/components/owner/OwnerChapterManager.tsx");
  assert.match(chapterManager, /chapter\.slug === "birthday-cake"/);
  assert.match(chapterManager, /Protected Chapter/);
});

test("Owner Control Centre 3.0: Global search, quality checker, design tokens, and Ch 13 exclusion", async () => {
  const { searchOwnerContent } = await import("../src/lib/owner/content-search.ts");
  const { runContentQualityCheck } = await import("../src/lib/owner/content-quality.ts");
  const ds = await import("../src/lib/owner/design-tokens.ts");

  const searchRes = searchOwnerContent(
    {
      timeline: [
        {
          id: "t1",
          title: "First Coffee",
          eventDate: "2024-01-01",
          description: "Warm latte",
          isPublished: true,
        },
      ],
      memories: [],
      reasons: [],
      quiz: null,
      staticChapters: {
        "birthday-cake": { finaleTitle: "First Coffee" },
        "virtual-gifts": { title: "First Coffee Gift" },
      },
      plannedChapterDrafts: {
        "will-you-marry-me": { intro: "First Coffee Forever" },
      },
    },
    "First Coffee",
  );
  assert.ok(searchRes.some((r) => r.chapterSlug === "relationship-timeline" && r.status === "published"));
  assert.ok(searchRes.some((r) => r.chapterSlug === "virtual-gifts" && r.status === "published"));
  assert.ok(searchRes.some((r) => r.chapterSlug === "will-you-marry-me" && r.status === "draft"));
  assert.equal(searchRes.some((r) => r.chapterSlug === "birthday-cake"), false);

  const quality = runContentQualityCheck({
    timeline: [],
    memories: [],
    reasons: [
      { id: "r1", reasonNumber: 1, title: "A", message: "Same", isPublished: true },
      { id: "r2", reasonNumber: 2, title: "B", message: "Same", isPublished: true },
    ],
    quiz: null,
    hasPublishedQuiz: false,
    brokenMediaPaths: ["memories/broken.png"],
  });
  assert.equal(quality.checkedChapters, 16);
  assert.ok(quality.errorCount >= 2);
  assert.ok(quality.issues.some((i) => i.category === "duplicate-content"));
  assert.equal(quality.issues.some((i) => i.chapterSlug === "birthday-cake"), false);

  const designPres = ds.resolveGlobalDesignPresentation({
    contentWidth: "airy",
    visualEffect: "floating-petals",
  });
  assert.equal(designPres.styleVars["--design-max-width"], "74rem");
  assert.equal(designPres.dataAttributes["data-design-effect"], "floating-petals");

  const studio = readProjectFile("src/components/owner/OwnerStudio.tsx");
  assert.match(studio, /OwnerGlobalSearch/);
  assert.match(studio, /OwnerPublishingCommandCentre/);
  assert.match(studio, /OwnerJourneySimulator/);
  assert.match(studio, /OwnerQualityChecker/);

  const designStudio = readProjectFile("src/components/owner/OwnerDesignStudio.tsx");
  assert.match(designStudio, /c\.slug !== "birthday-cake"/);
});

test("Owner Control Centre 3.0 Prompt 2: Impact analyser, checklist, workspace prefs, Visual QA Lab, and diff types", async () => {
  const { analyzeChangeImpact } = await import("../src/lib/owner/change-impact.ts");
  const { buildReleaseChecklist } = await import("../src/lib/owner/release-checklist.ts");
  const { validateOwnerWorkspacePreferences } = await import("../src/lib/owner/workspace-prefs.ts");

  const globalImpact = analyzeChangeImpact({ kind: "global-design" });
  assert.equal(globalImpact.impactLevel, "high");
  assert.equal(globalImpact.viewportScope, "desktop-and-mobile");

  const mediaImpact = analyzeChangeImpact({
    kind: "media-replace",
    mediaUsageCount: 3,
    affectedMediaPaths: ["memories/a.png"],
  });
  assert.equal(mediaImpact.disruptsPublishedContent, true);

  const checklist = buildReleaseChecklist({
    timeline: [{ imagePath: null, imageUrl: null, isPublished: true }],
    memories: [{ imagePath: "memories/a.png", imageUrl: "https://signed.example/a.png", isPublished: true }],
    reasons: Array.from({ length: 10 }, () => ({ isPublished: true })),
    hasPublishedQuiz: true,
  });
  assert.equal(checklist.totalChapters, 16);
  assert.equal(checklist.items.some((i) => i.slug === "birthday-cake"), false);
  assert.ok(checklist.averageScorePct > 0);

  const prefsCheck = validateOwnerWorkspacePreferences({
    favoriteChapters: ["relationship-timeline", "birthday-cake"],
    preferredViewport: "tablet-768",
    publishingReminders: ["Check puzzle photo"],
  });
  assert.equal(prefsCheck.ok, true);
  assert.deepEqual(prefsCheck.data.favoriteChapters, ["relationship-timeline"]);
  assert.equal(prefsCheck.data.preferredViewport, "tablet-768");

  const wsRoute = readProjectFile("src/app/api/owner/workspace/route.ts");
  assert.match(wsRoute, /requireOwnerApiUser/);
  assert.match(wsRoute, /requireOwnerMutationGuard/);

  const studio = readProjectFile("src/components/owner/OwnerStudio.tsx");
  assert.match(studio, /OwnerVisualQaLab/);
  assert.match(studio, /OwnerReleaseChecklist/);
  assert.match(studio, /OwnerWorkspacePanel/);

  const staticEditor = readProjectFile("src/components/owner/OwnerStaticChapterEditor.tsx");
  assert.match(staticEditor, /Compare Selected/);
  assert.match(staticEditor, /compareLeftId/);
  assert.match(staticEditor, /compareRightId/);

  const chapterGetRoute = readProjectFile("src/app/api/owner/chapters/[slug]/route.ts");
  assert.match(chapterGetRoute, /payload:\s*r\.payload/);
});
