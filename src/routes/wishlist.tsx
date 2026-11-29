import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";
import { productsQuery } from "@/lib/queries";
import { useWishlist } from "@/hooks/use-wishlist";
import { useCart } from "@/lib/cart";
import { productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/wishlist")({
  head: () => ({
    meta: [
      { title: "Your Wishlist — Swayamvar" },
      { name: "description", content: "The sherwanis, kurtas and accessories you've saved at Swayamvar." },
      { property: "og:title", content: "Your Wishlist — Swayamvar" },
      { property: "og:description", content: "Pieces you've saved for your celebrations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WishlistPage,
});

function WishlistPage() {
  const { data } = useQuery(productsQuery);
  const { ids, toggle } = useWishlist();
  const { add, setOpen } = useCart();
  const items = (data ?? []).filter((p) => ids.has(p.id));
  return (
    <div className="mx-auto max-w-7xl px-6 py-12 md:px-8 md:py-16">
      <header className="mb-10 text-center">
        <p className="eyebrow text-gold">Saved</p>
        <h1 className="mt-3 text-5xl">Your Wishlist</h1>
        <p className="mt-2 text-sm text-muted-foreground">{items.length} pieces</p>
      </header>
      {data && items.length === 0 && (
        <div className="py-16 text-center">
          <p className="font-display text-2xl">Nothing saved yet</p>
          <p className="mt-2 text-sm text-muted-foreground">Tap the heart on any piece to keep it here.</p>
          <Link to="/shop" className="mt-6 inline-block bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Explore the collection</Link>
        </div>
      )}
      <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
        <AnimatePresence>
          {items.map((p) => {
            const v = p.variants.filter((x) => x.stock > 0).sort((a, b) => (a.size === "M" ? -1 : b.size === "M" ? 1 : 0))[0];
            return (
              <motion.article key={p.id} layout initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }} className="group relative">
                <Link to="/product/$slug" params={{ slug: p.slug }} className="block aspect-[3/4] overflow-hidden bg-muted">
                  <img src={productImage(p.image_key)} alt={p.name} className="h-full w-full object-cover transition-transform duration-1000 group-hover:scale-105" />
                </Link>
                <button aria-label={`Remove ${p.name}`} onClick={() => toggle(p.id)} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-background/85">
                  <X className="h-4 w-4" />
                </button>
                <p className="mt-3 font-display text-lg leading-tight">{p.name}</p>
                <p className="text-sm font-semibold">{formatINR(p.sale_price ?? p.price)}</p>
                <button
                  disabled={!v}
                  onClick={() => {
                    if (!v) return;
                    add({ variantId: v.id, productSlug: p.slug, name: p.name, size: v.size, imageKey: p.image_key, unitPrice: p.sale_price ?? p.price, qty: 1 }, { silent: true });
                    toggle(p.id);
                    toast.success(`Moved ${p.name} to your bag`, { description: `Size ${v.size}`, action: { label: "View bag", onClick: () => setOpen(true) } });
                  }}
                  className="mt-3 flex w-full items-center justify-center gap-2 border py-2.5 text-xs font-semibold transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                >
                  <ShoppingBag className="h-3.5 w-3.5" /> {v ? "Move to bag" : "Sold out"}
                </button>
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
