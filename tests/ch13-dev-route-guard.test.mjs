import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

test("DEV ROUTE GUARD: /dev/ch13-stage-b calls notFound() in production", () => {
  const src = fs.readFileSync(
    path.join(process.cwd(), "src/app/dev/ch13-stage-b/page.tsx"),
    "utf8",
  );
  assert.match(src, /import\s+\{\s*notFound\s*\}\s+from\s+"next\/navigation"/);
  assert.match(src, /process\.env\.NODE_ENV\s*===\s*"production"/);
  assert.match(src, /notFound\(\)/);
});
