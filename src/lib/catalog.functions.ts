import { createServerFn } from "@tanstack/react-start";
import { computeTotals } from "./pricing";
import type { Coupon, ProductWithVariants } from "./types";

export type { Product, Variant, ProductWithVariants } from "./types";

/** Server-only: full catalogue from Firebase, oldest first. */
export async function loadCatalog(): Promise<ProductWithVariants[]> {
  const { listDocs } = await import("./firestore.server");
  const rows = await listDocs<ProductWithVariants & { _updateTime?: string }>("products");
  return rows
    .map(({ _updateTime, ...p }) => ({ ...p, variants: p.variants ?? [], occasion: p.occasion ?? [] }))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

export const listProducts = createServerFn({ method: "GET" }).handler(async () => loadCatalog());

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d.slug).slice(0, 120) }))
  .handler(async ({ data }) => (await loadCatalog()).find((p) => p.slug === data.slug) ?? null);

export const priceBag = createServerFn({ method: "POST" })
  .inputValidator((d: { items: { variantId: string; qty: number }[]; coupon?: string }) => ({
    items: d.items.slice(0, 50).map((i) => ({ variantId: String(i.variantId), qty: Math.max(1, Math.min(10, Math.floor(i.qty))) })),
    coupon: d.coupon?.trim().toUpperCase().slice(0, 32) || undefined,
  }))
  .handler(async ({ data }) => {
    const catalog = await loadCatalog();
    const byVariant = new Map(catalog.flatMap((p) => p.variants.map((v) => [v.id, { v, p }] as const)));
    const lines = data.items.flatMap((i) => {
      const r = byVariant.get(i.variantId);
      if (!r) return [];
      return [{ variantId: i.variantId, qty: Math.min(i.qty, r.v.stock), stock: r.v.stock, unitPrice: r.p.sale_price ?? r.p.price }];
    });
    let coupon: Coupon | null = null;
    if (data.coupon) {
      const { getDoc } = await import("./firestore.server");
      const c = await getDoc<Coupon>("coupons", data.coupon);
      coupon = c ? { code: c.code, percent_off: c.percent_off, min_subtotal: c.min_subtotal, active: c.active } : null;
    }
    const totals = computeTotals(lines, coupon);
    return { lines, ...totals, couponError: data.coupon && !coupon ? "We couldn't find that code" : totals.couponError };
  });
