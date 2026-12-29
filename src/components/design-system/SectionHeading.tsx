interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "center" | "left";
  tone?: "light" | "dark";
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  tone = "light",
}: SectionHeadingProps) {
  const alignment = align === "center" ? "text-center mx-auto" : "text-left";
  const eyebrowTone =
    tone === "dark" ? "text-blush-200/90" : "text-rose-500/90";
  const titleTone = tone === "dark" ? "text-cream-50" : "text-ink-900";
  const subtitleTone =
    tone === "dark" ? "text-blush-100/80" : "text-ink-700/85";

  return (
    <div className={`max-w-2xl space-y-2.5 ${alignment}`}>
      {eyebrow ? (
        <p
          className={`font-sans text-xs sm:text-sm font-semibold uppercase tracking-[0.26em] ${eyebrowTone}`}
        >
          {eyebrow}
        </p>
      ) : null}
      <h2
        className={`font-display text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight leading-[1.08] ${titleTone}`}
      >
        {title}
      </h2>
      {subtitle ? (
        <p className={`text-sm sm:text-base leading-relaxed ${subtitleTone}`}>
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}
