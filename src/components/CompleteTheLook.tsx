import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useMemo } from "react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { suggestAddOns } from "@/lib/cross-sell";
import { productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";
import { productsQuery } from "@/lib/queries";

/** Quick-commerce style one-tap add-ons for whatever is in the bag. */
export function CompleteTheLook({ compact = false }: { compact?: boolean }) {
  const { items, add } = useCart();
  const { data: catalog = [] } = useQuery(productsQuery);
  const picks = useMemo(() => {
    const sell = catalog.map((p) => ({ id: p.id, slug: p.slug, name: p.name, category: p.category, occasion: p.occasion, colour: p.colour, price: p.sale_price ?? p.price, image_key: p.image_key, inStock: p.variants.some((v) => v.stock > 0) }));
    return suggestAddOns(sell, items.map((i) => i.productSlug), compact ? 6 : 4);
  }, [catalog, items, compact]);
  if (!picks.length) return null;
  const addOne = (slug: string) => {
    const p = catalog.find((x) => x.slug === slug);
    const v = p?.variants.filter((x) => x.stock > 0).sort((a, b) => (a.size === "M" ? -1 : b.size === "M" ? 1 : 0))[0];
    if (!p || !v) { toast.error("Just sold out"); return; }
    add({ variantId: v.id, productSlug: p.slug, name: p.name, size: v.size, imageKey: p.image_key, unitPrice: p.sale_price ?? p.price, qty: 1 }, { silent: true });
    toast.success(`${p.name} added`, { description: v.size === "One Size" ? undefined : `Size ${v.size} — change it in your bag.` });
  };
  return (
    <div className={compact ? "border-t pt-4" : "mt-10"}>
      <p className="eyebrow text-gold">Complete your royal ensemble</p>
      {!compact && <p className="mt-1 text-sm text-muted-foreground">Pieces our stylists pair with what's in your bag.</p>}
      <div className={`mt-3 flex gap-3 overflow-x-auto pb-2 ${compact ? "" : "md:grid md:grid-cols-4 md:overflow-visible"}`}>
        {picks.map((p) => (
          <div key={p.id} className={`group relative shrink-0 border bg-card ${compact ? "w-28" : "w-36 md:w-auto"}`}>
            <img src={productImage(p.image_key)} alt={p.name} className="aspect-[3/4] w-full object-cover" loading="lazy" />
            <button aria-label={`Add ${p.name}`} onClick={() => addOne(p.slug)}
              className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft transition-transform hover:scale-110">
              <Plus className="h-4 w-4" />
            </button>
            <div className="p-2">
              <p className="truncate text-xs">{p.name}</p>
              <p className="text-xs font-semibold">{formatINR(p.price)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
