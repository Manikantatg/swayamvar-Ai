import { createServerFn } from "@tanstack/react-start";
import { loadCatalog } from "./catalog.functions";
import { buildLooks, type Look, type StylistItem } from "./stylist";

export type BrideResult = { palette: { name: string; hex: string }[]; zari: string; summary: string; looks: (Look & { strategy: string })[]; error: string | null };
const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const empty = (error: string): BrideResult => ({ palette: [], zari: "", summary: "", looks: [], error });

export const matchTheBride = createServerFn({ method: "POST" })
  .inputValidator((d: { photo: string; occasion?: string }) => {
    const photo = String(d.photo ?? "");
    if (!DATA_URL.test(photo)) throw new Error("Please upload a JPG, PNG or WebP photo");
    if (photo.length > 6_000_000) throw new Error("That photo is too large — please use one under 4 MB");
    return { photo, occasion: String(d.occasion ?? "Wedding").slice(0, 40) };
  })
  .handler(async ({ data }): Promise<BrideResult> => {
    let catalog: StylistItem[];
    try {
      catalog = (await loadCatalog()).map((p) => ({
        id: p.id, slug: p.slug, name: p.name, category: p.category, colour: p.colour, fabric: p.fabric,
        occasion: p.occasion, price: p.sale_price ?? p.price, image_key: p.image_key, inStock: p.variants.some((v) => v.stock > 0),
      }));
    } catch {
      return empty("We couldn't load the collection. Please try again.");
    }
    try {
      const { readBrideOutfit } = await import("./bride.server");
      const r = await readBrideOutfit(catalog.filter((c) => c.inStock), data.photo, data.occasion);
      if (!r.isOutfit) return empty("We couldn't see an outfit in that photo — try a clear picture of the lehenga, saree or fabric.");
      const looks = r.looks.flatMap((l) => buildLooks(catalog, [l], Number.MAX_SAFE_INTEGER).map((x) => ({ ...x, strategy: l.strategy })));
      const palette = r.palette.filter((c) => /^#[0-9a-f]{6}$/i.test(c.hex)).slice(0, 5);
      if (!looks.length) return { ...empty("We couldn't build a matching look from our current collection."), palette, zari: r.zari, summary: r.summary };
      return { palette, zari: r.zari, summary: r.summary, looks, error: null };
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      console.error("match the bride failed", status, e);
      if (status === 429) return empty("Our stylist is busy right now. Please try again in a minute.");
      return empty("Something went wrong while reading the outfit. Please try again.");
    }
  });
