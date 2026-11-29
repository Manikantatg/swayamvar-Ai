import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { SlidersHorizontal, X, ScanFace, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { TryOnStudio } from "@/components/TryOnStudio";
import { productsQuery } from "@/lib/queries";
import { ProductCard } from "@/components/ProductCard";

type Search = {
  tryon?: boolean | undefined;
  occasion?: string | undefined;
  category?: string | undefined;
  colour?: string | undefined;
  fabric?: string | undefined;
  size?: string | undefined;
  q?: string | undefined;
  max?: number | undefined;
  instock?: boolean | undefined;
  sort?: "new" | "price-asc" | "price-desc" | undefined;
};

export const Route = createFileRoute("/shop")({
  validateSearch: (raw: Record<string, unknown>): Search => {
    const s = raw as Partial<Record<keyof Search, unknown>>;
    return {
    tryon: s.tryon === true || s.tryon === "true" ? true : undefined,
    occasion: typeof s.occasion === "string" ? s.occasion : undefined,
    category: typeof s.category === "string" ? s.category : undefined,
    colour: typeof s.colour === "string" ? s.colour : undefined,
    fabric: typeof s.fabric === "string" ? s.fabric : undefined,
    size: typeof s.size === "string" ? s.size : undefined,
    q: typeof s.q === "string" ? s.q : undefined,
    max: s.max ? Number(s.max) || undefined : undefined,
    instock: s.instock === true || s.instock === "true" ? true : undefined,
    sort: s.sort === "new" || s.sort === "price-asc" || s.sort === "price-desc" ? s.sort : undefined,
    };
  },
  head: () => ({
    meta: [
      { title: "Shop Men's Ethnic Wear — Swayamvar" },
      { name: "description", content: "Browse sherwanis, kurta sets, bandhgalas, indo-westerns and accessories by occasion, colour, fabric and size." },
      { property: "og:title", content: "Shop Men's Ethnic Wear — Swayamvar" },
      { property: "og:description", content: "Sherwanis, kurta sets, bandhgalas and more, filtered for your occasion." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery),
  component: Shop,
});

const price = (p: { price: number; sale_price: number | null }) => p.sale_price ?? p.price;

function Shop() {
  const { data } = useSuspenseQuery(productsQuery);
  const s = Route.useSearch();
  const navigate = useNavigate({ from: "/shop" });
  const [sheet, setSheet] = useState(false);
  const [trying, setTrying] = useState(false);
  useEffect(() => { if (s.tryon) setTrying(true); }, [s.tryon]);
  const tryReady = data.filter((p) => p.tryon_enabled);

  const facets = useMemo(() => {
    const uniq = (a: string[]) => [...new Set(a)].sort();
    return {
      occasion: uniq(data.flatMap((p) => p.occasion)),
      category: uniq(data.map((p) => p.category)),
      colour: uniq(data.map((p) => p.colour)),
      fabric: uniq(data.map((p) => p.fabric)),
      size: ["S", "M", "L", "XL", "XXL", "One Size"],
    };
  }, [data]);

  const list = useMemo(() => {
    const q = s.q?.toLowerCase().trim();
    let r = data.filter(
      (p) =>
        (!s.occasion || p.occasion.includes(s.occasion)) &&
        (!s.category || p.category === s.category) &&
        (!s.colour || p.colour === s.colour) &&
        (!s.fabric || p.fabric === s.fabric) &&
        (!s.max || price(p) <= s.max) &&
        (!s.size || p.variants.some((v) => v.size === s.size && (!s.instock || v.stock > 0))) &&
        (!s.instock || p.variants.some((v) => v.stock > 0)) &&
        (!q || [p.name, p.sku, p.colour, p.category, p.fabric, ...p.occasion].join(" ").toLowerCase().includes(q)),
    );
    if (s.sort === "price-asc") r = [...r].sort((a, b) => price(a) - price(b));
    if (s.sort === "price-desc") r = [...r].sort((a, b) => price(b) - price(a));
    if (s.sort === "new") r = [...r].sort((a, b) => Number(b.is_new) - Number(a.is_new));
    return r;
  }, [data, s]);

  const set = (patch: Partial<Search>) => navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false });
  const active = (["occasion", "category", "colour", "fabric", "size"] as const).filter((k) => s[k]);
  const title = s.q ? `“${s.q}”` : s.occasion ?? s.category ?? "The Collection";

  const Filters = (
    <div className="space-y-8">
      {(["occasion", "category", "colour", "fabric", "size"] as const).map((k) => (
        <fieldset key={k}>
          <legend className="eyebrow mb-3 text-muted-foreground">{k}</legend>
          <div className="flex flex-wrap gap-2">
            {facets[k].map((v) => {
              const on = s[k] === v;
              return (
                <button
                  key={v}
                  onClick={() => set({ [k]: on ? undefined : v })}
                  aria-pressed={on}
                  className={`border px-3 py-1.5 text-xs transition-all duration-300 ${on ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground"}`}
                >
                  {v}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <fieldset>
        <legend className="eyebrow mb-3 text-muted-foreground">Max price</legend>
        <div className="flex flex-wrap gap-2">
          {[15000, 30000, 60000, 100000].map((m) => (
            <button key={m} onClick={() => set({ max: s.max === m ? undefined : m })} aria-pressed={s.max === m}
              className={`border px-3 py-1.5 text-xs transition-all ${s.max === m ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground"}`}>
              Under ₹{(m / 1000).toFixed(0)}k
            </button>
          ))}
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" checked={!!s.instock} onChange={(e) => set({ instock: e.target.checked || undefined })} className="h-4 w-4 accent-primary" />
        In stock only
      </label>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-6 py-12 md:px-8 md:py-16">
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="vault-section mb-10 px-6 py-12 text-center md:py-16">
        <div className="relative">
          <p className="ornament eyebrow"><span>The house of Swayamvar</span></p>
          <h1 className="mt-4 text-5xl md:text-7xl">{title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">{list.length} pieces · handcrafted for celebration</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {(["Sherwani", "Bandhgala", "Kurta Set", "Indo-Western"] as const).map((c) => <Link key={c} to="/shop" search={{ category: c }} className={`border px-4 py-1.5 text-xs transition-colors ${s.category === c ? "border-gold bg-gold text-gold-foreground" : "border-gold/50 hover:bg-gold/15"}`}>{c}</Link>)}
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><Button asChild variant="outline" className="rounded-none border-gold/60 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/style-me"><Sparkles /> Personal stylist</Link></Button><Button variant="gold" onClick={() => setTrying(true)}><ScanFace /> Virtual fitting room</Button></div>
        </div>
      </motion.header>

      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-y py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setSheet(true)} className="flex items-center gap-2 text-sm font-semibold md:hidden">
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </button>
          {active.map((k) => (
            <button key={k} onClick={() => set({ [k]: undefined })} className="flex items-center gap-1 bg-muted px-2.5 py-1 text-xs">
              {s[k]} <X className="h-3 w-3" />
            </button>
          ))}
          {(active.length > 0 || s.q || s.max || s.instock) && (
            <Link to="/shop" className="link-lux text-xs text-muted-foreground">Clear all</Link>
          )}
        </div>
        <select value={s.sort ?? ""} onChange={(e) => set({ sort: (e.target.value || undefined) as Search["sort"] })} className="bg-transparent text-sm" aria-label="Sort">
          <option value="">Featured</option>
          <option value="new">Newest</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
        </select>
      </div>

      <div className="grid gap-10 md:grid-cols-[220px_1fr]">
        <aside className="hidden md:block">{Filters}</aside>
        <div>
          {list.length === 0 ? (
            <div className="py-24 text-center">
              <p className="font-display text-3xl">Nothing matches just yet</p>
              <p className="mt-2 text-sm text-muted-foreground">Try removing a filter or browse the full collection.</p>
              <Link to="/shop" className="mt-6 inline-block bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">See everything</Link>
            </div>
          ) : (
            <motion.div layout className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6">
              {list.map((p, i) => (
                <ProductCard key={p.id} p={p} index={i} />
              ))}
            </motion.div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {trying && <TryOnStudio {...(tryReady[0] ? { product: tryReady[0] } : {})} products={tryReady} onClose={() => { setTrying(false); if (s.tryon) void set({ tryon: undefined }); }} />}
        {sheet && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(false)} />
            <motion.div
              className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-xl bg-background p-6"
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mx-auto mb-6 h-1 w-10 rounded-full bg-border" />
              {Filters}
              <button onClick={() => setSheet(false)} className="mt-8 w-full bg-primary py-4 text-sm font-semibold text-primary-foreground">
                Show {list.length} pieces
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
