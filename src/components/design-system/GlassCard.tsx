import type { ReactNode } from "react";

interface GlassCardProps {
  children: ReactNode;
  variant?: "cream" | "rose";
  className?: string;
}

export function GlassCard({
  children,
  variant = "cream",
  className = "",
}: GlassCardProps) {
  const surfaceClass =
    variant === "rose" ? "glass-panel-rose" : "glass-panel";

  return (
    <div
      className={`${surfaceClass} rounded-3xl transition-all duration-300 ${className}`}
    >
      {children}
    </div>
  );
}
