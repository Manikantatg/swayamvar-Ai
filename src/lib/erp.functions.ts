// ERP / CRM / analytics / finance server functions. Every staff fn checks its section with assertSection.
import { createServerFn } from "@tanstack/react-start";
import { assertSection, requireFirebaseAuth } from "./firebase-middleware";
import { ORDER_STATUSES } from "./roles";
import { customerSegment, gstRate, gstSplit, isLowStock, isRevenue, pctChange, pnl, receivePo, type PoLine, type Segment } from "./erp";
import type { Address, Order, ProductWithVariants } from "./types";
import type { FirebaseUser } from "./firebase-auth.server";
import { dailyTryOnLimit, TRYON_DAILY_LIMIT } from "./tryon";

const fs = () => import("./firestore.server");
const now = () => new Date().toISOString();
const str = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);
async function audit(u: FirebaseUser, entity: string, id: string, action: string, before: unknown, after: unknown) {
  const { audit } = await import("./admin.functions");
  return audit(u, entity, id, action, before, after);
}
async function catalog() {
  const { loadCatalog } = await import("./catalog.functions");
  return loadCatalog();
}

// ---------- settings ----------
export type StoreSettings = {
  business_name: string; gstin: string; state: string; invoice_prefix: string;
  shipping_fee: number; free_shipping_over: number; low_stock_default: number; tryon_daily_limit: number;
  tryon_cost_inr: number; live_cost_per_min_inr: number;
};
export const DEFAULT_SETTINGS: StoreSettings = {
  business_name: "Swayamvar", gstin: "", state: "Karnataka", invoice_prefix: "SWY",
  shipping_fee: 0, free_shipping_over: 0, low_stock_default: 3, tryon_daily_limit: TRYON_DAILY_LIMIT,
  tryon_cost_inr: 4, live_cost_per_min_inr: 103,
};
async function readSettings(): Promise<StoreSettings> {
  const { getDoc } = await fs();
  const d = await getDoc<Partial<StoreSettings>>("settings", "store");
  const { _updateTime, id, ...rest } = (d ?? {}) as Partial<StoreSettings> & { _updateTime?: string; id?: string };
  return { ...DEFAULT_SETTINGS, ...rest, tryon_daily_limit: dailyTryOnLimit(rest.tryon_daily_limit) };
}
export const getSettings = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "dashboard").catch(() => assertSection(context.user, "settings"));
    return readSettings();
  });
export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: Partial<StoreSettings>): StoreSettings => {
    const n = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
    const gstin = str(d.gstin, 15).toUpperCase();
    if (gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gstin)) throw new Error("GSTIN must be 15 characters");
    return {
      business_name: str(d.business_name, 80) || "Swayamvar", gstin, state: str(d.state, 40) || "Karnataka",
      invoice_prefix: str(d.invoice_prefix, 8).toUpperCase() || "SWY",
      shipping_fee: n(d.shipping_fee, 5000), free_shipping_over: n(d.free_shipping_over, 500000),
      low_stock_default: n(d.low_stock_default, 1000), tryon_daily_limit: dailyTryOnLimit(d.tryon_daily_limit),
      tryon_cost_inr: n(d.tryon_cost_inr, 100), live_cost_per_min_inr: n(d.live_cost_per_min_inr, 1000),
    };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "settings");
    const before = await readSettings();
    const { setDoc } = await fs();
    await setDoc("settings", "store", data);
    await audit(context.user, "settings", "store", "update", before, data);
    return data;
  });

// ---------- shopper event tracking (public, no personal data) ----------
const EVENT_TYPES = ["view", "add_to_bag", "checkout", "tryon"] as const;
export const trackEvent = createServerFn({ method: "POST" })
  .inputValidator((d: { type: string; productId?: string | undefined }) => {
    if (!(EVENT_TYPES as readonly string[]).includes(d.type)) throw new Error("bad event");
    return { type: d.type, productId: d.productId ? str(d.productId, 40) : null };
  })
  .handler(async ({ data }) => {
    const { setDoc, newId } = await fs();
    await setDoc("events", newId(), { ...data, created_at: now() }).catch(() => {});
    return true;
  });

/** Keeps a copy of a signed-in shopper's bag so staff can follow up on abandoned bags. */
export const syncCart = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { items: { name: string; size: string; qty: number; price: number }[] }) => ({
    items: (d.items ?? []).slice(0, 20).map((i) => ({ name: str(i.name, 140), size: str(i.size, 12), qty: Math.max(1, Math.min(10, Math.trunc(Number(i.qty) || 1))), price: Math.max(0, Math.round(Number(i.price) || 0)) })),
  }))
  .handler(async ({ data, context }) => {
    const { setDoc, deleteDoc } = await fs();
    if (!data.items.length) await deleteDoc("carts", context.user.uid).catch(() => {});
    else await setDoc("carts", context.user.uid, { items: data.items, email: context.user.email, updated_at: now() });
    return true;
  });

