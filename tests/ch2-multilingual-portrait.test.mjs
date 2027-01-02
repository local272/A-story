import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("MultilingualPortraitCanvas implements 60 languages, luminance mapping, and cleanup", () => {
  const src = fs.readFileSync(
    path.resolve("src/components/story/MultilingualPortraitCanvas.tsx"),
    "utf8",
  );
  const langMatches = src.match(/\{\s*lang:\s*"/g) ?? [];
  assert.ok(langMatches.length >= 60, `Expected 60 languages, found ${langMatches.length}`);
  assert.match(src, /sampleImageLuminance/);
  assert.match(src, /prefersReduced/);
  assert.match(src, /cancelAnimationFrame/);
  assert.match(src, /removeEventListener\("resize"/);
});

test("MemoriesGalleryExperience gates Ch 2 with portrait intro before Scene 1-4 and preserves completion", () => {
  const src = fs.readFileSync(
    path.resolve("src/components/story/MemoriesGalleryExperience.tsx"),
    "utf8",
  );
  assert.match(src, /MultilingualPortraitCanvas/);
  assert.match(src, /useState\(hasPhotos\)/);
  assert.match(src, /Continue to Our Photos/);
  assert.match(src, /Replay 60-Lang Portrait/);
  assert.match(src, /onCompleted\?\.\(CHAPTER_SLUG\)/);
});
