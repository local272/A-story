import assert from "node:assert/strict";
import test from "node:test";
import {
  QUALITY_TIER_CONFIGS,
  resolveInitialQualityTier,
} from "../src/lib/ch13-world/quality-tier.ts";

test("360x800 with fine pointer resolves to mobile tier and reduces scene budgets", () => {
  const tier = resolveInitialQualityTier({
    innerWidth: 360,
    innerHeight: 800,
    isCoarsePointer: false,
    deviceMemory: 4,
    hardwareConcurrency: 4,
  });
  assert.equal(tier.id, "mid-mobile");
  assert.equal(tier.shadowsEnabled, false);
  assert.equal(tier.maxDpr, 1.5);
  assert.ok(tier.petalCount < QUALITY_TIER_CONFIGS.desktop.petalCount);
  assert.ok(tier.lightCount < QUALITY_TIER_CONFIGS.desktop.lightCount);

  const highSpecNarrow = resolveInitialQualityTier({
    innerWidth: 360,
    innerHeight: 800,
    isCoarsePointer: false,
    deviceMemory: 8,
    hardwareConcurrency: 12,
  });
  assert.equal(highSpecNarrow.id, "high-mobile");
  assert.notEqual(highSpecNarrow.id, "desktop");
});

test("390x844 with coarse pointer resolves to mobile tier", () => {
  const tier = resolveInitialQualityTier({
    innerWidth: 390,
    innerHeight: 844,
    isCoarsePointer: true,
    deviceMemory: 4,
    hardwareConcurrency: 6,
  });
  assert.equal(tier.id, "mid-mobile");
  assert.equal(tier.bloomEnabled, false);
});

test("412x915 with fine pointer resolves to mobile tier", () => {
  const tier = resolveInitialQualityTier({
    innerWidth: 412,
    innerHeight: 915,
    isCoarsePointer: false,
    deviceMemory: 4,
    hardwareConcurrency: 4,
  });
  assert.equal(tier.id, "mid-mobile");
  assert.notEqual(tier.id, "desktop");
});

test("768x1024 tablet resolves to high-mobile regardless of pointer", () => {
  const coarseTablet = resolveInitialQualityTier({
    innerWidth: 768,
    innerHeight: 1024,
    isCoarsePointer: true,
    deviceMemory: 8,
    hardwareConcurrency: 8,
  });
  const fineTablet = resolveInitialQualityTier({
    innerWidth: 768,
    innerHeight: 1024,
    isCoarsePointer: false,
    deviceMemory: 8,
    hardwareConcurrency: 8,
  });
  assert.equal(coarseTablet.id, "high-mobile");
  assert.equal(fineTablet.id, "high-mobile");
  assert.equal(fineTablet.shadowMapSize, 1024);
});

test("1440x900 desktop with fine pointer resolves to desktop tier", () => {
  const tier = resolveInitialQualityTier({
    innerWidth: 1440,
    innerHeight: 900,
    isCoarsePointer: false,
    deviceMemory: 8,
    hardwareConcurrency: 8,
  });
  assert.equal(tier.id, "desktop");
  assert.equal(tier.shadowMapSize, 2048);
  assert.equal(tier.bloomEnabled, true);
  assert.equal(tier.petalCount, 350);
  assert.equal(tier.lightCount, 200);
});