// ---------- analytics ----------
type Range = { from: string; to: string };
const rangeInput = (d: Partial<Range>): Range => {
  const to = d.to && !isNaN(Date.parse(d.to)) ? new Date(d.to) : new Date();
  const from = d.from && !isNaN(Date.parse(d.from)) ? new Date(d.from) : new Date(to.getTime() - 30 * 864e5);
  if (from > to) throw new Error("Start date must be before end date");
  return { from: from.toISOString(), to: to.toISOString() };
};
const inRange = (iso: string, r: Range) => iso >= r.from && iso <= r.to;

export const getAnalytics = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator(rangeInput)
  .handler(async ({ data: r, context }) => {
    await assertSection(context.user, "dashboard");
    const { listDocs } = await fs();
    const span = Date.parse(r.to) - Date.parse(r.from);
    const prev: Range = { from: new Date(Date.parse(r.from) - span).toISOString(), to: r.from };
    const [orders, products, tryons, live, events, settings] = await Promise.all([
      listDocs<Order>("orders"), catalog(), listDocs<{ created_at: string }>("tryons"),
      listDocs<{ created_at: string; max_seconds?: number }>("live_sessions"),
      listDocs<{ type: string; created_at: string }>("events"), readSettings(),
    ]);
    const byName = new Map(products.map((p) => [p.name, p]));
    const firstOrder = new Map<string, string>();
    for (const o of [...orders].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      const k = o.user_id ?? o.email;
      if (!firstOrder.has(k)) firstOrder.set(k, o.created_at);
    }
    const kpis = (rg: Range) => {
      const os = orders.filter((o) => inRange(o.created_at, rg));
      const paid = os.filter(isRevenue);
      const revenue = paid.reduce((s, o) => s + o.total, 0);
      const units = paid.reduce((s, o) => s + (o.items ?? []).reduce((a, i) => a + i.qty, 0), 0);
      const custs = new Set(paid.map((o) => o.user_id ?? o.email));
      const newC = [...custs].filter((k) => inRange(firstOrder.get(k) ?? "", rg)).length;
      return { revenue, orders: os.length, aov: paid.length ? Math.round(revenue / paid.length) : 0, units, newCustomers: newC, returningCustomers: custs.size - newC };
    };
    const cur = kpis(r), before = kpis(prev);
    const change = Object.fromEntries((Object.keys(cur) as (keyof typeof cur)[]).map((k) => [k, pctChange(cur[k], before[k])])) as Record<keyof typeof cur, number>;
    const os = orders.filter((o) => inRange(o.created_at, r));
    const paid = os.filter(isRevenue);
    const days = Math.min(366, Math.max(1, Math.ceil(span / 864e5)));
    const daily = Array.from({ length: days }, (_, i) => {
      const d = new Date(Date.parse(r.to) - (days - 1 - i) * 864e5).toISOString().slice(0, 10);
      const p = paid.filter((o) => o.created_at.slice(0, 10) === d);
      return { day: d.slice(5), revenue: p.reduce((s, o) => s + o.total, 0), orders: p.length };
    });
    const tally = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
    const status = new Map<string, number>(), top = new Map<string, number>(), cat = new Map<string, number>(), occ = new Map<string, number>(), state = new Map<string, number>();
    const heat = Array.from({ length: 7 }, () => Array(24).fill(0) as number[]);
    for (const o of os) tally(status, o.status, 1);
    for (const o of paid) {
      // IST hour/day for the heatmap
      const t = new Date(Date.parse(o.created_at) + 330 * 60000);
      heat[t.getUTCDay()]![t.getUTCHours()]! += 1;
      tally(state, o.address?.state || "Unknown", o.total);
      for (const it of o.items ?? []) {
        const amt = it.unit_price * it.qty;
        tally(top, it.product_name, amt);
        const p = byName.get(it.product_name);
        tally(cat, p?.category ?? "Other", amt);
        for (const oc of p?.occasion ?? []) tally(occ, oc, amt);
      }
    }
    const list = (m: Map<string, number>, n = 10) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, value]) => ({ name, value }));
    const ev = events.filter((e) => inRange(e.created_at, r));
    const count = (t: string) => ev.filter((e) => e.type === t).length;
    const tr = tryons.filter((t) => inRange(t.created_at, r)).length;
    const lv = live.filter((t) => inRange(t.created_at, r));
    const liveMin = lv.reduce((s, x) => s + (x.max_seconds ?? 60) / 60, 0);
    return {
      range: r, kpis: cur, change, daily,
      byStatus: list(status), topProducts: list(top), byCategory: list(cat), byOccasion: list(occ), byState: list(state), heat,
      tryon: { photo: tr, liveSessions: lv.length, liveMinutes: Math.round(liveMin), estCost: Math.round(tr * settings.tryon_cost_inr + liveMin * settings.live_cost_per_min_inr) },
      funnel: [
        { name: "Product views", value: count("view") },
        { name: "Added to bag", value: count("add_to_bag") },
        { name: "Checkout", value: count("checkout") },
        { name: "Paid", value: paid.length },
      ],
    };
  });

