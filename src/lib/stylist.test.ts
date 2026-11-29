import { describe, expect, it } from "vitest";
import { buildLooks, type StylistItem } from "./stylist";
import { canAccess, canEditProducts } from "./roles";

const mk = (id: string, price: number, o: Partial<StylistItem> = {}): StylistItem => ({
  id, slug: id, name: id, category: "Sherwani", colour: "Maroon", fabric: "Silk",
  occasion: ["Wedding"], price, image_key: "x", inStock: true, ...o,
});

const catalog = [
  mk("a", 50000),
  mk("b", 58000, { colour: "Navy" }),
  mk("c", 61000, { colour: "Ivory" }),
  mk("d", 40000, { colour: "Gold" }),
  mk("safa", 5000, { category: "Accessories" }),
  mk("gone", 30000, { inStock: false }),
];

describe("stylist looks", () => {
  it("drops unknown and out-of-stock picks and totals from catalogue prices", () => {
    const looks = buildLooks(catalog, [
      { title: "x", mainId: "nope", accessoryIds: [], why: "" },
      { title: "y", mainId: "gone", accessoryIds: [], why: "" },
      { title: "z", mainId: "a", accessoryIds: ["safa", "nope"], why: "" },
    ], 60000);
    expect(looks).toHaveLength(1);
    expect(looks[0]!.total).toBe(55000);
    expect(looks[0]!.withinBudget).toBe(true);
  });

  it("stretch stays within 20% over budget; save is the closest cheaper piece", () => {
    const [look] = buildLooks(catalog, [{ title: "z", mainId: "a", accessoryIds: ["safa"], why: "" }], 50000);
    // budget 50,000 → cap 60,000; b (58k)+safa = 63k too much, so no stretch
    expect(look!.stretch).toBeNull();
    expect(look!.save?.id).toBe("d");
    const [look2] = buildLooks(catalog, [{ title: "z", mainId: "a", accessoryIds: [], why: "" }], 50000);
    expect(look2!.stretch?.id).toBe("b");
  });
});

describe("admin roles", () => {
  it("inventory manager can manage stock but not coupons or edit products", () => {
    expect(canAccess(["inventory_manager"], "stock")).toBe(true);
    expect(canAccess(["inventory_manager"], "coupons")).toBe(false);
    expect(canEditProducts(["inventory_manager"])).toBe(false);
  });
  it("only super admin manages staff", () => {
    expect(canAccess(["store_manager"], "staff")).toBe(false);
    expect(canAccess(["super_admin"], "staff")).toBe(true);
  });
  it("content manager edits homepage only", () => {
    expect(canAccess(["content_manager"], "content")).toBe(true);
    expect(canAccess(["content_manager"], "orders")).toBe(false);
  });
});
