"use client";

import { useMemo } from "react";
import { GitCompare, X } from "lucide-react";

interface DiffEntry {
  key: string;
  publishedValue: string;
  draftValue: string;
  changed: boolean;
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
    const publishedValue = pubMap.get(key) ?? "";
    const draftValue = draftMap.get(key) ?? "";
    return {
      key,
      publishedValue,
      draftValue,
      changed: publishedValue !== draftValue,
    };
  });
}

export function OwnerRevisionDiffModal({
  open,
  title,
  published,
  draft,
  onClose,
}: {
  open: boolean;
  title: string;
  published: unknown | null;
  draft: unknown;
  onClose: () => void;
}) {
  const entries = useMemo(
    () => (open ? computeRevisionDiff(published, draft) : []),
    [draft, open, published],
  );
  const changedCount = entries.filter((e) => e.changed).length;

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Revision comparison for ${title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/40 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-rose-400/30 bg-cream-50 shadow-2xl">
        <div className="flex items-center justify-between border-b border-rose-400/20 bg-white/85 px-6 py-4">
          <div className="flex items-center gap-2 text-rose-600">
            <GitCompare className="h-4 w-4" />
            <h3 className="font-display text-xl font-medium text-ink-900">
              {title} · Revision Comparison ({changedCount} changed)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-rose-400/25 bg-white text-ink-700 hover:text-rose-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-6 text-xs">
          {!published ? (
            <p className="rounded-2xl border border-rose-400/20 bg-warm-100/70 px-4 py-2.5 text-ink-700">
              No published version exists yet — all fields below will be
              published for the first time.
            </p>
          ) : null}

          {entries
            .filter((e) => e.changed)
            .map((entry) => (
              <div
                key={entry.key}
                className="grid gap-3 rounded-2xl border border-rose-400/20 bg-white p-3.5 sm:grid-cols-2"
              >
                <div className="sm:col-span-2">
                  <code className="text-[11px] font-semibold text-rose-600">
                    {entry.key}
                  </code>
                </div>
                <div className="rounded-xl bg-cream-100/80 p-2.5">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-500">
                    Currently Published
                  </p>
                  <p className="whitespace-pre-wrap break-words text-ink-700">
                    {entry.publishedValue || "(empty)"}
                  </p>
                </div>
                <div className="rounded-xl bg-blush-100/70 p-2.5">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-rose-600">
                    Draft Value
                  </p>
                  <p className="whitespace-pre-wrap break-words text-ink-900">
                    {entry.draftValue || "(empty)"}
                  </p>
                </div>
              </div>
            ))}

          {changedCount === 0 ? (
            <p className="py-6 text-center text-sm text-ink-600">
              Draft matches the currently published revision.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
