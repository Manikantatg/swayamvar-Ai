import { createServerFn } from "@tanstack/react-start";
import { assertSection, requireFirebaseAuth } from "./firebase-middleware";
import { canEditProducts, ORDER_STATUSES, type AppRole } from "./roles";
import type { FirebaseUser } from "./firebase-auth.server";
import type { Coupon, Order, ProductWithVariants, Variant } from "./types";

const ROLES: AppRole[] = ["super_admin", "store_manager", "inventory_manager", "order_manager", "marketing_manager", "content_manager", "finance_manager", "support_agent"];

const fs = () => import("./firestore.server");

export async function audit(user: FirebaseUser, entity: string, entity_id: string, action: string, before: unknown, after: unknown) {
  const { setDoc, newId } = await fs();
  await setDoc("audit_log", newId(), {
    entity, entity_id, action, actor_id: user.uid, actor_email: user.email,
    before: before ?? null, after: after ?? null, created_at: new Date().toISOString(),
  });
}

async function catalog() {
  const { loadCatalog } = await import("./catalog.functions");
  return loadCatalog();
}

// ---------- dashboard ----------
export const getKpis = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    const { rolesFor } = await import("./firebase-auth.server");
    const roles = await rolesFor(context.user);
    const { canAccess } = await import("./roles");
    if (!canAccess(roles, "dashboard") && !canAccess(roles, "stock")) throw new Error("Your role doesn't include this section");
    const { listDocs } = await fs();
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const [orders, products, tryons] = await Promise.all([
      listDocs<Order>("orders"),
      catalog(),
      listDocs<{ id: string; created_at: string }>("tryons"),
    ]);
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    const tryonsWeek = tryons.filter((t) => t.created_at >= weekAgo).length;
    const recent = orders.filter((o) => o.created_at >= since);
    const paid = recent.filter((o) => !["cancelled", "pending"].includes(o.status));
    const revenue = paid.reduce((s, o) => s + o.total, 0);
    const days = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10);
      return { day: d.slice(5), revenue: paid.filter((o) => o.created_at.slice(0, 10) === d).reduce((s, o) => s + o.total, 0) };
    });
    const top = new Map<string, number>();
    for (const o of orders) for (const it of o.items ?? []) top.set(it.product_name, (top.get(it.product_name) ?? 0) + it.qty);
    const low = products
      .flatMap((p) => p.variants.filter((v) => v.stock <= 3).map((v) => ({ ...v, productName: p.name })))
      .sort((a, b) => a.stock - b.stock);
    return {
      revenue, orders: recent.length, aov: paid.length ? Math.round(revenue / paid.length) : 0, days,
      top: [...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5), low, tryonsWeek,
    };
  });

// ---------- products ----------
export const adminListProducts = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "products");
    return (await catalog()).reverse();
  });

type ProductInput = Omit<ProductWithVariants, "variants" | "created_at" | "id"> & { id?: string | undefined };

export const saveProduct = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((p: { [K in keyof ProductInput]?: ProductInput[K] | undefined }): ProductInput => {
    const name = String(p.name ?? "").trim().slice(0, 140);
    const price = Math.round(Number(p.price));
    if (!name || !p.sku || !price || price < 0 || !p.colour || !p.fabric) throw new Error("Name, SKU, price, colour and fabric are required");
    const sale = p.sale_price ? Math.round(Number(p.sale_price)) : null;
    if (sale !== null && (sale <= 0 || sale >= price)) throw new Error("Sale price must be below the full price");
    return {
      id: p.id ? String(p.id) : undefined,
      name, sku: String(p.sku).trim().toUpperCase().slice(0, 40), category: String(p.category ?? "Sherwani"),
      collection: p.collection ?? null, occasion: (p.occasion ?? []).map(String).slice(0, 8),
      colour: String(p.colour).slice(0, 40), fabric: String(p.fabric).slice(0, 80), price, sale_price: sale,
      image_key: String(p.image_key ?? "sherwani-maroon"), description: String(p.description ?? "").slice(0, 2000),
      craft: String(p.craft ?? "").slice(0, 1000), care: String(p.care ?? "").slice(0, 1000),
      is_new: !!p.is_new, is_bestseller: !!p.is_bestseller, tryon_enabled: !!p.tryon_enabled,
      slug: (p.slug || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120),
    };
  })
  .handler(async ({ data, context }) => {
    const roles = await assertSection(context.user, "products");
    if (!canEditProducts(roles)) throw new Error("Your role can change stock only");
    const all = await catalog();
    if (all.some((p) => p.slug === data.slug && p.id !== data.id)) throw new Error("Another product already uses that name");
    if (all.some((p) => p.sku === data.sku && p.id !== data.id)) throw new Error("Another product already uses that SKU");
    const { getDoc, setDocIfUnchanged, newId } = await fs();
    const id = data.id ?? newId();
    const before = data.id ? await getDoc<ProductWithVariants>("products", id) : null;
    if (data.id && !before) throw new Error("That product no longer exists");
    const { _updateTime, id: _i, ...prev } = (before ?? {}) as ProductWithVariants & { _updateTime?: string };
    const next = { ...prev, ...data, id, variants: before?.variants ?? [], created_at: before?.created_at ?? new Date().toISOString() };
    await setDocIfUnchanged("products", id, next, _updateTime);
    await audit(context.user, "products", id, before ? "update" : "insert", before, next);
    return next as ProductWithVariants;
  });

