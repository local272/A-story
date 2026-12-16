"use client";

import { EnchantedSky } from "./enchanted-sky";

export function CloudTransition({
  active,
  onCovered,
  onFinished,
}: {
  active: boolean;
  onCovered: () => void;
  onFinished: () => void;
}) {
  if (!active) return null;

  return <EnchantedSky onCovered={onCovered} onFinished={onFinished} />;
}
