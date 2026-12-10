/**
 * Server-only upload authorization tokens for direct-to-storage photo uploads.
 *
 * A token proves that this server issued one exact storage path to one owner.
 * Confirm and cleanup routes must read the path from the token, never from the
 * request body, and must check the owner again.
 *
 * These tokens are stateless and are NOT single-use. A token can be replayed
 * until it expires. Confirm and cleanup must therefore be safe to repeat:
 * they only touch the one path in the token, and they never delete a file that
 * a database row still uses.
 *
 * This module imports node:crypto and the server env helper. Never import it
 * into browser code. The signing secret stays on the server.
 */

import crypto from "node:crypto";
import { signHmacToken, verifyHmacToken } from "@/lib/auth/crypto";
import { getServerEnv } from "@/lib/env";

export const MEDIA_FOLDERS = ["timeline", "memories"] as const;
export type MediaFolder = (typeof MEDIA_FOLDERS)[number];

/** Token life. The storage signed URL itself may live longer; confirm sooner. */
export const UPLOAD_TOKEN_TTL_SECONDS = 30 * 60;

/** Same minimum length the guest session signer requires. */
const MIN_SECRET_LENGTH = 16;

/** Guard against very large strings before any crypto work. */
const MAX_TOKEN_LENGTH = 2048;

const TOKEN_VERSION = 1;

const UPLOAD_PATH_PATTERN =
  /^(timeline|memories)\/\d{13}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|gif)$/;

const NONCE_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export type UploadTokenFailureReason =
  | "missing-secret"
  | "invalid-input"
  | "malformed-token"
  | "bad-signature"
  | "expired"
  | "wrong-owner";

export interface UploadTokenClaims {
  ownerId: string;
  path: string;
  folder: MediaFolder;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

export type CreateUploadTokenResult =
  | { ok: true; token: string; claims: UploadTokenClaims }
  | { ok: false; reason: UploadTokenFailureReason };

export type VerifyUploadTokenResult =
  | { ok: true; claims: UploadTokenClaims }
  | { ok: false; reason: UploadTokenFailureReason };

interface TokenPayload {
  v: number;
  ownerId: string;
  path: string;
  folder: MediaFolder;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

export function isMediaFolder(value: unknown): value is MediaFolder {
  return (
    typeof value === "string" &&
    (MEDIA_FOLDERS as readonly string[]).includes(value)
  );
}

/**
 * The server generates every upload path in this form:
 * `<folder>/<epoch-ms>-<uuid>.<ext>`
 * Keep this in sync with `buildUploadPath` in the upload-url route.
 */
export function isMediaUploadPath(value: unknown): value is string {
  return typeof value === "string" && UPLOAD_PATH_PATTERN.test(value);
}

export function isPathInFolder(path: unknown, folder: MediaFolder): boolean {
  return (
    isMediaUploadPath(path) &&
    typeof path === "string" &&
    path.startsWith(`${folder}/`)
  );
}

function nowSecondsDefault(): number {
  return Math.floor(Date.now() / 1000);
}

function getSigningSecret(): string | null {
  const { sessionSigningSecret } = getServerEnv();
  if (!sessionSigningSecret || sessionSigningSecret.length < MIN_SECRET_LENGTH) {
    return null;
  }
  return sessionSigningSecret;
}

/**
 * Issue one upload token for one owner and one server-generated path.
 * `nowSeconds` and `nonce` exist for tests only; routes must use the defaults.
 */
export function createUploadToken(
  input: {
    ownerId: string;
    path: string;
    folder: MediaFolder;
    ttlSeconds?: number;
  },
  options?: { nowSeconds?: number; nonce?: string },
): CreateUploadTokenResult {
  const secret = getSigningSecret();
  if (!secret) {
    return { ok: false, reason: "missing-secret" };
  }

  const ownerId = typeof input.ownerId === "string" ? input.ownerId.trim() : "";
  if (!ownerId) {
    return { ok: false, reason: "invalid-input" };
  }

  if (!isMediaFolder(input.folder) || !isPathInFolder(input.path, input.folder)) {
    return { ok: false, reason: "invalid-input" };
  }

  const ttlSeconds = input.ttlSeconds ?? UPLOAD_TOKEN_TTL_SECONDS;
  if (
    !Number.isInteger(ttlSeconds) ||
    ttlSeconds <= 0 ||
    ttlSeconds > UPLOAD_TOKEN_TTL_SECONDS
  ) {
    return { ok: false, reason: "invalid-input" };
  }

  const issuedAt = options?.nowSeconds ?? nowSecondsDefault();
  if (!Number.isInteger(issuedAt) || issuedAt <= 0) {
    return { ok: false, reason: "invalid-input" };
  }

  const nonce = options?.nonce ?? crypto.randomBytes(16).toString("base64url");
  if (!NONCE_PATTERN.test(nonce)) {
    return { ok: false, reason: "invalid-input" };
  }

  const payload: TokenPayload = {
    v: TOKEN_VERSION,
    ownerId,
    path: input.path,
    folder: input.folder,
    issuedAt,
    expiresAt: issuedAt + ttlSeconds,
    nonce,
  };

  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );

