import { trackEvent } from "@/lib/erp.functions";
import { CompleteTheLook } from "@/components/CompleteTheLook";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Minus, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { priceBag } from "@/lib/catalog.functions";
import { productImage } from "@/lib/images";
import { formatINR, FREE_SHIPPING_THRESHOLD } from "@/lib/pricing";

export const Route = createFileRoute("/bag")({
  head: () => ({
    meta: [
      { title: "Your Bag — Swayamvar" },
      { name: "description", content: "Review your selected pieces, apply a code and proceed to checkout." },
      { property: "og:title", content: "Your Bag — Swayamvar" },
      { property: "og:description", content: "Review your Swayamvar bag." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Bag,
});

function Bag() {
  const { items, setQty, remove } = useCart();
  const [code, setCode] = useState("");
  const [applied, setApplied] = useState<string | undefined>();

  const { data: totals, isFetching } = useQuery({
    queryKey: ["bag", items.map((i) => [i.variantId, i.qty]), applied],
    queryFn: () => priceBag({ data: { items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })), ...(applied ? { coupon: applied } : {}) } }),
    enabled: items.length > 0,
    placeholderData: (prev) => prev,
  });

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-32 text-center">
        <h1 className="text-5xl">Your bag is empty</h1>
        <p className="mt-3 text-muted-foreground">Discover pieces made for the celebrations ahead.</p>
        <Link to="/shop" className="mt-8 inline-block bg-primary px-8 py-4 text-sm font-semibold text-primary-foreground">Explore the collection</Link>
      </div>
    );
  }

  const remaining = totals ? FREE_SHIPPING_THRESHOLD - totals.subtotal : 0;

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 md:px-8 md:py-16">
      <h1 className="text-5xl md:text-6xl">Your Bag</h1>
      <div className="mt-10 grid gap-12 md:grid-cols-[1fr_360px]">
        <div>
        <ul className="divide-y border-y">
          <AnimatePresence initial={false}>
            {items.map((i) => {
              const line = totals?.lines.find((l) => l.variantId === i.variantId);
              return (
                <motion.li key={i.variantId} layout exit={{ opacity: 0, x: -30 }} className="flex gap-5 py-6">
                  <Link to="/product/$slug" params={{ slug: i.productSlug }}>
                    <img src={productImage(i.imageKey)} alt={i.name} className="h-36 w-28 object-cover" width={112} height={144} />
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <div className="flex justify-between">
                      <p className="font-display text-2xl leading-tight">{i.name}</p>
                      <button aria-label={`Remove ${i.name}`} onClick={() => remove(i.variantId)}><X className="h-4 w-4" /></button>
                    </div>
                    <p className="text-sm text-muted-foreground">Size {i.size}</p>
                    {line && line.stock < i.qty && <p className="mt-1 text-xs text-primary">Only {line.stock} available</p>}
                    <div className="mt-auto flex items-center justify-between">
                      <div className="flex items-center border">
                        <button aria-label="Decrease" className="p-2.5" onClick={() => setQty(i.variantId, i.qty - 1)}><Minus className="h-3 w-3" /></button>
                        <span className="w-8 text-center text-sm">{i.qty}</span>
                        <button aria-label="Increase" className="p-2.5" onClick={() => setQty(i.variantId, i.qty + 1)}><Plus className="h-3 w-3" /></button>
                      </div>
                      <span className="font-semibold">{formatINR((line?.unitPrice ?? i.unitPrice) * i.qty)}</span>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        <CompleteTheLook />
        </div>

        <aside className={`h-fit space-y-5 bg-card p-6 shadow-soft transition-opacity md:sticky md:top-28 ${isFetching ? "opacity-70" : ""}`}>
          <h2 className="text-2xl">Summary</h2>
          {totals && remaining > 0 && (
            <div>
              <p className="text-xs text-muted-foreground">Add {formatINR(remaining)} more for complimentary shipping</p>
              <div className="mt-2 h-1 bg-muted">
                <motion.div className="h-full bg-gold" initial={{ width: 0 }} animate={{ width: `${Math.min(100, (totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100)}%` }} />
              </div>
            </div>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setApplied(code.trim() || undefined);
            }}
          >
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Promo code" className="flex-1 border bg-transparent px-3 py-2.5 text-sm uppercase outline-none focus:border-gold" />
            <button className="border border-foreground px-4 text-sm font-semibold transition-colors hover:bg-foreground hover:text-background">Apply</button>
          </form>
          {totals?.couponError && <p className="text-xs text-destructive">{totals.couponError}</p>}
          {totals?.couponApplied && <p className="text-xs text-primary">Code {totals.couponApplied} applied</p>}
          <dl className="space-y-2 text-sm">
            <Row label="Subtotal" value={totals ? formatINR(totals.subtotal) : "—"} />
            {totals && totals.discount > 0 && <Row label="Discount" value={`− ${formatINR(totals.discount)}`} />}
            <Row label="Shipping" value={totals ? (totals.shipping === 0 ? "Complimentary" : formatINR(totals.shipping)) : "—"} />
          </dl>
          <div className="gold-rule" />
          <div className="flex justify-between font-display text-2xl">
            <span>Total</span>
            <span>{totals ? formatINR(totals.total) : "—"}</span>
          </div>
          <button
            onClick={() => { void trackEvent({ data: { type: "checkout" } }).catch(() => {}); toast("Secure checkout opens soon", { description: "Online payment is being set up next." }); }}
            className="w-full bg-primary py-4 text-sm font-semibold tracking-wide text-primary-foreground transition-opacity hover:opacity-90"
          >
            Proceed to checkout
          </button>
          <p className="text-center text-xs text-muted-foreground">Prices and stock confirmed securely at checkout.</p>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
