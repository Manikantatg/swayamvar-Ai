import { describe, expect, it } from "vitest";
import { customerSegment, gstRate, gstSplit, isLowStock, pnl, receivePo } from "./erp";

describe("GST", () => {
  it("uses 5% up to ₹2,500 and 18% above", () => {
    expect(gstRate(2500)).toBe(5);
    expect(gstRate(2501)).toBe(18);
  });
  it("splits CGST/SGST inside the store's state", () => {
    expect(gstSplit(10500, 5, "Karnataka", "karnataka")).toEqual({ taxable: 10000, tax: 500, cgst: 250, sgst: 250, igst: 0 });
  });
  it("charges IGST across states", () => {
    expect(gstSplit(10500, 5, "Karnataka", "Delhi").igst).toBe(500);
  });
});

describe("customer segments", () => {
  const now = new Date("2026-10-30").getTime();
  it("VIP at ₹50,000 lifetime", () => expect(customerSegment({ spend: 50000, orders: 1, lastOrderAt: "2026-10-01" }, now)).toBe("vip"));
  it("at risk after 120 days", () => expect(customerSegment({ spend: 9000, orders: 3, lastOrderAt: "2026-06-01" }, now)).toBe("at_risk"));
  it("repeat with 2 orders", () => expect(customerSegment({ spend: 9000, orders: 2, lastOrderAt: "2026-10-01" }, now)).toBe("repeat"));
});

describe("stock & purchasing", () => {
  it("low stock uses per-size limit before default", () => {
    expect(isLowStock(5, 6, 3)).toBe(true);
    expect(isLowStock(5, undefined, 3)).toBe(false);
  });
  it("partial receive caps at ordered quantity", () => {
    const r = receivePo([{ productId: "p", variantId: "v", sku: "S", qty: 10, received: 4, cost: 100 }], { v: 9 });
    expect(r.added[0]!.qty).toBe(6);
    expect(r.status).toBe("received");
    expect(receivePo([{ productId: "p", variantId: "v", sku: "S", qty: 10, received: 0, cost: 1 }], { v: 3 }).status).toBe("partial");
  });
});

it("P&L subtracts refunds, GST, cost and AI spend", () => {
  expect(pnl({ revenue: 100000, refunds: 5000, gst: 5000, cogs: 40000, aiSpend: 1000 })).toEqual({ netRevenue: 90000, grossProfit: 50000, profit: 49000, margin: 55.6 });
});