  const claims: UploadTokenClaims = {
    ownerId: payload.ownerId,
    path: payload.path,
    folder: payload.folder,
    issuedAt: payload.issuedAt,
    expiresAt: payload.expiresAt,
    nonce: payload.nonce,
  };

  return { ok: true, token: signHmacToken(encoded, secret), claims };
}

/**
 * Verify a token for the currently authenticated owner.
 * Any failure returns a reason and no claims. Never trust input values.
 */
export function verifyUploadToken(
  token: unknown,
  expectedOwnerId: string,
  options?: { nowSeconds?: number },
): VerifyUploadTokenResult {
  const secret = getSigningSecret();
  if (!secret) {
    return { ok: false, reason: "missing-secret" };
  }

  if (typeof token !== "string" || !token || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, reason: "malformed-token" };
  }

  const ownerId =
    typeof expectedOwnerId === "string" ? expectedOwnerId.trim() : "";
  if (!ownerId) {
    return { ok: false, reason: "wrong-owner" };
  }

  const payloadText = verifyHmacToken(token, secret);
  if (!payloadText) {
    return { ok: false, reason: "bad-signature" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(
      Buffer.from(payloadText, "base64url").toString("utf8"),
    );
  } catch {
    return { ok: false, reason: "malformed-token" };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, reason: "malformed-token" };
  }

  const payload = parsed as Partial<TokenPayload>;

  if (payload.v !== TOKEN_VERSION) {
    return { ok: false, reason: "malformed-token" };
  }

  if (typeof payload.ownerId !== "string" || !payload.ownerId) {
    return { ok: false, reason: "malformed-token" };
  }

  if (payload.ownerId !== ownerId) {
    return { ok: false, reason: "wrong-owner" };
  }

  if (!isMediaFolder(payload.folder)) {
    return { ok: false, reason: "malformed-token" };
  }

  const objectPath = payload.path;
  if (typeof objectPath !== "string" || !isPathInFolder(objectPath, payload.folder)) {
    return { ok: false, reason: "malformed-token" };
  }

  const { issuedAt, expiresAt, nonce } = payload;

  if (
    !Number.isInteger(issuedAt) ||
    !Number.isInteger(expiresAt) ||
    typeof issuedAt !== "number" ||
    typeof expiresAt !== "number" ||
    issuedAt <= 0 ||
    expiresAt <= issuedAt ||
    expiresAt - issuedAt > UPLOAD_TOKEN_TTL_SECONDS
  ) {
    return { ok: false, reason: "malformed-token" };
  }

  if (typeof nonce !== "string" || !NONCE_PATTERN.test(nonce)) {
    return { ok: false, reason: "malformed-token" };
  }

  const nowSec = options?.nowSeconds ?? nowSecondsDefault();
  if (nowSec >= expiresAt) {
    return { ok: false, reason: "expired" };
  }

  return {
    ok: true,
    claims: {
      ownerId: payload.ownerId,
      path: objectPath,
      folder: payload.folder,
      issuedAt,
      expiresAt,
      nonce,
    },
  };
}
