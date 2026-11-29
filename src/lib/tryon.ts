// Pure Try-On rules (tested).
export const TRYON_DAILY_LIMIT = 10;

/** Admin-configured allowance; zero pauses photo generations. */
export function dailyTryOnLimit(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return TRYON_DAILY_LIMIT;
  return Math.max(0, Math.min(50, Math.round(value)));
}

/** Calendar day in India (IST, UTC+5:30) so the limit resets at local midnight. */
export function istDay(now: Date = new Date()): string {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function usageKey(uid: string, now: Date = new Date()) {
  return `${uid}_${istDay(now)}`;
}

export function remainingTries(usedToday: number, limit = TRYON_DAILY_LIMIT) {
  return Math.max(0, limit - Math.max(0, usedToday));
}

export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export type TryOnRecord = {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  productIds?: string[];
  lookName?: string;
  created_at: string;
};

export const MAX_LOOK_PIECES = 4;

/** A look try-on is 1–4 distinct pieces and always costs one daily try-on. */
export function normalizeLookIds(ids: unknown): string[] {
  const list = Array.isArray(ids) ? [...new Set(ids.map(String).filter(Boolean))] : [];
  if (list.length < 1 || list.length > MAX_LOOK_PIECES) throw new Error("A look must have 1 to 4 pieces");
  return list;
}

export const TRYON_COST_PER_LOOK = 1;
