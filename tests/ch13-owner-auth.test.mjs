import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/env") {
      return { url: "mock:ch13-auth-env", shortCircuit: true };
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
    if (url === "mock:ch13-auth-env") {
      return {
        format: "module",
        shortCircuit: true,
        source: `
          export const publicEnv = { siteUrl: "http://127.0.0.1:3000", supabaseUrl: "" };
          export function getServerEnv() {
            return globalThis.__authEnv ?? { ownerEmail: "", ownerUserId: "", supabaseServiceRoleKey: "", supabaseUrl: "" };
          }
          export function isSupabaseConfigured() { return false; }
        `,
      };
    }
    return nextLoad(url, context);
  },
});

const { isAuthorizedOwnerUser } = await import("../src/lib/auth/guards.ts");

function withEnv(env, run) {
  globalThis.__authEnv = env;
  try {
    return run();
  } finally {
    delete globalThis.__authEnv;
  }
}

test("OWNER AUTHORIZATION: fails closed when no owner identifier is configured", () => {
  withEnv({ ownerEmail: "", ownerUserId: "" }, () => {
    assert.equal(isAuthorizedOwnerUser({ id: "user-1", email: "owner@example.com" }), false);
  });
});

test("OWNER AUTHORIZATION: checks configured email case-insensitively", () => {
  const env = { ownerEmail: " Owner@Example.com ", ownerUserId: "" };
  withEnv(env, () => {
    assert.equal(isAuthorizedOwnerUser({ id: "user-1", email: "owner@example.com" }), true);
    assert.equal(isAuthorizedOwnerUser({ id: "user-1", email: "OWNER@EXAMPLE.COM" }), true);
    assert.equal(isAuthorizedOwnerUser({ id: "user-1", email: "other@example.com" }), false);
    assert.equal(isAuthorizedOwnerUser({ id: "user-1", email: null }), false);
  });
});

test("OWNER AUTHORIZATION: checks configured user id", () => {
  const env = { ownerEmail: "", ownerUserId: " owner-user-id " };
  withEnv(env, () => {
    assert.equal(isAuthorizedOwnerUser({ id: "owner-user-id", email: "any@example.com" }), true);
    assert.equal(isAuthorizedOwnerUser({ id: "other-user", email: "any@example.com" }), false);
  });
});

test("OWNER AUTHORIZATION: requires both email and user id to match when both are configured", () => {
  const env = { ownerEmail: "owner@example.com", ownerUserId: "owner-user-id" };
  withEnv(env, () => {
    assert.equal(
      isAuthorizedOwnerUser({ id: "owner-user-id", email: "owner@example.com" }),
      true,
    );
    assert.equal(
      isAuthorizedOwnerUser({ id: "owner-user-id", email: "other@example.com" }),
      false,
    );
    assert.equal(
      isAuthorizedOwnerUser({ id: "other-user", email: "owner@example.com" }),
      false,
    );
  });
});
