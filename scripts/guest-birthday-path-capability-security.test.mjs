import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(process.cwd());
const MODULE_URL = pathToFileURL(
  path.join(ROOT, "src/lib/entrance/guest-birthday-path-capability.ts"),
).href;

const Capability = await import(MODULE_URL);

const results = [];
function check(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
    console.log("PASS " + name);
  } catch (error) {
    results.push({ name, ok: false, detail: String(error?.message || error) });
    console.log("FAIL " + name + " :: " + String(error?.message || error));
  }
}
async function checkAsync(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log("PASS " + name);
  } catch (error) {
    results.push({ name, ok: false, detail: String(error?.message || error) });
    console.log("FAIL " + name + " :: " + String(error?.message || error));
  }
}

function createMockAdmin(config = {}) {
  const queues = new Map();
  for (const [table, value] of Object.entries(config.tables || {})) {
    queues.set(table, Array.isArray(value) ? [...value] : [value]);
  }
  const rpcQueues = new Map();
  for (const [name, value] of Object.entries(config.rpc || {})) {
    rpcQueues.set(name, Array.isArray(value) ? [...value] : [value]);
  }

  return {
    from(table) {
      const queue = queues.get(table) || [];
      const result =
        queue.length > 0 ? queue.shift() : { data: null, error: null };
      const chain = {
        select() {
          return chain;
        },
        insert() {
          return chain;
        },
        eq() {
          return chain;
        },
        delete() {
          return chain;
        },
        lt() {
          return chain;
        },
        maybeSingle: async () => result,
        single: async () => result,
      };
      return chain;
    },
    async rpc(name) {
      const queue = rpcQueues.get(name) || [];
      if (queue.length > 0) return queue.shift();
      return { data: null, error: null };
    },
  };
}

const FUTURE = new Date(Date.now() + 60 * 60 * 1000).toISOString();

check("capability tokens are opaque and hashes are SHA-256", () => {
  const seen = new Set();
  for (let i = 0; i < 100; i += 1) {
    const { token, tokenHash } = Capability.generateGuestBirthdayPathCapability();
    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.match(tokenHash, /^[0-9a-f]{64}$/);
    assert.equal(Capability.hashGuestBirthdayPathCapability(token), tokenHash);
    assert.equal(seen.has(token), false);
    seen.add(token);
  }
});

check("capability token validation rejects malformed values", () => {
  assert.equal(Capability.isWellFormedGuestBirthdayPathCapabilityToken("a".repeat(43)), true);
  assert.equal(Capability.isWellFormedGuestBirthdayPathCapabilityToken(""), false);
  assert.equal(Capability.isWellFormedGuestBirthdayPathCapabilityToken(123), false);
  assert.equal(Capability.isWellFormedGuestBirthdayPathCapabilityToken("x".repeat(129)), false);
});

check("capability session binding separates guest sessions", () => {
  const a = Capability.hashGuestBirthdayPathSession("session-a");
  const b = Capability.hashGuestBirthdayPathSession("session-b");
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, Capability.hashGuestBirthdayPathSession("session-a"));
  assert.notEqual(a, b);
});

check("TTL is five minutes", () => {
  assert.equal(Capability.GUEST_BIRTHDAY_PATH_CAPABILITY_TTL_SECONDS, 300);
});

const sql = fs.readFileSync(
  path.join(ROOT, "supabase/migrations/004_guest_birthday_path_capabilities.sql"),
  "utf8",
);

check("migration creates dedicated hashed table with RLS and no public policies", () => {
  assert.match(sql, /create table if not exists public\.guest_birthday_path_capabilities/);
  assert.match(sql, /capability_hash text not null unique/);
  assert.match(sql, /alter table public\.guest_birthday_path_capabilities enable row level security/);
  assert.doesNotMatch(sql, /create policy/i);
  assert.doesNotMatch(sql, /birthday_links|birthday_grants/);
});

check("migration consumes atomically through service role", () => {
  assert.match(sql, /update public\.guest_birthday_path_capabilities/);
  assert.match(sql, /consumed_at is null/);
  assert.match(sql, /expires_at > p_now/);
  assert.match(sql, /security definer/);
  assert.match(sql, /set search_path = public, pg_temp/);
  assert.match(sql, /revoke all on function public\.consume_guest_birthday_path_capability/);
  assert.match(sql, /grant execute on function public\.consume_guest_birthday_path_capability[\s\S]*to service_role/);
});

check("migration avoids RETURNS TABLE output-variable ambiguity", () => {
  assert.match(sql, /update public\.guest_birthday_path_capabilities as c/);
  assert.match(sql, /returning c\.id, c\.expires_at into v_id, v_expires/);
  assert.doesNotMatch(sql, /returning id, expires_at into/);
});

const permissionsSql = fs.readFileSync(
  path.join(
    ROOT,
    "supabase/migrations/005_guest_birthday_path_capability_permissions.sql",
  ),
  "utf8",
);

check("migration 005 revokes browser-role table access and grants service_role only", () => {
  assert.match(permissionsSql, /revoke all privileges\s+on table public\.guest_birthday_path_capabilities\s+from public, anon, authenticated;/i);
  assert.match(permissionsSql, /grant select, insert, update, delete\s+on table public\.guest_birthday_path_capabilities\s+to service_role;/i);
  assert.doesNotMatch(permissionsSql, /grant [^;]+ to (anon|authenticated|public)/i);
  assert.match(permissionsSql, /alter table public\.guest_birthday_path_capabilities enable row level security;/i);
});

