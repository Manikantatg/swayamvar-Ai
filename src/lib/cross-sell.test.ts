import { describe, expect, it } from "vitest";
import { suggestAddOns, type SellItem } from "./cross-sell";
const mk = (slug: string, category: string, price: number, o: Partial<SellItem> = {}): SellItem => ({ id: slug, slug, name: slug, category, occasion: ["Wedding"], colour: "Ivory", price, image_key: "x", inStock: true, ...o });
const cat = [
  mk("sherwani", "Sherwani", 60000),
  mk("safa", "Safa", 6000),
  mk("mojari", "Mojari", 4000),
  mk("stole", "Stole", 3000, { occasion: ["Sangeet"] }),
  mk("gone", "Mojari", 1000, { inStock: false }),
  mk("bandhgala", "Bandhgala", 40000),
];
describe("bag add-ons", () => {
  it("suggests matching-occasion accessories for a sherwani, cheapest first, never out of stock or already in bag", () => {
    expect(suggestAddOns(cat, ["sherwani"]).map((x) => x.slug)).toEqual(["mojari", "safa", "stole"]);
  });
  it("suggests main garments when the bag only holds accessories", () => {
    expect(suggestAddOns(cat, ["safa"]).map((x) => x.slug)).toEqual(["bandhgala", "sherwani"]);
  });
  it("suggests nothing for an empty bag", () => expect(suggestAddOns(cat, [])).toEqual([]));
});
