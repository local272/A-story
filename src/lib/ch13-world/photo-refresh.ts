import type { Chapter13MemoryPhoto } from "@/lib/ch13-world/types";

export const CH13_PROACTIVE_REFRESH_MS = 45 * 60 * 1000;
export const CH13_RESUME_REFRESH_BUFFER_MS = 15 * 60 * 1000;

/**
 * Returns true when signed photo URLs are expired or within the proactive
 * refresh buffer window on app resume/focus.
 */
export function shouldRefreshSignedPhotosOnResume(
  expiresAtMs: number | null,
  nowMs = Date.now(),
  bufferMs = CH13_RESUME_REFRESH_BUFFER_MS,
): boolean {
  if (expiresAtMs === null || !Number.isFinite(expiresAtMs)) {
    return false;
  }
  return nowMs >= expiresAtMs - bufferMs;
}

export interface Ch13RefreshResponse {
  photos: Chapter13MemoryPhoto[];
  expiresAt?: string | null;
}

/**
 * Coordinates deduplicated signed-URL refreshes for Chapter 13.
 * - Deduplicates concurrent refresh calls.
 * - Limits recovery retries to at most once per failed memory order.
 * - Ignores late responses after component unmount/dispose.
 */
export class Ch13PhotoRefreshCoordinator {
  private readonly fetchFn: () => Promise<Ch13RefreshResponse | null>;
  private readonly onRefreshed?: (res: Ch13RefreshResponse) => void;
  private inFlight: Promise<Ch13RefreshResponse | null> | null = null;
  private readonly retriedOrders = new Set<number>();
  private disposed = false;

  public constructor(
    fetchFn: () => Promise<Ch13RefreshResponse | null>,
    onRefreshed?: (res: Ch13RefreshResponse) => void,
  ) {
    this.fetchFn = fetchFn;
    this.onRefreshed = onRefreshed;
  }

  public async refreshAll(): Promise<Ch13RefreshResponse | null> {
    if (this.disposed) return null;
    if (this.inFlight) return this.inFlight;

    this.inFlight = (async () => {
      try {
        const res = await this.fetchFn();
        if (this.disposed || !res || !Array.isArray(res.photos)) {
          return null;
        }
        this.onRefreshed?.(res);
        return res;
      } catch {
        return null;
      } finally {
        this.inFlight = null;
      }
    })();

    return this.inFlight;
  }

  public async refreshForFailedOrder(order: number): Promise<string | null> {
    if (this.disposed || this.retriedOrders.has(order)) {
      return null;
    }
    this.retriedOrders.add(order);

    const res = await this.refreshAll();
    if (this.disposed || !res) return null;

    const match = res.photos.find((p) => p.order === order);
    if (!match || match.enabled === false || !match.signedUrl) {
      return null;
    }
    return match.signedUrl;
  }

  public dispose(): void {
    this.disposed = true;
    this.inFlight = null;
  }
}
