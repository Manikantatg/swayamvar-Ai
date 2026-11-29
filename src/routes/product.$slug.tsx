import { trackEvent } from "@/lib/erp.functions";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Loader2, Ruler, Sparkles, Truck, RotateCcw } from "lucide-react";
import { HeartButton } from "@/components/HeartButton";
import { flyToBag } from "@/lib/fly-to-bag";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { productQuery, productsQuery } from "@/lib/queries";
import { productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";
import { useCart } from "@/lib/cart";
import { ProductCard } from "@/components/ProductCard";
import { Reveal } from "@/components/Reveal";
import { toast } from "sonner";
import { TryOnStudio } from "@/components/TryOnStudio";
import { ProductReviews, reviewsQuery } from "@/components/ProductReviews";
import { productJsonLd } from "@/lib/reviews";

export const Route = createFileRoute("/product/$slug")({
  validateSearch: (s: Record<string, unknown>): { tryon?: boolean } => (s['tryon'] ? { tryon: true } : {}),
  loader: async ({ context, params }) => {
    const p = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (!p) throw notFound();
    const [, reviews] = await Promise.all([
      context.queryClient.ensureQueryData(productsQuery),
      context.queryClient.ensureQueryData(reviewsQuery(p.id)).catch(() => []),
    ]);
    const ld = productJsonLd(
      { name: p.name, description: p.description, sku: p.sku, price: p.sale_price ?? p.price, inStock: p.variants.some((v) => v.stock > 0), url: `https://fabricplanet.doutly.in/product/${p.slug}` },
      reviews,
    );
    return { name: p.name, description: p.description, ld };
  },
  head: ({ loaderData }) => ({
    scripts: loaderData ? [{ type: "application/ld+json", children: JSON.stringify(loaderData.ld) }] : [],
    meta: loaderData
      ? [
          { title: `${loaderData.name} — Swayamvar` },
          { name: "description", content: loaderData.description },
          { property: "og:title", content: `${loaderData.name} — Swayamvar` },
          { property: "og:description", content: loaderData.description },
          { property: "og:type", content: "product" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Unavailable — Swayamvar" }, { name: "description", content: "This Swayamvar piece is unavailable." }, { property: "og:title", content: "Unavailable — Swayamvar" }, { property: "og:description", content: "This Swayamvar piece is unavailable." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }],
  }),
  component: ProductPage,
});

function deliveryWindow() {
  const d = (n: number) => {
    const x = new Date();
    x.setDate(x.getDate() + n);
    return x.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };
  return `${d(5)} – ${d(8)}`;
}

function ProductPage() {
  const { slug } = Route.useParams();
  const { data: p } = useSuspenseQuery(productQuery(slug));
  const { data: all } = useSuspenseQuery(productsQuery);
  useEffect(() => {
    if (p) void trackEvent({ data: { type: "view", productId: p.id } }).catch(() => {});
  }, [p?.id]);
  const { add, setOpen } = useCart();
  const [size, setSize] = useState<string | null>(null);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [guide, setGuide] = useState(false);
  const [tab, setTab] = useState<"details" | "craft" | "care">("details");
  const [addState, setAddState] = useState<"idle" | "adding" | "added">("idle");
  const [tryOn, setTryOn] = useState(!!Route.useSearch().tryon);
  const [shake, setShake] = useState(0);
  const galleryRef = useRef<HTMLDivElement>(null);

  const variants = useMemo(() => {
    const order = ["S", "M", "L", "XL", "XXL", "One Size"];
    return [...(p?.variants ?? [])].sort((a, b) => order.indexOf(a.size) - order.indexOf(b.size));
  }, [p]);

  const { completeLook, similar } = useMemo(() => {
    if (!p) return { completeLook: [], similar: [] };
    const others = all.filter((x) => x.id !== p.id && x.variants.some((v) => v.stock > 0));
    const shareOcc = (x: typeof p) => x.occasion.some((o) => p.occasion.includes(o));
    return {
      completeLook: others.filter((x) => (p.category === "Accessories" ? x.category !== "Accessories" : x.category === "Accessories") && shareOcc(x)).slice(0, 4),
      similar: others.filter((x) => x.category === p.category).slice(0, 4),
    };
  }, [p, all]);

  if (!p) return null;
  const selected = variants.find((v) => v.size === size);
  const singleSize = variants.length === 1;
  const chosen = singleSize ? variants[0] : selected;
  const unit = p.sale_price ?? p.price;
  const allOut = variants.every((v) => v.stock <= 0);

  const onAdd = () => {
    if (!chosen) { setShake((n) => n + 1); toast("Please choose a size"); return; }
    if (chosen.stock <= 0) { toast.error("That size is sold out"); return; }
    if (addState === "adding") return;
    setAddState("adding");
    flyToBag(productImage(p.image_key), galleryRef.current);
    setTimeout(() => {
      add({ variantId: chosen.id, productSlug: p.slug, name: p.name, size: chosen.size, imageKey: p.image_key, unitPrice: unit, qty: 1 }, { silent: true });
      setAddState("added");
      toast.success(`${p.name} added to your bag`, { description: `Size ${chosen.size}`, action: { label: "View bag", onClick: () => setOpen(true) } });
      setTimeout(() => setAddState("idle"), 1600);
    }, 450);
  };

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="pb-28 md:pb-0">
      <nav className="mx-auto max-w-7xl px-6 pt-6 text-xs text-muted-foreground md:px-8">
        <Link to="/shop" className="link-lux">Shop</Link> / <Link to="/shop" search={{ category: p.category }} className="link-lux">{p.category}</Link> / <span className="text-foreground">{p.name}</span>
      </nav>
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-8 md:grid-cols-2 md:gap-16 md:px-8">
        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}>
          <div
            ref={galleryRef}
            className="relative aspect-[3/4] cursor-zoom-in overflow-hidden bg-muted"
            onMouseMove={onMove}
            onMouseLeave={() => setZoom(null)}
          >
            <img
              src={productImage(p.image_key)}
              alt={p.name}
              width={768}
              height={1024}
              className="h-full w-full object-cover transition-transform duration-300"
              style={zoom ? { transform: "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
            />
            {p.tryon_enabled && (
              <span className="absolute left-4 top-4 flex items-center gap-1.5 bg-background/90 px-3 py-1.5 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-gold" /> AI Try-On ready
              </span>
            )}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.15 }} className="md:sticky md:top-28 md:self-start">
          <p className="eyebrow text-gold">{p.collection}</p>
          <h1 className="mt-2 text-4xl leading-tight md:text-5xl">{p.name}</h1>
          <p className="mt-1 text-xs text-muted-foreground">SKU {p.sku}</p>
          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-2xl font-semibold">{p.price > 0 ? formatINR(unit) : "Price coming soon"}</span>
            {p.sale_price && (
              <>
                <span className="text-muted-foreground line-through">{formatINR(p.price)}</span>
                <span className="text-sm font-semibold text-primary">{Math.round((1 - p.sale_price / p.price) * 100)}% off</span>
              </>
            )}
          </div>
          {p.price > 0 && <p className="mt-1 text-xs text-muted-foreground">Inclusive of all taxes</p>}
          <div className="gold-rule my-6 w-16" />

          {!singleSize && (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <p className="eyebrow">Size</p>
                <button onClick={() => setGuide(true)} className="link-lux flex items-center gap-1 text-xs"><Ruler className="h-3.5 w-3.5" /> Size guide</button>
              </div>
              <motion.div key={shake} animate={shake ? { x: [0, -8, 8, -6, 6, 0] } : { x: 0 }} transition={{ duration: 0.45 }} className={`flex flex-wrap gap-2 ${shake && !size ? "rounded outline outline-1 outline-offset-4 outline-primary/40" : ""}`}>
                {variants.map((v) => {
                  const out = v.stock <= 0;
                  return (
                    <button
                      key={v.id}
                      disabled={out}
                      onClick={() => setSize(v.size)}
                      aria-pressed={size === v.size}
                      className={`relative h-12 min-w-14 border px-3 text-sm transition-all duration-300 ${size === v.size ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground"} ${out ? "cursor-not-allowed text-muted-foreground line-through opacity-50" : ""}`}
                    >
                      {v.size}
                      {out && <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap text-[0.55rem] no-underline">Sold out</span>}
                    </button>
                  );
                })}
              </motion.div>
              <AnimatePresence mode="wait">
                {selected && (
                  <motion.p key={selected.id} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`mt-3 text-xs ${selected.stock <= 5 ? "text-primary" : "text-muted-foreground"}`}>
                    {selected.stock <= 5 ? `Only ${selected.stock} left in ${selected.size}` : "In stock — ready to ship"}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          )}

          <div className="mt-8 hidden gap-3 md:flex">
            <button onClick={onAdd} disabled={allOut} className="flex-1 bg-primary py-4 text-sm font-semibold tracking-wide text-primary-foreground transition-all hover:opacity-90 active:scale-[0.99] disabled:opacity-50">
              <AddLabel state={addState} idle={allOut ? "Sold out" : "Add to Bag"} />
            </button>
            <HeartButton productId={p.id} iconClass="h-5 w-5" className="grid w-14 place-items-center border transition-colors hover:border-primary" />
          </div>
          {p.tryon_enabled && (
            <button onClick={() => setTryOn(true)}
              className="mt-3 flex w-full items-center justify-center gap-2 border border-gold py-3.5 text-sm font-semibold transition-colors hover:bg-gold hover:text-gold-foreground">
              <Sparkles className="h-4 w-4" /> Try it on
            </button>
          )}

          <div className="mt-8 space-y-3 text-sm">
            <p className="flex items-center gap-3"><Truck className="h-4 w-4 text-gold" /> Estimated delivery {deliveryWindow()}</p>
            <p className="flex items-center gap-3"><RotateCcw className="h-4 w-4 text-gold" /> Easy returns within 7 days of delivery</p>
          </div>

          <div className="mt-10 border-t pt-6">
            <div className="flex gap-6" role="tablist">
              {(["details", "craft", "care"] as const).map((t) => (
                <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`eyebrow relative pb-2 ${tab === t ? "text-foreground" : "text-muted-foreground"}`}>
                  {t}
                  {tab === t && <motion.span layoutId="tab" className="absolute inset-x-0 -bottom-px h-px bg-gold" />}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pt-4 text-sm leading-relaxed text-muted-foreground">
                {tab === "details" && (
                  <>
                    <p>{p.description}</p>
                    <p className="mt-3">Colour: {p.colour} · Fabric: {p.fabric} · Occasion: {p.occasion.join(", ")}</p>
                  </>
                )}
                {tab === "craft" && <p>{p.craft}</p>}
                {tab === "care" && <p>{p.care}</p>}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </div>

      {p && <ProductReviews productId={p.id} slug={p.slug} />}
      {completeLook.length > 0 && <Row title="Complete the look" items={completeLook} />}
      {similar.length > 0 && <Row title="You may also like" items={similar} />}

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex gap-3 border-t bg-background/95 p-3 backdrop-blur md:hidden">
        <HeartButton productId={p.id} iconClass="h-5 w-5" className="grid w-14 place-items-center border" />
        <button onClick={onAdd} disabled={allOut} className="flex-1 bg-primary py-4 text-sm font-semibold text-primary-foreground disabled:opacity-50">
          <AddLabel state={addState} idle={allOut ? "Sold out" : chosen ? `Add to Bag · ${formatINR(unit)}` : "Select a size"} />
        </button>
      </div>

      <AnimatePresence>
        {guide && (
          <motion.div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setGuide(false)}>
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-background p-6">
              <h2 className="text-3xl">Size guide</h2>
              <p className="mt-1 text-xs text-muted-foreground">Chest measurement, in inches</p>
              <table className="mt-5 w-full text-sm">
                <tbody>
                  {[["S", "36–38"], ["M", "38–40"], ["L", "40–42"], ["XL", "42–44"], ["XXL", "44–46"]].map(([s, c]) => (
                    <tr key={s} className="border-b"><td className="py-2 font-semibold">{s}</td><td className="py-2 text-right">{c}</td></tr>
                  ))}
                </tbody>
              </table>
              <button onClick={() => setGuide(false)} className="mt-6 w-full bg-primary py-3 text-sm font-semibold text-primary-foreground">Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{tryOn && <TryOnStudio product={p} products={all} onClose={() => setTryOn(false)} />}</AnimatePresence>
    </div>
  );
}

function Row({ title, items }: { title: string; items: Parameters<typeof ProductCard>[0]["p"][] }) {
  return (
    <section className="mx-auto max-w-7xl px-6 py-14 md:px-8">
      <Reveal><h2 className="mb-8 text-4xl">{title}</h2></Reveal>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
        {items.map((x, i) => <ProductCard key={x.id} p={x} index={i} />)}
      </div>
    </section>
  );
}

function AddLabel({ state, idle }: { state: "idle" | "adding" | "added"; idle: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={state} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }} className="inline-flex items-center justify-center gap-2">
        {state === "adding" ? <><Loader2 className="h-4 w-4 animate-spin" /> Adding…</> : state === "added" ? <><Check className="h-4 w-4" /> Added to bag</> : idle}
      </motion.span>
    </AnimatePresence>
  );
}