export const addVariant = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { productId: string; size: string }) => ({
    productId: String(d.productId),
    size: String(d.size).trim().toUpperCase().slice(0, 12),
  }))
  .handler(async ({ data, context }) => {
    const roles = await assertSection(context.user, "products");
    if (!canEditProducts(roles)) throw new Error("Your role can change stock only");
    if (!data.size) throw new Error("Enter a size");
    const { getDoc, setDocIfUnchanged, newId } = await fs();
    const p = await getDoc<ProductWithVariants>("products", data.productId);
    if (!p) throw new Error("That product no longer exists");
    if (p.variants.some((v) => v.size === data.size)) throw new Error(`Size ${data.size} already exists`);
    const v: Variant = { id: newId(), size: data.size, sku: `${p.sku}-${data.size}`, stock: 0 };
    const { _updateTime, ...rest } = p;
    await setDocIfUnchanged("products", p.id, { ...rest, variants: [...p.variants, v] }, _updateTime);
    await audit(context.user, "variants", v.id, "insert", null, v);
    return v;
  });

// ---------- stock ----------
export const listStock = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "stock");
    const { listDocs } = await fs();
    const products = await catalog();
    const variants = products
      .flatMap((p) => p.variants.map((v) => ({ ...v, productId: p.id, productName: p.name })))
      .sort((a, b) => a.sku.localeCompare(b.sku));
    type Move = { id: string; created_at: string; sku: string; product_name: string; kind: string; delta: number; reason: string | null };
    const moves = (await listDocs<Move>("stock_movements"))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 100);
    return { variants, moves };
  });

const KINDS = ["restock", "return", "sale", "adjustment"] as const;

export const recordStockMovement = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { productId: string; variantId: string; kind: string; delta: number; reason?: string }) => {
    if (!KINDS.includes(d.kind as (typeof KINDS)[number])) throw new Error("Unknown movement type");
    const delta = Math.trunc(Number(d.delta));
    if (!delta || Math.abs(delta) > 10000) throw new Error("Quantity can't be zero");
    return { productId: String(d.productId), variantId: String(d.variantId), kind: d.kind, delta, reason: String(d.reason ?? "").slice(0, 200) };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "stock");
    const { getDoc, setDocIfUnchanged, setDoc, newId } = await fs();
    // Retry on concurrent edits so two staff never overwrite each other's stock change.
    for (let attempt = 0; attempt < 3; attempt++) {
      const p = await getDoc<ProductWithVariants>("products", data.productId);
      const v = p?.variants.find((x) => x.id === data.variantId);
      if (!p || !v) throw new Error("That SKU no longer exists");
      const stock = v.stock + data.delta;
      if (stock < 0) throw new Error("Stock can't go below zero");
      const { _updateTime, ...rest } = p;
      try {
        await setDocIfUnchanged("products", p.id, { ...rest, variants: p.variants.map((x) => (x.id === v.id ? { ...x, stock } : x)) }, _updateTime);
      } catch (e) {
        if ((e as { status?: number }).status === 400 || (e as { status?: number }).status === 409) continue;
        throw e;
      }
      const move = {
        variant_id: v.id, sku: v.sku, size: v.size, product_name: p.name, kind: data.kind, delta: data.delta,
        before: v.stock, after: stock, reason: data.reason || null, actor_id: context.user.uid, actor_email: context.user.email,
        created_at: new Date().toISOString(),
      };
      const id = newId();
      await setDoc("stock_movements", id, move);
      await audit(context.user, "stock_movements", id, "insert", null, move);
      return { sku: v.sku, before: v.stock, after: stock };
    }
    throw new Error("Stock was being changed by someone else — please try again");
  });

// ---------- orders ----------
export const adminListOrders = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { status?: string }) => ({ status: d.status ? String(d.status) : "" }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "orders");
    const { listDocs } = await fs();
    return (await listDocs<Order>("orders"))
      .filter((o) => !data.status || o.status === data.status)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 200);
  });

