import { createServerFn } from "@tanstack/react-start";
import { assertSection, requireFirebaseAuth } from "./firebase-middleware";
import { summarize, type Review } from "./reviews";

/** Ads connection status plus the store's own shopper signals for the marketing desk. */
export const getMarketingOverview = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "marketing");
    const { listDocs } = await import("./firestore.server");
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const [events, reviews, calls] = await Promise.all([
      listDocs<{ type: string; created_at: string }>("events"),
      listDocs<Review>("reviews"),
      listDocs<{ status: string; created_at: string }>("calls"),
    ]);
    const recent = events.filter((e) => e.created_at >= since);
    const count = (t: string) => recent.filter((e) => e.type === t).length;
    return {
      ads: {
        google: !!process.env["GOOGLE_ADS_CUSTOMER_ID"],
        meta: !!process.env["META_AD_ACCOUNT_ID"],
      },
      funnel: { views: count("view"), addToBag: count("add_to_bag"), checkout: count("checkout"), tryon: count("tryon") },
      reviews: summarize(reviews),
      calls: calls.filter((c) => c.created_at >= since && c.status === "placed").length,
    };
  });
