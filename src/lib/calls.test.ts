import { describe, expect, it } from "vitest";
import { bagDueForCall, callVariables, toE164India } from "./calls";
describe("concierge calls", () => {
  it("normalises Indian mobile numbers", () => {
    expect(toE164India("98450 12345")).toBe("+919845012345");
    expect(toE164India("+91-9845012345")).toBe("+919845012345");
    expect(toE164India("09845012345")).toBe("+919845012345");
    expect(toE164India("12345")).toBeNull();
  });
  const t = Date.parse("2026-11-17T10:00:00Z");
  it("calls a bag only after 5 untouched minutes", () => {
    expect(bagDueForCall({ items: [1], updated_at: "2026-11-17T09:56:00Z" }, 5, t)).toBe(false);
    expect(bagDueForCall({ items: [1], updated_at: "2026-11-17T09:55:00Z" }, 5, t)).toBe(true);
  });
  it("never calls twice for the same bag or an empty bag", () => {
    expect(bagDueForCall({ items: [1], updated_at: "2026-11-17T09:00:00Z", called_for: "2026-11-17T09:00:00Z" }, 5, t)).toBe(false);
    expect(bagDueForCall({ items: [], updated_at: "2026-11-17T09:00:00Z" }, 5, t)).toBe(false);
  });
  it("passes the offer to the agent", () => expect(callVariables("offer_update", { name: "Arjun", context: "", offer: "10% off" }).offer).toBe("10% off"));
});
