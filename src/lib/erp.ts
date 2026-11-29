// Pure business rules for the admin ERP/CRM. No I/O — all tested in erp.test.ts.
import type { Order } from "./types";

export const REVENUE_STATUSES = ["paid", "packed", "shipped", "delivered"] as const;
export const isRevenue = (o: Pick<Order, "status">) => (REVENUE_STATUSES as readonly string[]).includes(o.status);

/** Default GST on apparel: 5% up to ₹2,500 per piece, 18% above (Sept 2025 GST 2.0 slabs). Prices are GST-inclusive. */
export function gstRate(unitPrice: number) {
  return unitPrice <= 2500 ? 5 : 18;
}

/** Splits GST contained in an inclusive amount. Same state as the store = CGST+SGST, else IGST. */
export function gstSplit(inclusiveAmount: number, rate: number, storeState: string, shipState: string) {
  const tax = Math.round((inclusiveAmount * rate) / (100 + rate));
  const intra = storeState.trim().toLowerCase() === shipState.trim().toLowerCase();
  const cgst = intra ? Math.floor(tax / 2) : 0;
  const sgst = intra ? tax - cgst : 0;
  return { taxable: inclusiveAmount - tax, tax, cgst, sgst, igst: intra ? 0 : tax };
}

export type Segment = "vip" | "repeat" | "at_risk" | "new" | "prospect";
/** VIP: ₹50,000+ lifetime. At risk: bought before but nothing in 120 days. Repeat: 2+ orders. New: 1 order. */
export function customerSegment(c: { spend: number; orders: number; lastOrderAt: string | null }, now = Date.now()): Segment {
  if (c.orders === 0 || !c.lastOrderAt) return "prospect";
  if (c.spend >= 50000) return "vip";
  if (now - new Date(c.lastOrderAt).getTime() > 120 * 864e5) return "at_risk";
  return c.orders >= 2 ? "repeat" : "new";
}

export function isLowStock(stock: number, limit: number | undefined, fallback: number) {
  return stock <= (limit ?? fallback);
}

export type PoLine = { productId: string; variantId: string; sku: string; qty: number; received: number; cost: number };
/** Applies a receipt, capping at what was ordered. Returns the stock to add per line and the new PO status. */
export function receivePo(lines: PoLine[], receipt: Record<string, number>) {
  const added: { variantId: string; productId: string; qty: number }[] = [];
  const next = lines.map((l) => {
    const want = Math.max(0, Math.trunc(receipt[l.variantId] ?? 0));
    const qty = Math.min(want, l.qty - l.received);
    if (qty > 0) added.push({ variantId: l.variantId, productId: l.productId, qty });
    return { ...l, received: l.received + qty };
  });
  const status = next.every((l) => l.received >= l.qty) ? "received" : next.some((l) => l.received > 0) ? "partial" : "sent";
  return { lines: next, added, status };
}

export function pnl(input: { revenue: number; cogs: number; refunds: number; aiSpend: number; gst: number }) {
  const net = input.revenue - input.refunds - input.gst;
  const gross = net - input.cogs;
  return { netRevenue: net, grossProfit: gross, profit: gross - input.aiSpend, margin: net > 0 ? Math.round((gross / net) * 1000) / 10 : 0 };
}

export function pctChange(cur: number, prev: number) {
  if (!prev) return cur ? 100 : 0;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]!);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
}
