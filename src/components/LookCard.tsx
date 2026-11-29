import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Loader2, ScanFace, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { Look, StylistItem } from "@/lib/stylist";
import { productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";
import { getProduct } from "@/lib/catalog.functions";
import { useCart } from "@/lib/cart";
import { HeartButton } from "@/components/HeartButton";
import { TryOnStudio } from "@/components/TryOnStudio";

export function useAddPiece() {
  const { add } = useCart();
  return async (item: StylistItem, silent = false) => {
    const p = await getProduct({ data: { slug: item.slug } });
    const v = p?.variants.filter((x) => x.stock > 0).sort((a, b) => (a.size === "M" ? -1 : b.size === "M" ? 1 : 0))[0];
    if (!p || !v) { toast.error(`${item.name} is sold out`); return false; }
    add({ variantId: v.id, productSlug: p.slug, name: p.name, size: v.size, imageKey: p.image_key, unitPrice: p.sale_price ?? p.price, qty: 1 }, { silent });
    return true;
  };
}

export function LookCard({ look, index, budget, eyebrow }: { look: Look; index: number; budget?: number; eyebrow?: string }) {
  const addPiece = useAddPiece();
  const { setOpen } = useCart();
  const [state, setState] = useState<"idle" | "adding" | "done">("idle");
  const [trying, setTrying] = useState(false);
  const addAll = async () => {
    setState("adding");
    let n = 0;
    for (const it of look.items) if (await addPiece(it, true)) n++;
    setState("done");
    toast.success(`${n} pieces added to your bag`, { description: "Default size M where available — change it in your bag.", action: { label: "View bag", onClick: () => setOpen(true) } });
    setTimeout(() => setState("idle"), 1800);
  };
  const [main, ...extras] = look.items;
  if (!main) return null;
  return (
    <motion.article
      initial={{ opacity: 0, y: 30, filter: "blur(6px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ delay: index * 0.15, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col border bg-card"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-muted">
        <Link to="/product/$slug" params={{ slug: main.slug }}>
          <img src={productImage(main.image_key)} alt={main.name} className="h-full w-full object-cover transition-transform duration-1000 hover:scale-105" />
        </Link>
        <span className="eyebrow absolute left-3 top-3 bg-background/90 px-2 py-1 text-[0.6rem]">{eyebrow ?? `Look ${index + 1}`}</span>
        <HeartButton productId={main.id} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-background/85" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-2xl leading-tight">{look.title}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{look.why}</p>
        <ul className="mt-4 space-y-3">
          {[main, ...extras].map((it) => <PieceRow key={it.id} item={it} />)}
        </ul>
        <div className="mt-4 flex items-baseline justify-between border-t pt-4">
          <span className="eyebrow">Look total</span>
          <span className="text-lg font-semibold">{formatINR(look.total)}</span>
        </div>
        {budget != null && (
          <p className={`mt-1 text-xs ${look.withinBudget ? "text-muted-foreground" : "text-primary"}`}>
            {look.withinBudget ? `${formatINR(budget - look.total)} under your budget` : `${formatINR(look.total - budget)} over your budget`}
          </p>
        )}
        <button onClick={addAll} disabled={state === "adding"} className="mt-4 flex items-center justify-center gap-2 bg-primary py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90">
          {state === "adding" ? <Loader2 className="h-4 w-4 animate-spin" /> : state === "done" ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
          {state === "done" ? "Added" : "Add whole look to bag"}
        </button>
        <button onClick={() => setTrying(true)} className="group mt-2 flex items-center justify-center gap-2 border border-gold py-3 text-sm font-semibold text-foreground transition-colors hover:bg-gold hover:text-gold-foreground">
          <ScanFace className="h-4 w-4 text-gold transition-colors group-hover:text-gold-foreground" /> Try on this look
        </button>
        <AnimatePresence>
          {trying && <TryOnStudio look={{ title: look.title, items: look.items.slice(0, 4).map(({ id, name, slug, image_key, price }) => ({ id, name, slug, image_key, price })) }} onClose={() => setTrying(false)} />}
        </AnimatePresence>

        {(look.stretch || look.save || look.similar.length > 0) && (
          <div className="mt-6 space-y-3 border-t pt-4">
            <p className="eyebrow text-gold">Nearby suggestions</p>
            {look.stretch && <Alt icon={<ArrowUp className="h-3 w-3" />} label="Slightly above budget" item={look.stretch} />}
            {look.save && <Alt icon={<ArrowDown className="h-3 w-3" />} label="Save more" item={look.save} />}
            {look.similar.length > 0 && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">Similar style</p>
                <div className="flex gap-2">
                  {look.similar.map((s) => (
                    <Link key={s.id} to="/product/$slug" params={{ slug: s.slug }} className="group w-1/3">
                      <img src={productImage(s.image_key)} alt={s.name} className="aspect-[3/4] w-full object-cover transition-opacity group-hover:opacity-80" />
                      <p className="mt-1 truncate text-[0.7rem]">{s.name}</p>
                      <p className="text-[0.7rem] font-semibold">{formatINR(s.price)}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </motion.article>
  );
}

function PieceRow({ item }: { item: StylistItem }) {
  const addPiece = useAddPiece();
  const [done, setDone] = useState(false);
  return (
    <li className="flex items-center gap-3">
      <img src={productImage(item.image_key)} alt="" className="h-14 w-10 object-cover" />
      <div className="min-w-0 flex-1">
        <Link to="/product/$slug" params={{ slug: item.slug }} className="link-lux block truncate text-sm">{item.name}</Link>
        <p className="text-xs text-muted-foreground">{item.category} · {formatINR(item.price)}</p>
      </div>
      <HeartButton productId={item.id} className="grid h-8 w-8 place-items-center" />
      <button
        aria-label={`Add ${item.name} to bag`}
        onClick={async () => { if (await addPiece(item)) { setDone(true); setTimeout(() => setDone(false), 1500); } }}
        className="grid h-8 w-8 place-items-center border transition-colors hover:border-primary"
      >
        {done ? <Check className="h-4 w-4 text-primary" /> : <ShoppingBag className="h-4 w-4" />}
      </button>
    </li>
  );
}

function Alt({ icon, label, item }: { icon: React.ReactNode; label: string; item: StylistItem }) {
  return (
    <Link to="/product/$slug" params={{ slug: item.slug }} className="flex items-center gap-3 p-1 transition-colors hover:bg-muted/60">
      <img src={productImage(item.image_key)} alt="" className="h-12 w-9 object-cover" />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 text-[0.65rem] uppercase tracking-wider text-muted-foreground">{icon} {label}</p>
        <p className="truncate text-sm">{item.name}</p>
      </div>
      <span className="text-sm font-semibold">{formatINR(item.price)}</span>
    </Link>
  );
}