export const setOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string; status: string }) => {
    if (!(ORDER_STATUSES as readonly string[]).includes(d.status)) throw new Error("Unknown status");
    return { id: String(d.id), status: d.status };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "orders");
    const { getDoc, setDoc } = await fs();
    const o = await getDoc<Order>("orders", data.id);
    if (!o) throw new Error("Order not found");
    const { _updateTime, ...rest } = o;
    await setDoc("orders", o.id, { ...rest, status: data.status });
    await audit(context.user, "orders", o.id, "update", { status: o.status }, { status: data.status });
    return true;
  });

// ---------- coupons ----------
export const adminListCoupons = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "coupons");
    const { listDocs } = await fs();
    return (await listDocs<Coupon & { id: string }>("coupons")).sort((a, b) => a.code.localeCompare(b.code));
  });

export const saveCoupon = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: Coupon) => {
    const code = String(d.code ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Error("Use 3–20 letters or numbers");
    const percent_off = Math.round(Number(d.percent_off));
    if (!(percent_off >= 1 && percent_off <= 90)) throw new Error("Discount must be 1–90%");
    return { code, percent_off, min_subtotal: Math.max(0, Math.round(Number(d.min_subtotal) || 0)), active: d.active !== false };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "coupons");
    const { getDoc, setDoc } = await fs();
    const before = await getDoc<Coupon>("coupons", data.code);
    await setDoc("coupons", data.code, data);
    await audit(context.user, "coupons", data.code, before ? "update" : "insert", before, data);
    return true;
  });

// ---------- homepage content ----------
export const saveSiteContent = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { announcement: Record<string, string>; hero: Record<string, string> }) => {
    const clean = (o: Record<string, string>) =>
      Object.fromEntries(Object.entries(o ?? {}).slice(0, 10).map(([k, v]) => [k.slice(0, 30), String(v).slice(0, 200)]));
    return { announcement: clean(d.announcement), hero: clean(d.hero) };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "content");
    const { setDoc } = await fs();
    const at = new Date().toISOString();
    for (const key of ["announcement", "hero"] as const) {
      await setDoc("site_content", key, { value: data[key], updated_at: at, updated_by: context.user.uid });
    }
    await audit(context.user, "site_content", "homepage", "update", null, data);
    return true;
  });

// ---------- staff ----------
export const listStaff = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "staff");
    const { listDocs, lookupUsers } = await fs();
    const rows = await listDocs<{ id: string; roles?: AppRole[] }>("user_roles");
    const ids = rows.map((r) => r.id);
    const users = ids.length ? await lookupUsers({ localId: ids }) : [];
    const email = new Map(users.map((u) => [u.localId, u.email ?? ""]));
    return rows.flatMap((r) =>
      (r.roles ?? []).map((role) => ({ id: `${r.id}:${role}`, user_id: r.id, role, email: email.get(r.id) ?? "unknown" })),
    );
  });

export const addStaff = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { email: string; role: AppRole }) => {
    if (!ROLES.includes(d.role)) throw new Error("Unknown role");
    return { email: String(d.email).trim().toLowerCase().slice(0, 200), role: d.role };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "staff");
    const { lookupUsers, getDoc, setDoc } = await fs();
    const [u] = await lookupUsers({ email: [data.email] });
    if (!u) return { ok: false, error: "No account with that email — ask them to sign up first." };
    const cur = (await getDoc<{ roles?: AppRole[] }>("user_roles", u.localId))?.roles ?? [];
    if (cur.includes(data.role)) return { ok: false, error: "They already have that role." };
    await setDoc("user_roles", u.localId, { roles: [...cur, data.role] });
    await audit(context.user, "user_roles", u.localId, "update", { roles: cur }, { roles: [...cur, data.role] });
    return { ok: true, error: null };
  });

export const removeStaff = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { userId: string; role: AppRole }) => ({ userId: String(d.userId), role: d.role }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "staff");
    if (data.userId === context.user.uid && data.role === "super_admin") throw new Error("You can't remove your own Super Admin role");
    const { getDoc, setDoc } = await fs();
    const cur = (await getDoc<{ roles?: AppRole[] }>("user_roles", data.userId))?.roles ?? [];
    const next = cur.filter((r) => r !== data.role);
    await setDoc("user_roles", data.userId, { roles: next });
    await audit(context.user, "user_roles", data.userId, "update", { roles: cur }, { roles: next });
    return true;
  });

// ---------- audit ----------
export const listAudit = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "audit");
    const { listDocs } = await fs();
    type Row = { id: string; created_at: string; entity: string; action: string; actor_email?: string; before: unknown; after: unknown; entity_id: string };
    return (await listDocs<Row>("audit_log"))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 200)
      .map(({ before, after, ...r }) => ({ ...r, actor_email: r.actor_email ?? "", detail: JSON.stringify({ before, after }, null, 2) }));
  });