// ---------- orders ----------
export const adminSearchOrders = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { status?: string; q?: string; from?: string; to?: string; min?: number; city?: string }) => ({
    status: str(d.status, 20), q: str(d.q, 80).toLowerCase(), from: str(d.from, 30), to: str(d.to, 30),
    min: Math.max(0, Number(d.min) || 0), city: str(d.city, 60).toLowerCase(),
  }))
  .handler(async ({ data: f, context }) => {
    await assertSection(context.user, "orders");
    const { listDocs } = await fs();
    return (await listDocs<Order>("orders"))
      .filter((o) => !f.status || o.status === f.status)
      .filter((o) => !f.from || o.created_at >= f.from)
      .filter((o) => !f.to || o.created_at.slice(0, 10) <= f.to)
      .filter((o) => o.total >= f.min)
      .filter((o) => !f.city || (o.address?.city ?? "").toLowerCase().includes(f.city))
      .filter((o) => !f.q || [o.id, o.email, o.address?.full_name, o.address?.phone].some((v) => (v ?? "").toLowerCase().includes(f.q)))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 500);
  });

export const adminGetOrder = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string }) => ({ id: str(d.id, 60) }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "orders");
    const { getDoc, listDocs } = await fs();
    const o = await getDoc<Order>("orders", data.id);
    if (!o) throw new Error("Order not found");
    const settings = await readSettings();
    const returns = (await listDocs<ReturnDoc>("returns")).filter((x) => x.order_id === o.id);
    const lines = (o.items ?? []).map((it) => {
      const rate = gstRate(it.unit_price);
      return { ...it, rate, ...gstSplit(it.unit_price * it.qty, rate, settings.state, o.address?.state ?? settings.state) };
    });
    const { _updateTime, ...order } = o;
    return { order, lines, settings, returns };
  });

export const adminUpdateOrder = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { ids: string[]; status?: string | undefined; courier?: string; tracking?: string; note?: string }) => {
    if (d.status && !(ORDER_STATUSES as readonly string[]).includes(d.status)) throw new Error("Unknown status");
    const ids = (d.ids ?? []).map((x) => str(x, 60)).slice(0, 200);
    if (!ids.length) throw new Error("Pick at least one order");
    return { ids, status: d.status ?? "", courier: str(d.courier, 60), tracking: str(d.tracking, 60), note: str(d.note, 1000) };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "orders");
    const { getDoc, setDoc } = await fs();
    const by = context.user.email;
    for (const id of data.ids) {
      const o = await getDoc<Order>("orders", id);
      if (!o) continue;
      const { _updateTime, ...rest } = o;
      const next: Order = { ...rest };
      if (data.status && data.status !== o.status) {
        next.status = data.status;
        next.timeline = [...(o.timeline ?? []), { at: now(), by, status: data.status }];
      }
      if (data.courier || data.tracking) next.tracking = { courier: data.courier, number: data.tracking };
      if (data.note) next.notes = [...(o.notes ?? []), { at: now(), by, text: data.note }];
      await setDoc("orders", id, next as unknown as Record<string, unknown>);
      await audit(context.user, "orders", id, "update", { status: o.status, tracking: o.tracking ?? null }, { status: next.status, tracking: next.tracking ?? null, note: data.note || undefined });
    }
    return { updated: data.ids.length };
  });

// ---------- stock helper (shared by returns + purchase orders) ----------
async function moveStock(user: FirebaseUser, productId: string, variantId: string, delta: number, kind: string, reason: string) {
  const { getDoc, setDocIfUnchanged, setDoc, newId } = await fs();
  for (let attempt = 0; attempt < 3; attempt++) {
    const p = await getDoc<ProductWithVariants>("products", productId);
    const v = p?.variants.find((x) => x.id === variantId);
    if (!p || !v) throw new Error("That SKU no longer exists");
    const stock = Math.max(0, v.stock + delta);
    const { _updateTime, ...rest } = p;
    try {
      await setDocIfUnchanged("products", p.id, { ...rest, variants: p.variants.map((x) => (x.id === v.id ? { ...x, stock } : x)) }, _updateTime);
    } catch (e) {
      const s = (e as { status?: number }).status;
      if (s === 400 || s === 409) continue;
      throw e;
    }
    await setDoc("stock_movements", newId(), {
      variant_id: v.id, sku: v.sku, size: v.size, product_name: p.name, kind, delta, before: v.stock, after: stock,
      reason, actor_id: user.uid, actor_email: user.email, created_at: now(),
    });
    return;
  }
  throw new Error("Stock was being changed by someone else — please try again");
}

