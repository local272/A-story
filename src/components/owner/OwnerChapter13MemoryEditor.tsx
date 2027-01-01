"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FolderOpen,
  GripVertical,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT,
  type BirthdayCakeJourneyPhoto,
} from "@/lib/adventures/birthday-cake-data";
import {
  MAX_PHOTO_BYTES,
  PHOTO_ACCEPT_ATTRIBUTE,
  PHOTO_SIZE_ERROR,
  validatePhotoBytes,
} from "@/lib/media/validate";
import {
  assignJourneyPhotoPath,
  moveJourneyPhotoByDelta,
  normalizeJourneyPhotos,
  reorderJourneyPhotosByIndex,
  summarizeJourneyPhotosReadiness,
  unassignJourneyPhoto,
} from "@/lib/owner/ch13-memory-editor-helpers";

interface LibraryAsset {
  path: string;
  name: string;
  folder: "memories" | "timeline";
  signedUrl: string | null;
}

interface OwnerChapter13MemoryEditorProps {
  journeyPhotos?: BirthdayCakeJourneyPhoto[];
  onChange: (next: BirthdayCakeJourneyPhoto[]) => void;
}

export function OwnerChapter13MemoryEditor({
  journeyPhotos,
  onChange,
}: OwnerChapter13MemoryEditorProps) {
  const slots = useMemo(
    () => normalizeJourneyPhotos(journeyPhotos),
    [journeyPhotos],
  );
  const readiness = useMemo(
    () => summarizeJourneyPhotosReadiness(slots),
    [slots],
  );

  const [slotError, setSlotError] = useState<string | null>(null);
  const [slotStatus, setSlotStatus] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [uploadingSlotId, setUploadingSlotId] = useState<string | null>(null);

  // Media Library Picker modal state
  const [pickerSlotId, setPickerSlotId] = useState<string | null>(null);
  const [libraryAssets, setLibraryAssets] = useState<LibraryAsset[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryFolder, setLibraryFolder] = useState<"all" | "memories" | "timeline">("all");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetSlotRef = useRef<string | null>(null);

  const assignedMap = useMemo(() => {
    const map = new Map<string, BirthdayCakeJourneyPhoto>();
    for (const s of slots) {
      if (s.imagePath.trim()) map.set(s.imagePath.trim(), s);
    }
    return map;
  }, [slots]);

  useEffect(() => {
    if (!pickerSlotId) return;
    let active = true;
    const params = new URLSearchParams({
      page: "1",
      pageSize: "36",
      filter: "all",
      folder: libraryFolder,
    });
    if (libraryQuery.trim()) params.set("q", libraryQuery.trim());
    fetch(`/api/owner/media/library?${params.toString()}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          assets?: LibraryAsset[];
          error?: string;
        } | null;
        if (!active) return;
        if (!res.ok || !data?.ok) {
          setLibraryAssets([]);
          setLibraryError(data?.error ?? "Unable to load private media library.");
          return;
        }
        setLibraryError(null);
        setLibraryAssets(data.assets ?? []);
      })
      .catch(() => {
        if (active) setLibraryError("Network error while loading media library.");
      })
      .finally(() => {
        if (active) setLibraryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pickerSlotId, libraryQuery, libraryFolder]);

  const handleSelectFromLibrary = (asset: LibraryAsset) => {
    if (!pickerSlotId) return;
    const res = assignJourneyPhotoPath(
      slots,
      pickerSlotId,
      asset.path,
      asset.signedUrl ?? "",
    );
    if (!res.ok) {
      setLibraryError(res.error);
      return;
    }
    onChange(res.slots);
    setSlotError(null);
    setSlotStatus(`Assigned "${asset.name}" to ${pickerSlotId}.`);
    setPickerSlotId(null);
  };

  const handleUploadClick = (slotId: string) => {
    uploadTargetSlotRef.current = slotId;
    fileInputRef.current?.click();
  };

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const targetSlotId = uploadTargetSlotRef.current;
    if (!file || !targetSlotId) return;

    setSlotError(null);
    setSlotStatus(null);

    if (file.size > MAX_PHOTO_BYTES) {
      setSlotError(PHOTO_SIZE_ERROR);
      return;
    }

    try {
      const headerBuf = await file.slice(0, 16).arrayBuffer();
      const check = validatePhotoBytes({
        bytes: new Uint8Array(headerBuf),
        size: file.size,
        declaredType: file.type,
      });
      if (!check.ok) {
        setSlotError(check.message);
        return;
      }
    } catch {
      setSlotError("Could not read selected image file.");
      return;
    }

    setUploadingSlotId(targetSlotId);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("folder", "memories");
      const res = await fetch("/api/owner/media", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        path?: string;
        signedUrl?: string | null;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.path) {
        setSlotError(data?.error ?? "Photo upload failed.");
        return;
      }

      const assigned = assignJourneyPhotoPath(
        slots,
        targetSlotId,
        data.path,
        data.signedUrl ?? "",
      );
      if (!assigned.ok) {
        setSlotError(assigned.error);
        return;
      }
      onChange(assigned.slots);
      setSlotStatus(`Uploaded and assigned photo to ${targetSlotId}.`);
    } catch {
      setSlotError("Network error while uploading photo.");
    } finally {
      setUploadingSlotId(null);
      uploadTargetSlotRef.current = null;
    }
  };

  const updateSlotMeta = (
    slotId: string,
    patch: Partial<Pick<BirthdayCakeJourneyPhoto, "caption" | "alt" | "enabled">>,
  ) => {
    onChange(
      slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
    );
  };

  return (
    <div
      data-ch13-memory-editor=""
      className="space-y-4 rounded-3xl border border-rose-300/35 bg-white/75 p-4 sm:p-5"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={PHOTO_ACCEPT_ATTRIBUTE}
        className="hidden"
        onChange={(e) => void handleFileChosen(e)}
      />

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rose-300/25 pb-3">
        <div>
          <h3 className="font-display text-lg font-medium text-ink-900">
            Chapter 13 Memory Collection (19 Slots)
          </h3>
          <p className="mt-0.5 text-xs text-ink-700">
            Used in order (#01–#19) in both the Stage D garden journey and Stage H
            suspended exhibition. Drafts may have empty slots; publishing requires
            all 19 enabled unique private photos and complete non-sample dedication copy.
          </p>
        </div>

        <span
          data-ch13-readiness-badge=""
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            readiness.isPublishReady
              ? "border border-emerald-400/35 bg-emerald-50 text-emerald-700"
              : "border border-rose-300/45 bg-blush-50 text-rose-700"
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          {readiness.assignedCount}/{BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT} Assigned
          {readiness.disabledOrders.length > 0
            ? ` · ${readiness.disabledOrders.length} Disabled`
            : ""}
        </span>
      </div>

      {slotError ? (
        <div
          role="alert"
          data-ch13-editor-error=""
          className="rounded-2xl border border-rose-400/35 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
        >
          {slotError}
        </div>
      ) : null}

      {slotStatus ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-emerald-400/30 bg-emerald-50/80 px-4 py-2 text-xs font-medium text-emerald-800"
        >
          {slotStatus}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {slots.map((slot, index) => {
          const isAssigned = Boolean(slot.imagePath.trim());
          const isUploading = uploadingSlotId === slot.id;
          return (
            <div
              key={slot.id}
              data-ch13-slot={slot.id}
              data-ch13-slot-order={String(slot.order)}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null && dragIndex !== index) {
                  onChange(reorderJourneyPhotosByIndex(slots, dragIndex, index));
                }
                setDragIndex(null);
              }}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-rose-300/35 bg-cream-50/90 p-3.5 shadow-sm"
            >
              {/* Slot Header & Reorder */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GripVertical
                    className="h-4 w-4 shrink-0 cursor-grab text-rose-400"
                    aria-hidden="true"
                  />
                  <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    #{String(slot.order).padStart(2, "0")}
                  </span>
                  <span className="font-mono text-[11px] text-ink-600">
                    {slot.id}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onChange(moveJourneyPhotoByDelta(slots, slot.id, -1))}
                    aria-label={`Move ${slot.id} up`}
                    data-ch13-move-up={slot.id}
                    className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-full border border-rose-300/40 bg-white text-ink-700 hover:bg-blush-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === slots.length - 1}
                    onClick={() => onChange(moveJourneyPhotoByDelta(slots, slot.id, 1))}
                    aria-label={`Move ${slot.id} down`}
                    data-ch13-move-down={slot.id}
                    className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-full border border-rose-300/40 bg-white text-ink-700 hover:bg-blush-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <select
                    aria-label={`Position for ${slot.id}`}
                    value={slot.order}
                    onChange={(e) =>
                      onChange(
                        reorderJourneyPhotosByIndex(
                          slots,
                          index,
                          Number(e.target.value) - 1,
                        ),
                      )
                    }
                    className="min-h-[36px] rounded-full border border-rose-300/40 bg-white px-2 text-[11px] font-medium text-ink-800"
                  >
                    {Array.from({ length: BIRTHDAY_CAKE_JOURNEY_PHOTO_COUNT }, (_, n) => n + 1).map(
                      (pos) => (
                        <option key={pos} value={pos}>
                          Pos {pos}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              </div>

              {/* Thumbnail or Empty State */}
              <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-rose-300/30 bg-blush-50">
                {slot.signedUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={slot.signedUrl}
                    alt={slot.alt || `Memory ${slot.order}`}
                    className="h-full w-full object-cover"
                  />
                ) : isAssigned ? (
                  <div className="px-3 text-center text-xs text-ink-700">
                    <ImageIcon className="mx-auto mb-1 h-5 w-5 text-rose-400" />
                    <span className="block truncate font-mono text-[10px]">
                      {slot.imagePath}
                    </span>
                  </div>
                ) : (
                  <div className="px-3 text-center text-xs text-rose-500/80">
                    <ImageIcon className="mx-auto mb-1 h-5 w-5 opacity-70" />
                    <span>Unassigned slot</span>
                  </div>
                )}
              </div>

              {/* Media Selection Actions */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setLibraryError(null);
                    setLibraryLoading(true);
                    setPickerSlotId(slot.id);
                  }}
                  data-ch13-choose-library={slot.id}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-rose-300/45 bg-white px-2.5 text-xs font-semibold text-rose-600 hover:bg-blush-50"
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isAssigned ? "Replace" : "Library"}</span>
                </button>

                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => handleUploadClick(slot.id)}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-rose-300/45 bg-white px-2.5 text-xs font-semibold text-ink-800 hover:bg-blush-50 disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isUploading ? "Uploading…" : "Upload"}</span>
                </button>

                {isAssigned ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange(unassignJourneyPhoto(slots, slot.id));
                      setSlotError(null);
                      setSlotStatus(`Unassigned photo from ${slot.id} (storage file kept).`);
                    }}
                    aria-label={`Unassign photo from ${slot.id}`}
                    data-ch13-unassign={slot.id}
                    className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-rose-300/45 bg-white px-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              {/* Optional Caption, Alt, and Enabled */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={slot.caption}
                  maxLength={300}
                  placeholder="Optional caption"
                  aria-label={`Optional caption for ${slot.id}`}
                  onChange={(e) =>
                    updateSlotMeta(slot.id, { caption: e.target.value })
                  }
                  className="w-full rounded-xl border border-rose-300/30 bg-white px-2.5 py-1.5 text-xs text-ink-900 focus:border-rose-400/60 focus:outline-none"
                />
                <input
                  type="text"
                  value={slot.alt}
                  maxLength={200}
                  placeholder="Optional alt description"
                  aria-label={`Optional alt text for ${slot.id}`}
                  onChange={(e) =>
                    updateSlotMeta(slot.id, { alt: e.target.value })
                  }
                  className="w-full rounded-xl border border-rose-300/30 bg-white px-2.5 py-1.5 text-xs text-ink-900 focus:border-rose-400/60 focus:outline-none"
                />
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-700">
                  <input
                    type="checkbox"
                    checked={slot.enabled}
                    onChange={(e) =>
                      updateSlotMeta(slot.id, { enabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-rose-500"
                  />
                  Enabled in 3D experience
                </label>
              </div>
            </div>
          );
        })}
      </div>

      {/* Private Media Library Picker Modal */}
      {pickerSlotId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Select photo for ${pickerSlotId}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#331a23]/45 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-rose-300/45 bg-cream-50 p-5 shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-rose-300/25 pb-3">
              <div>
                <h4 className="font-display text-lg font-medium text-ink-900">
                  Choose Private Photo for {pickerSlotId}
                </h4>
                <p className="text-xs text-ink-600">
                  Duplicate assignments across the 19 slots are blocked.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerSlotId(null)}
                aria-label="Close media picker"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-full border border-rose-300/40 bg-white text-ink-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rose-400" />
                <input
                  type="search"
                  value={libraryQuery}
                  onChange={(e) => setLibraryQuery(e.target.value)}
                  placeholder="Search private media…"
                  className="w-full rounded-xl border border-rose-300/35 bg-white py-2 pl-8 pr-3 text-xs text-ink-900 focus:border-rose-400/60 focus:outline-none"
                />
              </div>
              <select
                value={libraryFolder}
                onChange={(e) =>
                  setLibraryFolder(
                    e.target.value as "all" | "memories" | "timeline",
                  )
                }
                aria-label="Filter media folder"
                className="min-h-[36px] rounded-xl border border-rose-300/35 bg-white px-3 text-xs font-medium text-ink-800"
              >
                <option value="all">All Folders</option>
                <option value="memories">memories/</option>
                <option value="timeline">timeline/</option>
              </select>
            </div>

            {libraryError ? (
              <p role="alert" className="mt-3 text-xs font-medium text-rose-600">
                {libraryError}
              </p>
            ) : null}

            <div className="mt-3 flex-1 overflow-y-auto">
              {libraryLoading ? (
                <p className="py-8 text-center text-xs text-ink-600">
                  Loading private media library…
                </p>
              ) : libraryAssets.length === 0 ? (
                <p className="py-8 text-center text-xs text-ink-600">
                  No matching private photos found.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {libraryAssets.map((asset) => {
                    const existing = assignedMap.get(asset.path);
                    const isDuplicate =
                      Boolean(existing) && existing?.id !== pickerSlotId;
                    return (
                      <button
                        key={asset.path}
                        type="button"
                        disabled={isDuplicate}
                        onClick={() => handleSelectFromLibrary(asset)}
                        className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-rose-300/35 bg-white text-left transition hover:border-rose-400 disabled:cursor-not-allowed disabled:opacity-55"
                      >
                        <div className="aspect-[4/3] w-full bg-blush-50">
                          {asset.signedUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={asset.signedUrl}
                              alt={asset.name}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="p-2">
                          <p className="truncate text-[11px] font-medium text-ink-900">
                            {asset.name}
                          </p>
                          {isDuplicate && existing ? (
                            <p className="text-[10px] font-semibold text-rose-600">
                              Already in #{String(existing.order).padStart(2, "0")}
                            </p>
                          ) : (
                            <p className="text-[10px] text-ink-500">
                              {asset.folder}/
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
