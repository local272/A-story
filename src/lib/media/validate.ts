/**
 * Shared media validation rules.
 * This module has no server-only imports, so the client and the API can both use it.
 * Photo rules are active now. Video rules will be added in a later phase.
 */

export const PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export type PhotoMimeType = (typeof PHOTO_MIME_TYPES)[number];

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTO_MEGABYTES = MAX_PHOTO_BYTES / (1024 * 1024);

/** Number of leading bytes needed to detect every allowed photo type. */
export const PHOTO_SIGNATURE_BYTES = 16;

export const PHOTO_ACCEPT_ATTRIBUTE = PHOTO_MIME_TYPES.join(",");

const PHOTO_EXTENSIONS: Record<PhotoMimeType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export const PHOTO_EMPTY_ERROR = "This file is empty.";
export const PHOTO_TYPE_ERROR =
  "Only JPG, PNG, WebP or GIF photos are allowed.";
export const PHOTO_SIZE_ERROR = `Photos must be ${MAX_PHOTO_MEGABYTES} MB or smaller.`;
export const PHOTO_SIGNATURE_ERROR =
  "This file is not a real JPG, PNG, WebP or GIF image.";

export type PhotoValidationResult =
  | { ok: true; mimeType: PhotoMimeType; extension: string }
  | { ok: false; message: string };

export function isPhotoMimeType(value: string): value is PhotoMimeType {
  return (PHOTO_MIME_TYPES as readonly string[]).includes(value);
}

export function photoExtensionFor(mimeType: PhotoMimeType): string {
  return PHOTO_EXTENSIONS[mimeType];
}

function startsWith(
  bytes: Uint8Array,
  signature: readonly number[],
  offset = 0,
): boolean {
  if (bytes.length < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[offset + i] !== signature[i]) return false;
  }
  return true;
}

/**
 * Detect a photo type from the file bytes, not from the browser MIME type.
 */
export function detectPhotoMimeType(bytes: Uint8Array): PhotoMimeType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";

  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }

  const isGifHeader =
    startsWith(bytes, [0x47, 0x49, 0x46, 0x38]) &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61;
  if (isGifHeader) return "image/gif";

  const isWebp =
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8);
  if (isWebp) return "image/webp";

  return null;
}

/**
 * Check a photo before or after upload.
 * `bytes` holds the first `PHOTO_SIGNATURE_BYTES` bytes of the file.
 * A declared MIME type must be on the list. The stored type comes from the bytes.
 */
export function validatePhotoBytes(input: {
  bytes: Uint8Array;
  size: number;
  declaredType?: string | null;
}): PhotoValidationResult {
  if (input.size <= 0) {
    return { ok: false, message: PHOTO_EMPTY_ERROR };
  }

  if (input.size > MAX_PHOTO_BYTES) {
    return { ok: false, message: PHOTO_SIZE_ERROR };
  }

  if (!input.declaredType || !isPhotoMimeType(input.declaredType)) {
    return { ok: false, message: PHOTO_TYPE_ERROR };
  }

  const detected = detectPhotoMimeType(input.bytes);
  if (!detected) {
    return { ok: false, message: PHOTO_SIGNATURE_ERROR };
  }

  return {
    ok: true,
    mimeType: detected,
    extension: PHOTO_EXTENSIONS[detected],
  };
}