// ---------- returns ----------
export type ReturnDoc = {
  id: string; order_id: string; reason: string; items: { product_name: string; size: string; qty: number }[];
  refund_amount: number; restock: boolean; status: "requested" | "approved" | "rejected" | "refunded"; created_at: string; updated_at: string;
};
export const listReturns = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "returns");
    const { listDocs } = await fs();
    return (await listDocs<ReturnDoc>("returns")).sort((a, b) => b.created_at.localeCompare(a.created_at));
  });
export const createReturn = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { order_id: string; reason: string; restock?: boolean; items?: { product_name: string; size: string; qty: number }[] }) => ({
    order_id: str(d.order_id, 60), reason: str(d.reason, 500), restock: d.restock !== false,
    items: (d.items ?? []).slice(0, 20).map((i) => ({ product_name: str(i.product_name, 140), size: str(i.size, 12), qty: Math.max(1, Math.trunc(Number(i.qty) || 1)) })),
  }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "returns");
    if (!data.reason) throw new Error("Add a reason for the return");
    const { getDoc, setDoc, newId } = await fs();
    const o = await getDoc<Order>("orders", data.order_id);
    if (!o) throw new Error("Order not found");
    const items = data.items.length ? data.items : (o.items ?? []).map((i) => ({ product_name: i.product_name, size: i.size, qty: i.qty }));
    const price = new Map((o.items ?? []).map((i) => [`${i.product_name}|${i.size}`, i.unit_price]));
    const refund = items.reduce((s, i) => s + (price.get(`${i.product_name}|${i.size}`) ?? 0) * i.qty, 0);
    const id = newId();
    const doc = { order_id: o.id, reason: data.reason, items, refund_amount: Math.min(refund, o.total), restock: data.restock, status: "requested", created_at: now(), updated_at: now() };
    await setDoc("returns", id, doc);
    await audit(context.user, "returns", id, "insert", null, doc);
    return { id };
  });
export const setReturnStatus = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string; status: string }) => {
    if (!["approved", "rejected", "refunded"].includes(d.status)) throw new Error("Unknown status");
    return { id: str(d.id, 60), status: d.status as ReturnDoc["status"] };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "returns");
    const { getDoc, setDoc } = await fs();
    const r = await getDoc<ReturnDoc>("returns", data.id);
    if (!r) throw new Error("Return not found");
    const order = { requested: 0, approved: 1, rejected: 1, refunded: 2 };
    if (order[data.status] <= order[r.status] || (r.status === "rejected")) throw new Error(`This return is already ${r.status}`);
    if (data.status === "refunded" && r.status !== "approved") throw new Error("Approve the return first");
    if (data.status === "approved" && r.restock) {
      const products = await catalog();
      for (const it of r.items) {
        const p = products.find((x) => x.name === it.product_name);
        const v = p?.variants.find((x) => x.size === it.size);
        if (p && v) await moveStock(context.user, p.id, v.id, it.qty, "return", `Return for order #${r.order_id.slice(0, 8).toUpperCase()}`);
      }
    }
    const { _updateTime, id, ...rest } = r as ReturnDoc & { _updateTime?: string };
    await setDoc("returns", r.id, { ...rest, status: data.status, updated_at: now() });
    if (data.status === "refunded") {
      const o = await getDoc<Order>("orders", r.order_id);
      if (o) {
        const { _updateTime: _u, ...orest } = o;
        await setDoc("orders", o.id, { ...orest, status: "returned", timeline: [...(o.timeline ?? []), { at: now(), by: context.user.email, status: "returned" }] });
      }
    }
    await audit(context.user, "returns", r.id, "update", { status: r.status }, { status: data.status });
    return true;
  });

// ---------- inventory reports ----------
export const getInventoryReport = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "stock");
    const { listDocs } = await fs();
    const [products, orders, settings] = await Promise.all([catalog(), listDocs<Order>("orders"), readSettings()]);
    const since = new Date(Date.now() - 60 * 864e5).toISOString();
    const sold = new Set(orders.filter((o) => o.created_at >= since && isRevenue(o)).flatMap((o) => (o.items ?? []).map((i) => i.product_name)));
    const rows = products.flatMap((p) => p.variants.map((v) => ({
      productId: p.id, variantId: v.id, product: p.name, sku: v.sku, size: v.size, stock: v.stock,
      lowStock: v.lowStock ?? settings.low_stock_default, low: isLowStock(v.stock, v.lowStock, settings.low_stock_default),
      cost: p.cost_price ?? 0, value: (p.cost_price ?? 0) * v.stock, retail: (p.sale_price ?? p.price) * v.stock,
    })));
    return {
      rows, lowCount: rows.filter((r) => r.low).length,
      stockValue: rows.reduce((s, r) => s + r.value, 0), retailValue: rows.reduce((s, r) => s + r.retail, 0),
      deadStock: products.filter((p) => !sold.has(p.name) && p.variants.some((v) => v.stock > 0)).map((p) => ({ id: p.id, name: p.name, units: p.variants.reduce((s, v) => s + v.stock, 0) })),
    };
  });
