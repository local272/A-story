import type { ReactNode } from "react";

export type SurfaceVariant =
  | "cream"
  | "rose"
  | "silk"
  | "vellum"
  | "editorial"
  | "nocturne"
  | "botanical";

interface GlassCardProps {
  children: ReactNode;
  variant?: SurfaceVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<SurfaceVariant, string> = {
  cream: "glass-panel rounded-3xl",
  rose: "glass-panel-rose rounded-3xl",
  silk: "silk-panel rounded-[2rem]",
  vellum: "vellum-sheet rounded-2xl",
  editorial: "editorial-frame rounded-2xl",
  nocturne: "nocturne-rose-panel rounded-[2rem]",
  botanical: "botanical-surface rounded-[1.75rem]",
};

export function GlassCard({
  children,
  variant = "cream",
  className = "",
}: GlassCardProps) {
  const surfaceClass = VARIANT_CLASSES[variant] ?? "glass-panel rounded-3xl";

  return (
    <div
      className={`${surfaceClass} transition-[box-shadow,transform,border-color] duration-300 ${className}`}
    >
      {children}
    </div>
  );
}
