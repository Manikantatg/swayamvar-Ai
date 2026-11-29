import { describe, expect, it } from "vitest";
import { computeTotals } from "./pricing";

const c10 = { code: "SWAYAM10", percent_off: 10, min_subtotal: 0, active: true };
const c15 = { code: "ROYAL15", percent_off: 15, min_subtotal: 50000, active: true };

describe("computeTotals", () => {
  it("applies percent coupon", () => {
    const t = computeTotals([{ unitPrice: 20000, qty: 1 }], c10);
    expect(t.discount).toBe(2000);
    expect(t.total).toBe(18000);
  });
  it("rejects coupon under minimum spend", () => {
    const t = computeTotals([{ unitPrice: 20000, qty: 1 }], c15);
    expect(t.discount).toBe(0);
    expect(t.couponError).not.toBeNull();
  });
  it("charges ₹299 shipping below ₹10,000", () => {
    expect(computeTotals([{ unitPrice: 4900, qty: 1 }], null).shipping).toBe(299);
    expect(computeTotals([{ unitPrice: 12900, qty: 1 }], null).shipping).toBe(0);
  });
});