export const setLowStockLimit = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { productId: string; variantId: string; limit: number }) => ({ productId: str(d.productId, 60), variantId: str(d.variantId, 60), limit: Math.max(0, Math.min(1000, Math.trunc(Number(d.limit) || 0))) }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "stock");
    const { getDoc, setDocIfUnchanged } = await fs();
    const p = await getDoc<ProductWithVariants>("products", data.productId);
    if (!p) throw new Error("Product not found");
    const { _updateTime, ...rest } = p;
    await setDocIfUnchanged("products", p.id, { ...rest, variants: p.variants.map((v) => (v.id === data.variantId ? { ...v, lowStock: data.limit } : v)) }, _updateTime);
    await audit(context.user, "variants", data.variantId, "update", null, { lowStock: data.limit });
    return true;
  });
export const setCostPrice = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { productId: string; cost: number }) => ({ productId: str(d.productId, 60), cost: Math.max(0, Math.round(Number(d.cost) || 0)) }))
  .handler(async ({ data, context }) => {
    const roles = await assertSection(context.user, "products");
    const { canEditProducts } = await import("./roles");
    if (!canEditProducts(roles)) throw new Error("Your role can change stock only");
    const { getDoc, setDocIfUnchanged } = await fs();
    const p = await getDoc<ProductWithVariants>("products", data.productId);
    if (!p) throw new Error("Product not found");
    const { _updateTime, ...rest } = p;
    await setDocIfUnchanged("products", p.id, { ...rest, cost_price: data.cost }, _updateTime);
    await audit(context.user, "products", p.id, "update", { cost_price: p.cost_price ?? null }, { cost_price: data.cost });
    return true;
  });

// ---------- suppliers ----------
export type Supplier = { id: string; name: string; gstin: string; contact: string; phone: string; email: string; lead_days: number; created_at: string };
export const listSuppliers = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "suppliers");
    const { listDocs } = await fs();
    return (await listDocs<Supplier>("suppliers")).sort((a, b) => a.name.localeCompare(b.name));
  });
export const saveSupplier = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: Partial<Supplier>) => {
    const name = str(d.name, 120);
    if (!name) throw new Error("Supplier name is required");
    return { id: d.id ? str(d.id, 60) : undefined, name, gstin: str(d.gstin, 15).toUpperCase(), contact: str(d.contact, 80), phone: str(d.phone, 20), email: str(d.email, 120), lead_days: Math.max(0, Math.min(365, Math.trunc(Number(d.lead_days) || 0))) };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "suppliers");
    const { getDoc, setDoc, newId } = await fs();
    const id = data.id ?? newId();
    const before = data.id ? await getDoc<Supplier>("suppliers", id) : null;
    const { id: _i, ...rest } = data;
    const doc = { ...rest, created_at: before?.created_at ?? now() };
    await setDoc("suppliers", id, doc);
    await audit(context.user, "suppliers", id, before ? "update" : "insert", before, doc);
    return { id };
  });

// ---------- purchase orders ----------
export type PurchaseOrder = { id: string; number: string; supplier_id: string; supplier_name: string; lines: PoLine[]; status: "draft" | "sent" | "partial" | "received" | "cancelled"; expected: string; created_at: string; updated_at: string };
export const listPurchaseOrders = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "purchasing");
    const { listDocs } = await fs();
    return (await listDocs<PurchaseOrder>("purchase_orders")).sort((a, b) => b.created_at.localeCompare(a.created_at));
  });
export const createPurchaseOrder = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { supplier_id: string; expected?: string; lines: { productId: string; variantId: string; qty: number; cost: number }[] }) => {
    const lines = (d.lines ?? []).slice(0, 100).map((l) => ({ productId: str(l.productId, 60), variantId: str(l.variantId, 60), qty: Math.max(0, Math.trunc(Number(l.qty) || 0)), cost: Math.max(0, Math.round(Number(l.cost) || 0)) })).filter((l) => l.qty > 0);
    if (!lines.length) throw new Error("Add at least one size with a quantity");
    return { supplier_id: str(d.supplier_id, 60), expected: str(d.expected, 10), lines };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "purchasing");
    const { getDoc, setDoc, newId, listDocs } = await fs();
    const s = await getDoc<Supplier>("suppliers", data.supplier_id);
    if (!s) throw new Error("Pick a supplier");
    const products = await catalog();
    const lines: PoLine[] = data.lines.map((l) => {
      const v = products.find((p) => p.id === l.productId)?.variants.find((x) => x.id === l.variantId);
      if (!v) throw new Error("One of the SKUs no longer exists");
      return { ...l, sku: v.sku, received: 0 };
    });
    const count = (await listDocs("purchase_orders")).length;
    const id = newId();
    const doc = { number: `PO-${String(count + 1).padStart(4, "0")}`, supplier_id: s.id, supplier_name: s.name, lines, status: "draft", expected: data.expected, created_at: now(), updated_at: now() };
    await setDoc("purchase_orders", id, doc);
    await audit(context.user, "purchase_orders", id, "insert", null, doc);
    return { id };
  });
