import { describe, expect, it } from "vitest";
import { clampRating, productJsonLd, summarize, type Review } from "./reviews";
const r = (rating: number): Review => ({ id: String(rating), productId: "p", uid: "u", name: "A", rating, title: "t", body: "b", fit: "true", created_at: "2026-11-01T00:00:00Z" });
const p = { name: "Sherwani", description: "d", sku: "S1", price: 60000, inStock: true, url: "https://x/p" };
describe("reviews", () => {
  it("averages to one decimal", () => expect(summarize([r(5), r(4), r(4)])).toEqual({ count: 3, avg: 4.3 }));
  it("keeps ratings between 1 and 5", () => { expect(clampRating(9)).toBe(5); expect(clampRating(0)).toBe(1); });
  it("adds Google star data only when reviews exist", () => {
    expect(productJsonLd(p, [])).not.toHaveProperty("aggregateRating");
    expect(productJsonLd(p, [r(5), r(3)]).aggregateRating).toMatchObject({ ratingValue: 4, reviewCount: 2 });
  });
  it("prices in INR", () => expect(productJsonLd(p, []).offers?.priceCurrency).toBe("INR"));
  it("does not advertise an unpriced sample as free", () => {
    expect(productJsonLd({ ...p, price: 0, inStock: false }, [])).not.toHaveProperty("offers");
  });
});
