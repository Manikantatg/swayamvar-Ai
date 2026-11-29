import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

export type SiteContent = {
  announcement: { text: string };
  hero: { eyebrow: string; headline: string; highlight: string; cta: string; occasion: string };
};

export const DEFAULT_CONTENT: SiteContent = {
  announcement: { text: "Complimentary shipping above ₹10,000 · Code SWAYAM10 for 10% off" },
  hero: { eyebrow: "The Wedding Edit · 2026", headline: "Dressed for the", highlight: "vow", cta: "Explore the Wedding Edit", occasion: "Wedding" },
};

export const getSiteContent = createServerFn({ method: "GET" }).handler(async (): Promise<SiteContent> => {
  const out = structuredClone(DEFAULT_CONTENT) as unknown as Record<string, Record<string, string>>;
  try {
    const { listDocs } = await import("./firestore.server");
    for (const r of await listDocs<{ id: string; value?: Record<string, string> }>("site_content")) {
      const t = out[r.id];
      if (t && r.value && typeof r.value === "object") Object.assign(t, r.value);
    }
  } catch (e) {
    console.error("site content unavailable, using defaults", e);
  }
  return out as unknown as SiteContent;
});

export const contentQuery = queryOptions({ queryKey: ["site-content"], queryFn: () => getSiteContent(), staleTime: 60_000 });
