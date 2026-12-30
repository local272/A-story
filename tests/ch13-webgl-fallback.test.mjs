import assert from "node:assert/strict";
import test from "node:test";
import { probeWebGLSupport } from "../src/lib/ch13-world/webgl-support.ts";

test("probeWebGLSupport returns unavailable during SSR (undefined document)", () => {
  assert.equal(probeWebGLSupport(undefined), "unavailable");
});

test("probeWebGLSupport returns supported when webgl2 or webgl context is available and caches per document", () => {
  let calls = 0;
  const doc = {
    createElement: () => ({
      getContext: (id) => {
        calls += 1;
        return id === "webgl2" ? {} : null;
      },
    }),
  };

  assert.equal(probeWebGLSupport(doc), "supported");
  assert.equal(probeWebGLSupport(doc), "supported");
  assert.equal(calls, 1);
});

test("probeWebGLSupport returns unavailable when all WebGL contexts return null", () => {
  const doc = {
    createElement: () => ({
      getContext: () => null,
    }),
  };
  assert.equal(probeWebGLSupport(doc), "unavailable");
});

test("probeWebGLSupport returns unavailable when createElement or getContext throws", () => {
  const doc = {
    createElement: () => ({
      getContext: () => {
        throw new Error("WebGL blocked");
      },
    }),
  };
  assert.equal(probeWebGLSupport(doc), "unavailable");
});