export const updatePurchaseOrder = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string; action: "send" | "cancel" | "receive"; receipt?: Record<string, number> }) => {
    if (!["send", "cancel", "receive"].includes(d.action)) throw new Error("Unknown action");
    return { id: str(d.id, 60), action: d.action, receipt: d.receipt ?? {} };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "purchasing");
    const { getDoc, setDoc } = await fs();
    const po = await getDoc<PurchaseOrder>("purchase_orders", data.id);
    if (!po) throw new Error("Purchase order not found");
    const { _updateTime, id, ...rest } = po as PurchaseOrder & { _updateTime?: string };
    let next: Omit<PurchaseOrder, "id">;
    if (data.action === "send") {
      if (po.status !== "draft") throw new Error("Only drafts can be sent");
      next = { ...rest, status: "sent", updated_at: now() };
    } else if (data.action === "cancel") {
      if (["received", "partial"].includes(po.status)) throw new Error("Stock has already arrived on this order");
      next = { ...rest, status: "cancelled", updated_at: now() };
    } else {
      if (!["sent", "partial"].includes(po.status)) throw new Error("Send the order before receiving stock");
      const r = receivePo(po.lines, data.receipt);
      if (!r.added.length) throw new Error("Enter the quantities that arrived");
      for (const a of r.added) await moveStock(context.user, a.productId, a.variantId, a.qty, "restock", `${po.number} from ${po.supplier_name}`);
      next = { ...rest, lines: r.lines, status: r.status as PurchaseOrder["status"], updated_at: now() };
    }
    await setDoc("purchase_orders", po.id, next as unknown as Record<string, unknown>);
    await audit(context.user, "purchase_orders", po.id, data.action, { status: po.status }, { status: next.status });
    return true;
  });

// ---------- customers (CRM) ----------
type UserDoc = { id: string; wishlist?: string[]; addresses?: Address[] };
type CrmDoc = { id: string; tags?: string[] };
async function buildCustomers() {
  const { listDocs, lookupUsers } = await fs();
  const [orders, users, crm] = await Promise.all([listDocs<Order>("orders"), listDocs<UserDoc>("users"), listDocs<CrmDoc>("crm_customers")]);
  const map = new Map<string, { key: string; email: string; name: string; phone: string; city: string; spend: number; orders: number; lastOrderAt: string | null; firstOrderAt: string | null }>();
  const get = (key: string, email = "") => {
    let c = map.get(key);
    if (!c) map.set(key, (c = { key, email, name: "", phone: "", city: "", spend: 0, orders: 0, lastOrderAt: null, firstOrderAt: null }));
    return c;
  };
  for (const u of users) {
    const c = get(u.id);
    const a = u.addresses?.[0];
    if (a) Object.assign(c, { name: a.full_name, phone: a.phone, city: a.city });
  }
  for (const o of orders) {
    const c = get(o.user_id ?? `email:${o.email}`, o.email);
    c.email ||= o.email;
    c.orders += 1;
    if (isRevenue(o)) c.spend += o.total;
    if (!c.lastOrderAt || o.created_at > c.lastOrderAt) c.lastOrderAt = o.created_at;
    if (!c.firstOrderAt || o.created_at < c.firstOrderAt) c.firstOrderAt = o.created_at;
    if (o.address) { c.name ||= o.address.full_name; c.phone ||= o.address.phone; c.city ||= o.address.city; }
  }
  const missing = [...map.values()].filter((c) => !c.email && !c.key.startsWith("email:")).map((c) => c.key);
  for (let i = 0; i < missing.length; i += 100) {
    const found = await lookupUsers({ localId: missing.slice(i, i + 100) }).catch(() => []);
    for (const u of found) { const c = map.get(u.localId); if (c) c.email = u.email ?? ""; }
  }
  const tags = new Map(crm.map((c) => [c.id, c.tags ?? []]));
  return [...map.values()].map((c) => ({ ...c, segment: customerSegment(c) as Segment, tags: tags.get(c.key) ?? [] }));
}
/** Server-only: every customer with segment and phone. */
export const buildCustomerList = () => buildCustomers();
export const listCustomers = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "customers");
    return (await buildCustomers()).sort((a, b) => b.spend - a.spend || (b.lastOrderAt ?? "").localeCompare(a.lastOrderAt ?? ""));
  });
