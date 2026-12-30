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
  CH13_RESUME_REFRESH_BUFFER_MS,
  shouldRefreshSignedPhotosOnResume,
} = await import("../src/lib/ch13-world/photo-refresh.ts");

test("RESUME REFRESH: skips null/unexpired URLs and refreshes within buffer or after expiry", () => {
  const now = 1_700_000_000_000;
  assert.equal(shouldRefreshSignedPhotosOnResume(null, now), false);
  assert.equal(shouldRefreshSignedPhotosOnResume(Number.NaN, now), false);

  // Unexpired (30 min remaining > 15 min buffer) -> no unnecessary refresh
  assert.equal(shouldRefreshSignedPhotosOnResume(now + 30 * 60 * 1000, now), false);

  // Within buffer (10 min remaining <= 15 min buffer) -> refresh
  assert.equal(shouldRefreshSignedPhotosOnResume(now + 10 * 60 * 1000, now), true);

  // Exactly at buffer boundary -> refresh
  assert.equal(
    shouldRefreshSignedPhotosOnResume(now + CH13_RESUME_REFRESH_BUFFER_MS, now),
    true,
  );

  // Already expired -> refresh
  assert.equal(shouldRefreshSignedPhotosOnResume(now - 5_000, now), true);
});

test("SUSPENSION HARDENING: Chapter13WorldCanvas wires and cleans up visibilitychange, blur, and focus", () => {
  const canvasSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/story/ch13-world/Chapter13WorldCanvas.tsx"),
    "utf8",
  );
  assert.match(canvasSrc, /document\.addEventListener\("visibilitychange", onVisibilityChange\)/);
  assert.match(canvasSrc, /window\.addEventListener\("blur", onWindowBlur\)/);
  assert.match(canvasSrc, /window\.addEventListener\("focus", onWindowFocus\)/);
  assert.match(canvasSrc, /document\.removeEventListener\("visibilitychange", onVisibilityChange\)/);
  assert.match(canvasSrc, /window\.removeEventListener\("blur", onWindowBlur\)/);
  assert.match(canvasSrc, /window\.removeEventListener\("focus", onWindowFocus\)/);
  assert.match(canvasSrc, /shouldRefreshSignedPhotosOnResume\(currentExpiresAtMs\)/);
});

test("CANDLE TRAY LAYOUT: StageCMobileControls stacks candle tray above joystick/interact below sm and resets stick on blur/hide", () => {
  const controlsSrc = fs.readFileSync(
    path.join(process.cwd(), "src/components/story/ch13-world/StageCMobileControls.tsx"),
    "utf8",
  );
  assert.match(controlsSrc, /flex-wrap items-end justify-between/);
  assert.match(controlsSrc, /data-stage-f-candle-tray=""/);
  assert.match(controlsSrc, /order-1 mx-auto flex w-full/);
  assert.match(controlsSrc, /md:order-2 md:grid md:w-auto/);
  assert.match(controlsSrc, /order-2 relative flex h-28 w-28/);
  assert.match(controlsSrc, /order-3 inline-flex min-h-\[48px\]/);
  assert.match(controlsSrc, /min-h-\[44px\] min-w-\[44px\]/);
  assert.match(controlsSrc, /document\.addEventListener\("visibilitychange"/);
  assert.match(controlsSrc, /window\.addEventListener\("blur"/);
});
