interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "center" | "left";
}

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
}: SectionHeadingProps) {
  const alignment = align === "center" ? "text-center mx-auto" : "text-left";

  return (
    <div className={`max-w-2xl space-y-2.5 ${alignment}`}>
      {eyebrow ? (
        <p className="font-script text-2xl sm:text-3xl text-rose-500/90 tracking-wide">
          {eyebrow}
        </p>
      ) : null}
      <h2 className="font-display text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-ink-900">
        {title}
      </h2>
      {subtitle ? (
        <p className="text-sm sm:text-base leading-relaxed text-ink-700/85">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}
