"use client";

import { useEffect, useRef, useState } from "react";
import { FolderOpen, Upload, X } from "lucide-react";
import {
  MAX_PHOTO_BYTES,
  PHOTO_ACCEPT_ATTRIBUTE,
  PHOTO_SIZE_ERROR,
  validatePhotoBytes,
} from "@/lib/media/validate";

interface LibraryAsset {
  path: string;
  name: string;
  folder: "memories" | "timeline";
  signedUrl: string | null;
}

interface OwnerMediaPickerFieldProps {
  label: string;
  value: string;
  hint?: string;
  placeholder?: string;
  onChange: (nextPath: string) => void;
}

/**
 * Reusable private media input with direct upload (POST /api/owner/media)
 * and Media Library picker (GET /api/owner/media/library).
 */
export function OwnerMediaPickerField({
  label,
  value,
  hint,
  placeholder,
  onChange,
}: OwnerMediaPickerFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    let active = true;
    const params = new URLSearchParams({
      page: "1",
      pageSize: "24",
      filter: "all",
      folder: "all",
    });
    fetch(`/api/owner/media/library?${params.toString()}`)
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          assets?: LibraryAsset[];
          error?: string;
        } | null;
        if (!active) return;
        if (!res.ok || !data?.ok) {
          setAssets([]);
          setLibraryError(data?.error ?? "Unable to load media library.");
          return;
        }
        setLibraryError(null);
        setAssets(data.assets ?? []);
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
  }, [pickerOpen]);

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadError(null);
    if (file.size > MAX_PHOTO_BYTES) {
      setUploadError(PHOTO_SIZE_ERROR);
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
        setUploadError(check.message);
        return;
      }
    } catch {
      setUploadError("Could not read selected image file.");
      return;
    }

    setUploading(true);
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
        error?: string;
      } | null;
      if (!res.ok || !data?.ok || !data.path) {
        setUploadError(data?.error ?? "Photo upload failed.");
        return;
      }
      onChange(data.path);
    } catch {
      setUploadError("Network error while uploading photo.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block space-y-1">
        <span className="text-xs font-semibold text-ink-900">{label}</span>
        <input
          className="w-full rounded-2xl border border-rose-400/25 bg-cream-50/90 px-3.5 py-2.5 text-sm text-ink-900 focus:border-rose-400/60 focus:outline-none"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        {hint ? <span className="block text-[11px] text-ink-500">{hint}</span> : null}
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept={PHOTO_ACCEPT_ATTRIBUTE}
          className="hidden"
          onChange={handleFileChosen}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Uploading…" : "Upload Photo"}
        </button>
        <button
          type="button"
          onClick={() => {
            setLibraryLoading(true);
            setPickerOpen((prev) => !prev);
          }}
          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-rose-400/30 bg-white px-3 py-1.5 text-xs font-semibold text-ink-800 transition hover:bg-rose-50"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          {pickerOpen ? "Close Library" : "Choose from Library"}
        </button>
      </div>

      {uploadError ? (
        <p role="alert" className="text-xs text-rose-600">
          {uploadError}
        </p>
      ) : null}

      {pickerOpen ? (
        <div className="rounded-2xl border border-rose-300/40 bg-white/95 p-3 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-900">
              Private Media Library
            </span>
            <button
              type="button"
              aria-label="Close media library"
              onClick={() => setPickerOpen(false)}
              className="cursor-pointer rounded-full p-1 text-ink-500 hover:bg-rose-50"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {libraryLoading ? (
            <p className="text-xs text-ink-500">Loading library…</p>
          ) : libraryError ? (
            <p className="text-xs text-rose-600">{libraryError}</p>
          ) : assets.length === 0 ? (
            <p className="text-xs text-ink-500">No uploaded photos yet.</p>
          ) : (
            <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
              {assets.map((asset) => (
                <button
                  key={asset.path}
                  type="button"
                  onClick={() => {
                    onChange(asset.path);
                    setPickerOpen(false);
                  }}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-rose-300/35 bg-cream-50 text-left transition hover:border-rose-400"
                >
                  {asset.signedUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={asset.signedUrl}
                      alt={asset.name}
                      className="h-16 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-full items-center justify-center bg-blush-50 text-[10px] text-ink-500">
                      No preview
                    </div>
                  )}
                  <span className="truncate px-1.5 py-1 text-[10px] text-ink-700">
                    {asset.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
