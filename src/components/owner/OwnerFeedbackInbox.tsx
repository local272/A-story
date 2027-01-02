"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Inbox, MailOpen, RefreshCw, Star } from "lucide-react";
import type { GuestFeedbackRecord } from "@/lib/story/feedback";

type FilterMode = "all" | "unread" | "read";

export function OwnerFeedbackInbox() {
  const [items, setItems] = useState<GuestFeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterMode>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchFeedback = useCallback(async () => {
    const res = await fetch("/api/owner/feedback", { cache: "no-store" });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      items?: GuestFeedbackRecord[];
      error?: string;
    } | null;

    if (!res.ok || !data?.ok || !Array.isArray(data.items)) {
      return { ok: false as const, error: data?.error ?? "Unable to load feedback notes." };
    }
    return { ok: true as const, items: data.items };
  }, []);

  const applyFeedbackResult = useCallback(
    (result: { ok: true; items: GuestFeedbackRecord[] } | { ok: false; error: string }) => {
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setItems(result.items);
      if (result.items.length > 0) {
        setSelectedId((prev) =>
          prev && result.items.some((item) => item.id === prev)
            ? prev
            : result.items[0].id,
        );
      }
    },
    [],
  );

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFeedback();
      applyFeedbackResult(result);
    } catch {
      setError("Network error while loading feedback notes.");
    } finally {
      setLoading(false);
    }
  }, [applyFeedbackResult, fetchFeedback]);

  useEffect(() => {
    let active = true;
    fetchFeedback()
      .then((result) => {
        if (!active) return;
        applyFeedbackResult(result);
      })
      .catch(() => {
        if (!active) return;
        setError("Network error while loading feedback notes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyFeedbackResult, fetchFeedback]);

  const toggleReadState = async (item: GuestFeedbackRecord) => {
    if (updatingId) return;
    setUpdatingId(item.id);
    setError(null);
    try {
      const res = await fetch("/api/owner/feedback", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, isRead: !item.isRead }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        item?: GuestFeedbackRecord;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !data.item) {
        setError(data?.error ?? "Could not update read state.");
        return;
      }

      setItems((prev) => prev.map((row) => (row.id === item.id ? data.item! : row)));
    } catch {
      setError("Network error while updating feedback status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const unreadCount = useMemo(() => items.filter((i) => !i.isRead).length, [items]);
  const filtered = useMemo(() => {
    if (filter === "unread") return items.filter((i) => !i.isRead);
    if (filter === "read") return items.filter((i) => i.isRead);
    return items;
  }, [filter, items]);

  const selected = useMemo(
    () => filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  return (
    <section className="rounded-[2rem] border border-rose-300/35 bg-cream-50/95 p-6 shadow-[0_20px_50px_-24px_rgba(159,59,92,0.22)] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rose-300/25 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-rose-500">
            Private Owner Inbox
          </p>
          <h2 className="mt-1 font-display text-2xl font-medium text-ink-900">
            Chapter 16 — A Little Note for Us
          </h2>
          <p className="mt-1 text-xs text-ink-600">
            {items.length} total submission{items.length === 1 ? "" : "s"} · {unreadCount} unread
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(["all", "unread", "read"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilter(mode)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition ${
                filter === mode
                  ? "bg-rose-500 text-cream-50 shadow-xs"
                  : "border border-rose-300/35 bg-white text-ink-700 hover:border-rose-400/60"
              }`}
            >
              {mode}
              {mode === "unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadFeedback()}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/35 bg-white px-3.5 py-1.5 text-xs font-medium text-rose-600 transition hover:border-rose-400/60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-rose-400/40 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="py-12 text-center text-sm text-ink-500">Loading feedback notes…</div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center">
          <Inbox className="mx-auto h-8 w-8 text-rose-300" />
          <p className="mt-3 text-sm font-medium text-ink-700">
            No feedback notes in this view yet.
          </p>
          <p className="mt-1 text-xs text-ink-500">
            Notes submitted in Chapter 16 appear privately here for you alone.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2.5">
            {filtered.map((item) => {
              const isSelected = selected?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-rose-400/60 bg-white shadow-sm"
                      : "border-rose-300/25 bg-white/70 hover:border-rose-400/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                        item.isRead
                          ? "bg-blush-100/70 text-ink-500"
                          : "bg-rose-500 text-cream-50"
                      }`}
                    >
                      {item.isRead ? "Read" : "Unread"}
                    </span>
                    <span className="text-[11px] text-ink-500">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs font-medium text-ink-900">
                    {item.personalMessage}
                  </p>
                  {item.rating ? (
                    <div className="mt-2 flex items-center gap-0.5 text-rose-500">
                      {Array.from({ length: item.rating }).map((_, idx) => (
                        <Star key={idx} className="h-3 w-3 fill-rose-400" />
                      ))}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>

          {selected ? (
            <article className="rounded-3xl border border-rose-300/30 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rose-200/40 pb-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-500">
                    Received {new Date(selected.createdAt).toLocaleString()}
                  </p>
                  {selected.favoriteChapter ? (
                    <p className="mt-1 text-xs text-ink-600">
                      Favourite chapter:{" "}
                      <span className="font-semibold text-ink-900">
                        {selected.favoriteChapter}
                      </span>
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  disabled={updatingId === selected.id}
                  onClick={() => void toggleReadState(selected)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/35 bg-cream-50 px-4 py-1.5 text-xs font-medium text-rose-600 transition hover:border-rose-400/70 disabled:opacity-60"
                >
                  {selected.isRead ? (
                    <>
                      <MailOpen className="h-3.5 w-3.5" />
                      Mark Unread
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Mark Read
                    </>
                  )}
                </button>
              </div>

              {selected.rating ? (
                <div className="mt-4 flex items-center gap-1 text-rose-500">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className={`h-4 w-4 ${
                        idx < (selected.rating ?? 0)
                          ? "fill-rose-400 text-rose-500"
                          : "text-rose-200"
                      }`}
                    />
                  ))}
                  <span className="ml-2 text-xs font-medium text-ink-600">
                    {selected.rating} / 5 stars
                  </span>
                </div>
              ) : null}

              <div className="mt-5 space-y-4 text-sm text-ink-800">
                {selected.lovedMost ? (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-500">
                      What she loved most
                    </p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                      {selected.lovedMost}
                    </p>
                  </div>
                ) : null}

                {selected.suggestions ? (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-500">
                      Suggestions &amp; improvements
                    </p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                      {selected.suggestions}
                    </p>
                  </div>
                ) : null}

                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-500">
                    Personal message
                  </p>
                  <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                    {selected.personalMessage}
                  </p>
                </div>
              </div>
            </article>
          ) : null}
        </div>
      )}
    </section>
  );
}
