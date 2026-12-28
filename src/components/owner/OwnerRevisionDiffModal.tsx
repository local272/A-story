"use client";

import { useMemo, useState } from "react";
import { GitCompare, X } from "lucide-react";

export type DiffChangeType = "added" | "removed" | "modified" | "unchanged";

export interface DiffEntry {
  key: string;
  publishedValue: string;
  draftValue: string;
  changed: boolean;
  changeType: DiffChangeType;
}

function flattenForDiff(
  value: unknown,
  prefix = "",
  out: Map<string, string> = new Map(),
): Map<string, string> {
  if (value === null || value === undefined) {
    out.set(prefix || "value", "");
    return out;
  }
  if (typeof value !== "object") {
    out.set(prefix || "value", String(value));
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => {
      flattenForDiff(item, `${prefix}[${idx + 1}]`, out);
    });
    return out;
  }
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    flattenForDiff(v, nextKey, out);
  }
  return out;
}

export function computeRevisionDiff(
  published: unknown,
  draft: unknown,
): DiffEntry[] {
  const pubMap = published ? flattenForDiff(published) : new Map<string, string>();
  const draftMap = flattenForDiff(draft);
  const keys = Array.from(new Set([...pubMap.keys(), ...draftMap.keys()]));

  return keys.map((key) => {
    const hasPub = pubMap.has(key);
    const hasDraft = draftMap.has(key);
    const publishedValue = pubMap.get(key) ?? "";
    const draftValue = draftMap.get(key) ?? "";

    let changeType: DiffChangeType = "unchanged";
    if (!hasPub && hasDraft) changeType = "added";
    else if (hasPub && !hasDraft) changeType = "removed";
    else if (publishedValue !== draftValue) changeType = "modified";

    return {
      key,
      publishedValue,
      draftValue,
      changed: changeType !== "unchanged",
      changeType,
    };
  });
}

export function OwnerRevisionDiffModal({
  open,
  title,
  published,
  draft,
  leftLabel = "Currently Published",
  rightLabel = "Draft Value",
  metadataNote,
  onClose,
}: {
  open: boolean;
  title: string;
  published: unknown | null;
  draft: unknown;
  leftLabel?: string;
  rightLabel?: string;
  metadataNote?: string;
  onClose: () => void;
}) {
  const [onlyChanged, setOnlyChanged] = useState(false);

  const entries = useMemo(
    () => (open ? computeRevisionDiff(published, draft) : []),
    [draft, open, published],
  );
  const addedCount = entries.filter((e) => e.changeType === "added").length;
  const removedCount = entries.filter((e) => e.changeType === "removed").length;
  const modifiedCount = entries.filter((e) => e.changeType === "modified").length;
  const changedCount = addedCount + removedCount + modifiedCount;

  const visibleEntries = onlyChanged
    ? entries.filter((e) => e.changed)
    : entries;

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Revision comparison for ${title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/40 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-rose-400/30 bg-cream-50 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-400/20 bg-white/85 px-6 py-4">
          <div>
            <div className="flex items-center gap-2 text-rose-600">
              <GitCompare className="h-4 w-4" />
              <h3 className="font-display text-xl font-medium text-ink-900">
                {title} · Revision Comparison ({changedCount} changed)
              </h3>
            </div>
            <p className="mt-1 text-[11px] text-ink-500">
              {addedCount} added · {modifiedCount} modified · {removedCount} removed
              {metadataNote ? ` · ${metadataNote}` : ""}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-700">
              <input
                type="checkbox"
                checked={onlyChanged}
                onChange={(e) => setOnlyChanged(e.target.checked)}
                className="h-3.5 w-3.5 accent-rose-500"
              />
              Changed fields only
            </label>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 hover:text-rose-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!published ? (
            <p className="mb-4 rounded-2xl border border-rose-400/25 bg-warm-100/80 px-4 py-2.5 text-xs text-ink-800">
              No baseline version selected or published yet — showing all{" "}
              {rightLabel} fields.
            </p>
          ) : null}

          <div className="space-y-3">
            {visibleEntries.map((entry) => (
              <div
                key={entry.key}
                className={`rounded-2xl border p-3.5 text-xs ${
                  entry.changed
                    ? "border-rose-400/40 bg-blush-100/55"
                    : "border-rose-400/15 bg-white/80"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-semibold text-ink-900">{entry.key}</code>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      entry.changeType === "added"
                        ? "bg-blush-200 text-rose-600"
                        : entry.changeType === "removed"
                          ? "bg-warm-200 text-ink-900"
                          : entry.changeType === "modified"
                            ? "bg-rose-500 text-cream-50"
                            : "bg-cream-100 text-ink-500"
                    }`}
                  >
                    {entry.changeType}
                  </span>
                </div>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-white/90 p-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-500">
                      {leftLabel}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-ink-700">
                      {entry.publishedValue || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/90 p-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-500">
                      {rightLabel}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-ink-900">
                      {entry.draftValue || "—"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
