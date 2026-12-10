interface GoldDividerProps {
  className?: string;
}

export function GoldDivider({ className = "" }: GoldDividerProps) {
  return (
    <div
      aria-hidden="true"
      className={`flex items-center justify-center gap-4 ${className}`}
    >
      <span className="rose-hairline w-14 sm:w-24" />
      <span className="h-2 w-2 rotate-45 rounded-[2px] border border-rose-400/60 bg-blush-200/80 shadow-[0_0_12px_rgba(224,122,154,0.35)]" />
      <span className="rose-hairline w-14 sm:w-24" />
    </div>
  );
}
