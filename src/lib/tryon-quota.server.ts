import { getDoc, setDocIfUnchanged } from "./firestore.server";
import { dailyTryOnLimit, remainingTries, usageKey } from "./tryon";

type Usage = { count?: number; uid?: string };

export async function readTryOnQuota(uid: string) {
  const [settings, usage] = await Promise.all([
    getDoc<{ tryon_daily_limit?: number }>("settings", "store"),
    getDoc<Usage>("tryon_usage", usageKey(uid)),
  ]);
  const limit = dailyTryOnLimit(settings?.tryon_daily_limit);
  return { limit, remaining: remainingTries(usage?.count ?? 0, limit) };
}

function isConflict(error: unknown) {
  const status = (error as { status?: number })?.status;
  return status === 409 || status === 412 || status === 400 && String(error).includes("FAILED_PRECONDITION");
}

/** Reserve before inference so parallel requests cannot exceed the daily cap. */
export async function reserveTryOn(uid: string) {
  const key = usageKey(uid);
  for (let attempt = 0; attempt < 8; attempt++) {
    const [settings, usage] = await Promise.all([
      getDoc<{ tryon_daily_limit?: number }>("settings", "store"),
      getDoc<Usage>("tryon_usage", key),
    ]);
    const limit = dailyTryOnLimit(settings?.tryon_daily_limit);
    const used = usage?.count ?? 0;
    if (!remainingTries(used, limit)) return { reserved: false as const, key, limit, remaining: 0 };
    try {
      await setDocIfUnchanged("tryon_usage", key, { uid, count: used + 1 }, usage?._updateTime);
      return { reserved: true as const, key, limit, remaining: remainingTries(used + 1, limit) };
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw new Error("Your allowance is being updated. Please try again.");
}

/** Return an unsuccessful generation's reservation without overwriting other requests. */
export async function releaseTryOn(uid: string, key: string) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const usage = await getDoc<Usage>("tryon_usage", key);
    if (!usage) return;
    try {
      await setDocIfUnchanged("tryon_usage", key, { uid, count: Math.max(0, (usage.count ?? 0) - 1) }, usage._updateTime);
      return;
    } catch (error) {
      if (!isConflict(error)) throw error;
    }
  }
  throw new Error("Unable to restore today's allowance. Please try again.");
}