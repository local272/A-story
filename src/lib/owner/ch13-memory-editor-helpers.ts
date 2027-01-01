import {
  BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT,
  createDefaultBirthdayCakeJourneyPhotos,
  type BirthdayCakeJourneyPhoto,
} from "../adventures/birthday-cake-data.ts";

export function normalizeJourneyPhotos(
  slots?: BirthdayCakeJourneyPhoto[] | null,
): BirthdayCakeJourneyPhoto[] {
  const base =
    slots && slots.length === BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT
      ? slots
      : createDefaultBirthdayCakeJourneyPhotos();
  return [...base]
    .sort((a, b) => a.order - b.order)
    .map((slot, idx) => ({
      ...slot,
      order: idx + 1,
    }));
}

export function reorderJourneyPhotosByIndex(
  slots: BirthdayCakeJourneyPhoto[],
  fromIndex: number,
  toIndex: number,
): BirthdayCakeJourneyPhoto[] {
  const ordered = normalizeJourneyPhotos(slots);
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ordered.length ||
    toIndex >= ordered.length ||
    fromIndex === toIndex
  ) {
    return ordered;
  }
  const next = [...ordered];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next.map((slot, idx) => ({
    ...slot,
    order: idx + 1,
  }));
}

export function moveJourneyPhotoByDelta(
  slots: BirthdayCakeJourneyPhoto[],
  slotId: string,
  delta: -1 | 1,
): BirthdayCakeJourneyPhoto[] {
  const ordered = normalizeJourneyPhotos(slots);
  const idx = ordered.findIndex((s) => s.id === slotId);
  if (idx === -1) return ordered;
  return reorderJourneyPhotosByIndex(ordered, idx, idx + delta);
}

export function assignJourneyPhotoPath(
  slots: BirthdayCakeJourneyPhoto[],
  slotId: string,
  imagePath: string,
  signedUrl = "",
):
  | { ok: true; slots: BirthdayCakeJourneyPhoto[] }
  | { ok: false; error: string } {
  const ordered = normalizeJourneyPhotos(slots);
  const trimmed = imagePath.trim();
  if (trimmed) {
    const duplicate = ordered.find(
      (s) => s.id !== slotId && s.imagePath.trim() === trimmed,
    );
    if (duplicate) {
      return {
        ok: false,
        error: `This photo is already assigned to Memory #${String(duplicate.order).padStart(2, "0")} (${duplicate.id}). Choose a different photo.`,
      };
    }
  }

  return {
    ok: true,
    slots: ordered.map((s) =>
      s.id === slotId ? { ...s, imagePath: trimmed, signedUrl } : s,
    ),
  };
}

export function unassignJourneyPhoto(
  slots: BirthdayCakeJourneyPhoto[],
  slotId: string,
): BirthdayCakeJourneyPhoto[] {
  return normalizeJourneyPhotos(slots).map((s) =>
    s.id === slotId ? { ...s, imagePath: "", signedUrl: "" } : s,
  );
}

export function summarizeJourneyPhotosReadiness(
  slots: BirthdayCakeJourneyPhoto[],
): {
  assignedCount: number;
  missingOrders: number[];
  disabledOrders: number[];
  duplicatePaths: string[];
  isPublishReady: boolean;
} {
  const ordered = normalizeJourneyPhotos(slots);
  const seen = new Map<string, number>();
  const duplicatePaths: string[] = [];
  const missingOrders: number[] = [];
  const disabledOrders: number[] = [];

  for (const s of ordered) {
    if (!s.enabled) disabledOrders.push(s.order);
    const p = s.imagePath.trim();
    if (!p) {
      missingOrders.push(s.order);
    } else {
      const count = (seen.get(p) ?? 0) + 1;
      seen.set(p, count);
      if (count === 2) duplicatePaths.push(p);
    }
  }

  const assignedCount = ordered.length - missingOrders.length;
  return {
    assignedCount,
    missingOrders,
    disabledOrders,
    duplicatePaths,
    isPublishReady:
      ordered.length === BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT &&
      missingOrders.length === 0 &&
      disabledOrders.length === 0 &&
      duplicatePaths.length === 0,
  };
}
