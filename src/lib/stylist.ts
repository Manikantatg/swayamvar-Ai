// Pure rules for the AI stylist: the AI only picks product IDs; prices,
// stock and "nearby" alternatives are decided here from catalogue data.

export type StylistItem = {
  id: string;
  slug: string;
  name: string;
  category: string;
  colour: string;
  fabric: string;
  occasion: string[];
  price: number; // effective price (sale price if any)
  image_key: string;
  inStock: boolean;
};

export type AiLook = { title: string; mainId: string; accessoryIds: string[]; why: string };

export type Look = {
  title: string;
  why: string;
  items: StylistItem[];
  total: number;
  withinBudget: boolean;
  stretch: StylistItem | null; // slightly above, within 20% over budget
  save: StylistItem | null; // cheaper main-piece alternative
  similar: StylistItem[]; // same category/occasion, other colour or fabric
};

export const STRETCH_RATIO = 1.2;

/** Build looks from AI picks, dropping unknown/out-of-stock IDs and duplicates. */
export function buildLooks(catalog: StylistItem[], picks: AiLook[], budget: number): Look[] {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const usedMain = new Set<string>();
  const looks: Look[] = [];
  for (const pick of picks) {
    const main = byId.get(pick.mainId);
    if (!main || !main.inStock || usedMain.has(main.id)) continue;
    usedMain.add(main.id);
    const extras = [...new Set(pick.accessoryIds)]
      .map((id) => byId.get(id))
      .filter((x): x is StylistItem => !!x && x.inStock && x.id !== main.id)
      .slice(0, 3);
    const items = [main, ...extras];
    const total = items.reduce((s, i) => s + i.price, 0);
    const n = nearby(catalog, main, total, budget, new Set(items.map((i) => i.id)));
    looks.push({ title: pick.title, why: pick.why, items, total, withinBudget: total <= budget, ...n });
  }
  return looks.slice(0, 3);
}

/** Alternatives for the main piece near the shopper's budget. */
export function nearby(
  catalog: StylistItem[],
  main: StylistItem,
  lookTotal: number,
  budget: number,
  exclude: Set<string>,
) {
  const rest = lookTotal - main.price;
  const pool = catalog.filter((c) => c.inStock && !exclude.has(c.id) && c.category === main.category);
  const stretch =
    pool
      .filter((c) => c.price > main.price && rest + c.price <= budget * STRETCH_RATIO)
      .sort((a, b) => a.price - b.price)[0] ?? null;
  const save = pool.filter((c) => c.price < main.price).sort((a, b) => b.price - a.price)[0] ?? null;
  const similar = catalog
    .filter(
      (c) =>
        c.inStock &&
        !exclude.has(c.id) &&
        c.id !== stretch?.id &&
        c.id !== save?.id &&
        (c.category === main.category || c.occasion.some((o) => main.occasion.includes(o))) &&
        (c.colour !== main.colour || c.fabric !== main.fabric),
    )
    .sort((a, b) => Math.abs(a.price - main.price) - Math.abs(b.price - main.price))
    .slice(0, 3);
  return { stretch, save, similar };
}

export const SKIN_TONES = ["Fair", "Wheatish", "Medium", "Dusky", "Deep"] as const;

/** Unbiased shuffle so catalogue order never steers the AI's picks. */
export function shuffled<T>(items: T[], rand: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
