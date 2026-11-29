import { describe, expect, it } from "vitest";
import { dailyTryOnLimit, istDay, normalizeLookIds, TRYON_COST_PER_LOOK, remainingTries, TRYON_DAILY_LIMIT, usageKey } from "./tryon";

describe("try-on daily limit", () => {
  it("allows 10 try-ons a day and refuses the 11th", () => {
    expect(TRYON_DAILY_LIMIT).toBe(10);
    expect(remainingTries(9)).toBe(1);
    expect(remainingTries(10)).toBe(0);
    expect(remainingTries(11)).toBe(0);
  });

  it("enforces the admin-selected limit rather than the default", () => {
    expect(dailyTryOnLimit(12)).toBe(12);
    expect(remainingTries(10, dailyTryOnLimit(12))).toBe(2);
    expect(remainingTries(12, dailyTryOnLimit(12))).toBe(0);
    expect(remainingTries(8, dailyTryOnLimit(3))).toBe(0);
  });

  it("allows admins to pause generations with zero", () => {
    expect(remainingTries(0, dailyTryOnLimit(0))).toBe(0);
  });

  it("uses 10 when the stored setting is absent or invalid", () => {
    expect(dailyTryOnLimit(undefined)).toBe(10);
    expect(dailyTryOnLimit(NaN)).toBe(10);
    expect(dailyTryOnLimit(100)).toBe(50);
  });

  it("resets at midnight India time", () => {
    const beforeMidnight = new Date("2026-10-29T18:29:00Z"); // 23:59 IST
    const afterMidnight = new Date("2026-10-29T18:31:00Z"); // 00:01 IST next day
    expect(istDay(beforeMidnight)).toBe("2026-10-29");
    expect(istDay(afterMidnight)).toBe("2026-10-30");
    expect(usageKey("u1", beforeMidnight)).not.toBe(usageKey("u1", afterMidnight));
  });

  it("a full look counts as one try-on and holds 1 to 4 pieces", () => {
    expect(TRYON_COST_PER_LOOK).toBe(1);
    expect(normalizeLookIds(["a", "b", "a", "c"])).toEqual(["a", "b", "c"]);
    expect(() => normalizeLookIds(["a", "b", "c", "d", "e"])).toThrow();
    expect(() => normalizeLookIds([])).toThrow();
  });
});
