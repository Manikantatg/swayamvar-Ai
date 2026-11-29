import { createServerFn } from "@tanstack/react-start";
import { loadCatalog } from "./catalog.functions";
import { SKIN_TONES, buildLooks, type Look, type StylistItem } from "./stylist";

export type StylistInput = {
  occasion: string;
  styles: string[];
  notes: string;
  colour: string;
  budget: number;
  size: string;
  skinTone?: string;
  photo?: string | null;
  avoidIds?: string[];
};

function checkPhoto(p: unknown): string | null {
  if (!p) return null;
  const s = String(p);
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(s);
  if (!m?.[2] || (m[2].length * 3) / 4 > 4 * 1024 * 1024) throw new Error("Please use a JPG, PNG or WebP photo under 4 MB");
  return s;
}

export type StylistResult = { looks: Look[]; error: string | null };

export const recommendOutfits = createServerFn({ method: "POST" })
  .inputValidator((d: StylistInput): Required<StylistInput> => ({
    occasion: String(d.occasion ?? "").slice(0, 40),
    styles: (Array.isArray(d.styles) ? d.styles : []).slice(0, 6).map((s) => String(s).slice(0, 30)),
    notes: String(d.notes ?? "").slice(0, 400),
    colour: String(d.colour ?? "").slice(0, 40),
    budget: Math.max(2000, Math.min(1000000, Math.round(Number(d.budget) || 50000))),
    size: String(d.size ?? "").slice(0, 8),
    skinTone: SKIN_TONES.includes(d.skinTone as never) ? String(d.skinTone) : "",
    photo: checkPhoto(d.photo),
    avoidIds: (Array.isArray(d.avoidIds) ? d.avoidIds : []).slice(0, 12).map((s) => String(s).slice(0, 60)),
  }))
  .handler(async ({ data }): Promise<StylistResult> => {
    let rows;
    try {
      rows = await loadCatalog();
    } catch {
      return { looks: [], error: "We couldn't load the collection. Please try again." };
    }
    const catalog: StylistItem[] = rows.map((p) => {
      const vs = (p.variants ?? []) as { size: string; stock: number }[];
      const fits = vs.filter((v) => v.stock > 0 && (!data.size || vs.length === 1 || v.size === data.size));
      return {
        id: p.id, slug: p.slug, name: p.name, category: p.category, colour: p.colour, fabric: p.fabric,
        occasion: p.occasion, price: p.sale_price ?? p.price, image_key: p.image_key, inStock: fits.length > 0,
      };
    });
    try {
      const { askStylist } = await import("./stylist.server");
      const picks = await askStylist(catalog.filter((c) => c.inStock), data);
      const looks = buildLooks(catalog, picks, data.budget);
      if (!looks.length) return { looks, error: "We couldn't find a full look for that brief — try widening your budget or style." };
      return { looks, error: null };
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      console.error("stylist failed", status, e);
      if (status === 429) return { looks: [], error: "Our stylist is busy right now. Please try again in a minute." };
      if (status === 402 || status === 403)
        return { looks: [], error: "The stylist is temporarily unavailable. Please try again later." };
      return { looks: [], error: "Something went wrong while styling your look. Please try again." };
    }
  });
