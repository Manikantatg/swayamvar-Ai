import { createServerFn } from "@tanstack/react-start";
import { requireFirebaseAuth } from "./firebase-middleware";
import { clampRating, type Review } from "./reviews";

const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const FITS = ["true", "slim", "relaxed", ""] as const;

/** Public: a product's reviews, newest first. Only display fields leave the server (no uid). */
export const listReviews = createServerFn({ method: "GET" })
  .inputValidator((d: { productId: string }) => ({ productId: str(d.productId, 60) }))
  .handler(async ({ data }) => {
    const { listDocs } = await import("./firestore.server");
    return (await listDocs<Review>("reviews"))
      .filter((r) => r.productId === data.productId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map(({ uid: _uid, ...r }) => ({ ...r, uid: "" }));
  });

/** Any signed-in shopper may review; one review per shopper per product (writing again updates it). */
export const saveReview = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { productId: string; rating: number; title: string; body: string; fit?: string; name?: string }) => {
    const body = str(d.body, 1500);
    if (body.length < 10) throw new Error("Please write at least a sentence about the piece");
    return { productId: str(d.productId, 60), rating: clampRating(d.rating), title: str(d.title, 80), body, fit: (FITS as readonly string[]).includes(d.fit ?? "") ? (d.fit as Review["fit"]) : "", name: str(d.name, 40) };
  })
  .handler(async ({ data, context }) => {
    const { getDoc, setDoc } = await import("./firestore.server");
    if (!(await getDoc("products", data.productId))) throw new Error("That piece no longer exists");
    const id = `${data.productId}_${context.user.uid}`;
    const name = data.name || context.user.name || context.user.email.split("@")[0] || "Swayamvar shopper";
    await setDoc("reviews", id, { ...data, name, uid: context.user.uid, created_at: new Date().toISOString() });
    return true;
  });
