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
  assert.doesNotMatch(ch16, /onCompleted/);
  assert.match(ch17, /handleAcceptYes[\s\S]*?onCompleted\?\.\(CHAPTER_SLUG\)/);
});
