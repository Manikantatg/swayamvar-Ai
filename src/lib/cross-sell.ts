// Quick-commerce style "complete the look" suggestions for the bag. Pure, tested.
export type SellItem = { id: string; slug: string; name: string; category: string; occasion: string[]; colour: string; price: number; image_key: string; inStock: boolean };

const MAIN = ["sherwani", "bandhgala", "kurta", "indo", "jodhpuri"];
export const isMainGarment = (category: string) => MAIN.some((m) => category.toLowerCase().includes(m));

/** Up to `limit` in-stock add-ons not already in the bag. Accessories that share an occasion with a main garment rank first,
 *  cheaper add-ons before pricier ones (easy "add one more" decisions). With no main garment, suggest main garments for the accessories' occasions. */
export function suggestAddOns(catalog: SellItem[], bagSlugs: string[], limit = 4): SellItem[] {
  const inBag = new Set(bagSlugs);
  const bag = catalog.filter((c) => inBag.has(c.slug));
  if (!bag.length) return [];
  const mains = bag.filter((b) => isMainGarment(b.category));
  const occasions = new Set(bag.flatMap((b) => b.occasion));
  const bagCats = new Set(bag.map((b) => b.category));
  const pool = catalog.filter((c) => c.inStock && !inBag.has(c.slug));
  const wantMain = mains.length === 0;
  return pool
    .filter((c) => (wantMain ? isMainGarment(c.category) : !isMainGarment(c.category)))
    .map((c) => ({
      c,
      score: (c.occasion.some((o) => occasions.has(o)) ? 10 : 0) + (bagCats.has(c.category) ? -5 : 3),
    }))
    .sort((a, b) => b.score - a.score || a.c.price - b.c.price)
    .slice(0, limit)
    .map((x) => x.c);
}
