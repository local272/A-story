import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-cream-50 px-6 text-center text-ink-900">
      <p className="font-display text-2xl font-medium text-rose-500 sm:text-3xl">
        This page could not be found
      </p>
      <h1 className="mt-2 font-display text-4xl font-medium sm:text-5xl">
        A quiet corner of the garden
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-600 sm:text-base">
        The page you are looking for may have moved or may not exist yet. You
        can return to the entrance or the garden.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-full bg-gradient-to-r from-rose-500 via-rose-400 to-warm-300 px-5 py-2 text-sm font-medium text-cream-50 shadow-[0_10px_24px_-8px_rgba(196,84,120,0.45)] transition hover:brightness-105"
        >
          Return to Entrance
        </Link>
        <Link
          href="/garden"
          className="inline-flex min-h-[44px] items-center rounded-full border border-rose-400/30 bg-white/85 px-5 py-2 text-sm font-medium text-rose-600 transition hover:border-rose-400/60"
        >
          Open Garden
        </Link>
      </div>
    </main>
  );
}