export const getCustomer = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { key: string }) => ({ key: str(d.key, 200) }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "customers");
    const { listDocs, getDoc } = await fs();
    const c = (await buildCustomers()).find((x) => x.key === data.key);
    if (!c) throw new Error("Customer not found");
    const uid = c.key.startsWith("email:") ? null : c.key;
    const [orders, user, notes, tasks, tryons, cart, products] = await Promise.all([
      listDocs<Order>("orders"), uid ? getDoc<UserDoc>("users", uid) : null,
      listDocs<{ id: string; customer: string; text: string; by: string; at: string }>("customer_notes"),
      listDocs<Task>("crm_tasks"), listDocs<{ uid: string; created_at: string }>("tryons"),
      uid ? getDoc<{ items: { name: string; size: string; qty: number; price: number }[]; updated_at: string }>("carts", uid) : null,
      catalog(),
    ]);
    const mine = orders.filter((o) => (uid && o.user_id === uid) || (!uid && o.email === c.email)).sort((a, b) => b.created_at.localeCompare(a.created_at));
    const myNotes = notes.filter((n) => n.customer === c.key);
    const myTry = tryons.filter((t) => uid && t.uid === uid);
    const timeline = [
      ...mine.map((o) => ({ at: o.created_at, text: `Order #${o.id.slice(0, 8).toUpperCase()} · ${o.status}`, kind: "order" })),
      ...myNotes.map((n) => ({ at: n.at, text: `Note by ${n.by}: ${n.text}`, kind: "note" })),
      ...myTry.map((t) => ({ at: t.created_at, text: "Used AI Try-On", kind: "tryon" })),
    ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100);
    return {
      customer: c, orders: mine, addresses: user?.addresses ?? [],
      wishlist: (user?.wishlist ?? []).map((id) => products.find((p) => p.id === id)?.name).filter(Boolean) as string[],
      tasks: tasks.filter((t) => t.customer === c.key), tryons: myTry.length, cart: cart?.items ?? [], timeline,
    };
  });
export const addCustomerNote = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { key: string; text: string }) => ({ key: str(d.key, 200), text: str(d.text, 2000) }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "crm");
    if (!data.text) throw new Error("Write a note first");
    const { setDoc, newId } = await fs();
    const id = newId();
    const doc = { customer: data.key, text: data.text, by: context.user.email, at: now() };
    await setDoc("customer_notes", id, doc);
    await audit(context.user, "customer_notes", id, "insert", null, doc);
    return true;
  });
export const setCustomerTags = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { key: string; tags: string[] }) => ({ key: str(d.key, 200), tags: [...new Set((d.tags ?? []).map((t) => str(t, 30).toLowerCase()).filter(Boolean))].slice(0, 12) }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "crm");
    const { setDoc } = await fs();
    await setDoc("crm_customers", data.key.replace(/\//g, "_"), { tags: data.tags });
    await audit(context.user, "crm_customers", data.key, "update", null, { tags: data.tags });
    return true;
  });
export const listAbandonedCarts = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "crm");
    const { listDocs } = await fs();
    const cutoff = new Date(Date.now() - 2 * 3600e3).toISOString();
    return (await listDocs<{ id: string; email: string; items: { name: string; size: string; qty: number; price: number }[]; updated_at: string }>("carts"))
      .filter((c) => c.updated_at <= cutoff && c.items?.length)
      .map((c) => ({ ...c, value: c.items.reduce((s, i) => s + i.price * i.qty, 0) }))
      .sort((a, b) => b.value - a.value);
  });

// ---------- tasks ----------
export type Task = { id: string; title: string; customer: string | null; customer_label: string; assignee: string; due: string; done: boolean; created_by: string; created_at: string };
export const listTasks = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "crm");
    const { listDocs } = await fs();
    return (await listDocs<Task>("crm_tasks")).sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));
  });
export const saveTask = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id?: string; title?: string; customer?: string | null; customer_label?: string; assignee?: string; due?: string; done?: boolean }) => ({
    id: d.id ? str(d.id, 60) : undefined, title: str(d.title, 200), customer: d.customer ? str(d.customer, 200) : null,
    customer_label: str(d.customer_label, 120), assignee: str(d.assignee, 120).toLowerCase(), due: str(d.due, 10), done: !!d.done,
  }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "crm");
    const { getDoc, setDoc, newId } = await fs();
    const before = data.id ? await getDoc<Task>("crm_tasks", data.id) : null;
    if (!before && !data.title) throw new Error("Give the task a title");
    const id = data.id ?? newId();
    const { id: _i, _updateTime, ...prev } = (before ?? {}) as Task & { _updateTime?: string };
    const doc = before
      ? { ...prev, done: data.done }
      : { title: data.title, customer: data.customer, customer_label: data.customer_label, assignee: data.assignee || context.user.email, due: data.due || now().slice(0, 10), done: false, created_by: context.user.email, created_at: now() };
    await setDoc("crm_tasks", id, doc);
    await audit(context.user, "crm_tasks", id, before ? "update" : "insert", before, doc);
    return true;
  });