check("migration 005 secures the RPC and includes read-only verification queries", () => {
  assert.match(permissionsSql, /revoke all\s+on function public\.consume_guest_birthday_path_capability\(text, text, timestamptz\)\s+from public, anon, authenticated;/i);
  assert.match(permissionsSql, /grant execute\s+on function public\.consume_guest_birthday_path_capability\(text, text, timestamptz\)\s+to service_role;/i);
  assert.match(permissionsSql, /has_table_privilege\(/i);
  assert.match(permissionsSql, /aclexplode\(/i);
  assert.match(permissionsSql, /pg_policies/i);
  assert.match(permissionsSql, /has_function_privilege\(/i);
  assert.match(permissionsSql, /pg_default_acl/i);
  assert.match(permissionsSql, /pg_auth_members/i);
});

check("capability backend does not reuse public birthday tables", () => {
  const files = [
    "src/lib/entrance/guest-birthday-path-capability.ts",
    "src/app/api/entrance/birthday-path/route.ts",
    "src/app/api/entrance/birthday-path/activate/route.ts",
  ];
  for (const file of files) {
    const text = fs.readFileSync(path.join(ROOT, file), "utf8");
    assert.doesNotMatch(text, /birthday_links|birthday_grants/);
    assert.doesNotMatch(text, /saveGuestProgression|writeGuestProgression|completeChapter|localStorage/);
  }
});

await checkAsync("store: successful issuance insert returns details", async () => {
  const admin = createMockAdmin({
    tables: {
      guest_birthday_path_capabilities: [
        {
          data: {
            id: "11111111-1111-4111-8111-111111111111",
            expires_at: FUTURE,
          },
          error: null,
        },
      ],
    },
  });

  const result = await Capability.createGuestBirthdayPathCapability(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
    expiresAt: new Date(FUTURE),
  });

  assert.equal(result.ok, true);
  assert.equal(result.id, "11111111-1111-4111-8111-111111111111");
  assert.equal(result.expiresAt, FUTURE);
});

await checkAsync("store: issuance database error is reported", async () => {
  const admin = createMockAdmin({
    tables: {
      guest_birthday_path_capabilities: [{ data: null, error: { message: "db down" } }],
    },
  });

  const result = await Capability.createGuestBirthdayPathCapability(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
    expiresAt: new Date(FUTURE),
  });

  assert.equal(result.ok, false);
  assert.equal(result.reason, "db-error");
});

await checkAsync("store: successful consumption returns not already consumed", async () => {
  const admin = createMockAdmin({
    rpc: {
      consume_guest_birthday_path_capability: [
        {
          data: [
            {
              id: "22222222-2222-4222-8222-222222222222",
              expires_at: FUTURE,
              already_consumed: false,
            },
          ],
          error: null,
        },
      ],
    },
  });

  const result = await Capability.consumeGuestBirthdayPathCapability(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
  });

  assert.equal(result.ok, true);
  assert.equal(result.alreadyConsumed, false);
});

await checkAsync("store: repeated consumption returns already consumed", async () => {
  const admin = createMockAdmin({
    rpc: {
      consume_guest_birthday_path_capability: [
        {
          data: [
            {
              id: "22222222-2222-4222-8222-222222222222",
              expires_at: FUTURE,
              already_consumed: true,
            },
          ],
          error: null,
        },
      ],
    },
  });

  const result = await Capability.consumeGuestBirthdayPathCapability(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
  });

  assert.equal(result.ok, true);
  assert.equal(result.alreadyConsumed, true);
});

await checkAsync("store: unavailable consumption is not a database error", async () => {
  const admin = createMockAdmin({
    rpc: {
      consume_guest_birthday_path_capability: [{ data: null, error: null }],
    },
  });

  const result = await Capability.consumeGuestBirthdayPathCapability(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
  });

  assert.equal(result.ok, false);
  assert.equal(result.reason, "unavailable");
});

await checkAsync("store: consumption database error is reported", async () => {
  const admin = createMockAdmin({
    rpc: {
      consume_guest_birthday_path_capability: [{ data: null, error: { message: "db down" } }],
    },
  });

  const result = await Capability.consumeGuestBirthdayPathCapability(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
  });

  assert.equal(result.ok, false);
  assert.equal(result.reason, "db-error");
});

await checkAsync("store: valid status is accepted", async () => {
  const admin = createMockAdmin({
    tables: {
      guest_birthday_path_capabilities: [
        {
          data: {
            id: "33333333-3333-4333-8333-333333333333",
            expires_at: FUTURE,
            consumed_at: null,
            guest_session_hash: "b".repeat(64),
          },
          error: null,
        },
      ],
    },
  });

  const result = await Capability.getGuestBirthdayPathCapabilityStatus(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
  });

  assert.equal(result.ok, true);
  assert.equal(result.consumed, false);
});

await checkAsync("store: wrong session status is rejected", async () => {
  const admin = createMockAdmin({
    tables: {
      guest_birthday_path_capabilities: [
        {
          data: {
            id: "33333333-3333-4333-8333-333333333333",
            expires_at: FUTURE,
            consumed_at: null,
            guest_session_hash: "c".repeat(64),
          },
          error: null,
        },
      ],
    },
  });

  const result = await Capability.getGuestBirthdayPathCapabilityStatus(admin, {
    capabilityHash: "a".repeat(64),
    guestSessionHash: "b".repeat(64),
  });

  assert.equal(result.ok, false);
  assert.equal(result.reason, "unavailable");
});

const failed = results.filter((result) => !result.ok);
console.log(
  `\nSUMMARY: ${results.length - failed.length}/${results.length} checks passed, ${failed.length} failed`,
);
if (failed.length) {
  for (const item of failed) {
    console.log("FAILED: " + item.name + " :: " + item.detail);
  }
  process.exit(1);
}