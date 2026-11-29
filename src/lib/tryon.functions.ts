import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireFirebaseAuth } from "./firebase-middleware";
import { tryOnImage } from "./images";
import { MAX_PHOTO_BYTES, normalizeLookIds, type TryOnRecord } from "./tryon";

type Result = { ok: true; record: TryOnRecord; image: string; remaining: number; limit: number } | { ok: false; error: string; remaining: number; limit: number };

export const getTryOnQuota = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    const { readTryOnQuota } = await import("./tryon-quota.server");
    return readTryOnQuota(context.user.uid);
  });

const DATA_URL = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

export const generateTryOn = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { productId?: string; productIds?: string[]; photo: string; garment?: string; lookName?: string }) => {
    const m = DATA_URL.exec(String(d.photo ?? ""));
    if (!m?.[2]) throw new Error("Please upload a JPG, PNG or WebP photo");
    if ((m[2].length * 3) / 4 > MAX_PHOTO_BYTES) throw new Error("That photo is too large — please use one under 4 MB");
    const ids = normalizeLookIds(d.productIds ?? [d.productId]);
    let garment: string | null = null;
    if (d.garment) {
      const g = DATA_URL.exec(String(d.garment));
      if (!g?.[2] || (g[2].length * 3) / 4 > MAX_PHOTO_BYTES) throw new Error("Couldn't prepare that look — please try again");
      garment = g[2];
    }
    return { ids, mime: `image/${m[1]}`, b64: m[2], garment, lookName: d.lookName ? String(d.lookName).slice(0, 80) : null };
  })
  .handler(async ({ data, context }): Promise<Result> => {
    const uid = context.user.uid;
    const fs = await import("./firestore.server");
    const { readTryOnQuota, reserveTryOn, releaseTryOn } = await import("./tryon-quota.server");
    const quota = await readTryOnQuota(uid);
    const exhausted = (limit: number): Result => ({ ok: false, error: limit === 0 ? "Photo try-ons are currently paused." : `You've used today's ${limit} try-ons — come back tomorrow.`, remaining: 0, limit });
    if (quota.remaining === 0) return exhausted(quota.limit);

    type P = { name: string; slug: string; image_key: string; tryon_enabled: boolean };
    const ps = await Promise.all(data.ids.map((id) => fs.getDoc<P>("products", id)));
    const isLook = data.ids.length > 1;
    const p = ps[0];
    const productId = data.ids[0];
    if (!p || !productId || ps.some((item) => !item) || (!isLook && !p.tryon_enabled))
      return { ok: false, error: "This piece isn't available for Try-On.", ...quota };

    const { toB64, fromB64, putObject } = await import("./storage.server");
    let productB64 = data.garment;
    if (!productB64) {
      const origin = new URL(getRequest().url).origin;
      const imgRes = await fetch(new URL(tryOnImage(p.image_key), origin));
      if (!imgRes.ok) return { ok: false, error: "We couldn't load this outfit's picture. Please try again.", ...quota };
      productB64 = toB64(new Uint8Array(await imgRes.arrayBuffer()));
    }

    const { virtualTryOn, TryOnError } = await import("./vertex.server");
    const reservation = await reserveTryOn(uid);
    if (!reservation.reserved) return exhausted(reservation.limit);
    let out;
    try {
      out = await virtualTryOn(data.b64, productB64);
    } catch (e) {
      await releaseTryOn(uid, reservation.key);
      if (e instanceof TryOnError) return { ok: false, error: e.message, ...await readTryOnQuota(uid) };
      throw e;
    }

    const id = fs.newId();
    try {
    await Promise.all([
      putObject(`tryons/${uid}/${id}/photo`, fromB64(data.b64), data.mime),
      putObject(`tryons/${uid}/${id}/result`, fromB64(out.b64), out.mime),
    ]);
    const record: TryOnRecord = {
      id, productId, productSlug: p.slug, productName: isLook ? (data.lookName ?? `${p.name} look`) : p.name,
      productIds: data.ids, ...(isLook && data.lookName ? { lookName: data.lookName } : {}), created_at: new Date().toISOString(),
    };
    await fs.setDoc("tryons", id, { ...record, uid });
    return { ok: true, record, image: `data:${out.mime};base64,${out.b64}`, ...await readTryOnQuota(uid) };
    } catch (error) {
      await releaseTryOn(uid, reservation.key);
      throw error;
    }
  });

export const listMyTryOns = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }): Promise<TryOnRecord[]> => {
    const { listDocs } = await import("./firestore.server");
    return (await listDocs<TryOnRecord & { uid: string }>("tryons"))
      .filter((t) => t.uid === context.user.uid)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ id, productId, productSlug, productName, created_at }) => ({ id, productId, productSlug, productName, created_at }));
  });

async function ownTryOn(uid: string, id: string) {
  const { getDoc } = await import("./firestore.server");
  const t = await getDoc<{ uid: string }>("tryons", id);
  if (!t || t.uid !== uid) throw new Error("Try-on not found");
  return t;
}

export const getTryOnImage = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string; which: "photo" | "result" }) => ({ id: String(d.id), which: d.which === "photo" ? "photo" : "result" }))
  .handler(async ({ data, context }) => {
    await ownTryOn(context.user.uid, data.id);
    const { getObject } = await import("./storage.server");
    const o = await getObject(`tryons/${context.user.uid}/${data.id}/${data.which}`);
    return o ? `data:${o.mime};base64,${o.b64}` : null;
  });

export const deleteTryOn = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data, context }) => {
    const uid = context.user.uid;
    await ownTryOn(uid, data.id);
    const { deleteObject } = await import("./storage.server");
    const { deleteDoc } = await import("./firestore.server");
    await Promise.all([deleteObject(`tryons/${uid}/${data.id}/photo`), deleteObject(`tryons/${uid}/${data.id}/result`)]);
    await deleteDoc("tryons", data.id);
    return true;
  });