// ---------- finance ----------
export const getFinance = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator(rangeInput)
  .handler(async ({ data: r, context }) => {
    await assertSection(context.user, "finance");
    const { listDocs } = await fs();
    const [orders, products, returns, tryons, live, settings] = await Promise.all([
      listDocs<Order>("orders"), catalog(), listDocs<ReturnDoc>("returns"), listDocs<{ created_at: string }>("tryons"),
      listDocs<{ created_at: string; max_seconds?: number }>("live_sessions"), readSettings(),
    ]);
    const cost = new Map(products.map((p) => [p.name, p.cost_price ?? 0]));
    const month = (iso: string) => iso.slice(0, 7);
    type Agg = { revenue: number; discount: number; cogs: number; gst: number; cgst: number; sgst: number; igst: number; refunds: number; ai: number; orders: number };
    const blank = (): Agg => ({ revenue: 0, discount: 0, cogs: 0, gst: 0, cgst: 0, sgst: 0, igst: 0, refunds: 0, ai: 0, orders: 0 });
    const total = blank();
    const months = new Map<string, Agg>(), days = new Map<string, Agg>();
    const bucket = (m: Map<string, Agg>, k: string) => m.get(k) ?? (m.set(k, blank()), m.get(k)!);
    const add = (iso: string, f: (a: Agg) => void) => { f(total); f(bucket(months, month(iso))); f(bucket(days, iso.slice(0, 10))); };
    for (const o of orders.filter((o) => isRevenue(o) || o.status === "returned")) {
      if (!inRange(o.created_at, r)) continue;
      add(o.created_at, (a) => {
        a.revenue += o.total; a.discount += o.discount ?? 0; a.orders += 1;
        for (const it of o.items ?? []) {
          const g = gstSplit(it.unit_price * it.qty, gstRate(it.unit_price), settings.state, o.address?.state ?? settings.state);
          a.gst += g.tax; a.cgst += g.cgst; a.sgst += g.sgst; a.igst += g.igst;
          a.cogs += (cost.get(it.product_name) ?? 0) * it.qty;
        }
      });
    }
    for (const x of returns.filter((x) => x.status === "refunded" && inRange(x.updated_at, r))) add(x.updated_at, (a) => { a.refunds += x.refund_amount; });
    for (const t of tryons.filter((t) => inRange(t.created_at, r))) add(t.created_at, (a) => { a.ai += settings.tryon_cost_inr; });
    for (const l of live.filter((t) => inRange(t.created_at, r))) add(l.created_at, (a) => { a.ai += Math.round(((l.max_seconds ?? 60) / 60) * settings.live_cost_per_min_inr); });
    const withPnl = (k: string, a: Agg) => ({ period: k, ...a, ...pnl({ revenue: a.revenue, cogs: a.cogs, refunds: a.refunds, aiSpend: a.ai, gst: a.gst }) });
    return {
      range: r, total: withPnl("total", total),
      monthly: [...months.entries()].sort().map(([k, a]) => withPnl(k, a)),
      daily: [...days.entries()].sort().reverse().map(([k, a]) => withPnl(k, a)),
      missingCost: products.filter((p) => !p.cost_price).length,
    };
  });

// ---------- global search ----------
export const adminSearch = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { q: string }) => ({ q: str(d.q, 80).toLowerCase() }))
  .handler(async ({ data, context }) => {
    const { rolesFor } = await import("./firebase-auth.server");
    const { canAccess } = await import("./roles");
    const roles = await rolesFor(context.user);
    if (!roles.length) throw new Error("Staff only");
    if (data.q.length < 2) return [];
    const out: { kind: string; label: string; sub: string; to: string; params?: Record<string, string> }[] = [];
    const { listDocs } = await fs();
    if (canAccess(roles, "orders"))
      for (const o of await listDocs<Order>("orders"))
        if ([o.id, o.email, o.address?.full_name, o.address?.phone].some((v) => (v ?? "").toLowerCase().includes(data.q)))
          out.push({ kind: "Order", label: `#${o.id.slice(0, 8).toUpperCase()}`, sub: `${o.email} · ${o.status}`, to: "/admin/orders/$id", params: { id: o.id } });
    if (canAccess(roles, "customers"))
      for (const c of await buildCustomers())
        if ([c.email, c.name, c.phone].some((v) => v.toLowerCase().includes(data.q)))
          out.push({ kind: "Customer", label: c.name || c.email, sub: c.email, to: "/admin/customers/$key", params: { key: c.key } });
    if (canAccess(roles, "products"))
      for (const p of await catalog())
        if ([p.name, p.sku].some((v) => v.toLowerCase().includes(data.q)))
          out.push({ kind: "Product", label: p.name, sub: p.sku, to: "/admin/products" });
    return out.slice(0, 30);
  });
