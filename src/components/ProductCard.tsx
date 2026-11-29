import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ScanFace } from "lucide-react";
import { HeartButton } from "./HeartButton";
import type { ProductWithVariants } from "@/lib/catalog.functions";
import { productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";

export function ProductCard({ p, index = 0 }: { p: ProductWithVariants; index?: number }) {
  const soldOut = p.variants.every((v) => v.stock <= 0);
  const reduced = useReducedMotion();
  return (
    <motion.article
      initial={reduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.8, delay: (index % 4) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="group relative"
    >
      <Link to="/product/$slug" params={{ slug: p.slug }} className="block">
        <div className="royal-product-frame relative aspect-[3/4] overflow-hidden bg-muted">
          <img
            src={productImage(p.image_key)}
            alt={p.name}
            loading="lazy"
            width={768}
            height={1024}
            className="h-full w-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
          />
          <div className="absolute left-3 top-3 flex flex-col gap-1.5">
            {p.is_new && <span className="eyebrow bg-background/90 px-2 py-1 text-[0.6rem] text-foreground">New</span>}
            {p.sale_price && <span className="eyebrow bg-primary px-2 py-1 text-[0.6rem] text-primary-foreground">Sale</span>}
            {soldOut && <span className="eyebrow bg-ink px-2 py-1 text-[0.6rem] text-ink-foreground">Sold out</span>}
          </div>
        </div>
      </Link>
      <HeartButton productId={p.id} className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-background/85 backdrop-blur transition-transform hover:scale-110" />
      <div className="mt-4 space-y-1.5">
        <p className="eyebrow text-muted-foreground">{p.category}</p>
        <Link to="/product/$slug" params={{ slug: p.slug }} className="link-lux font-display text-xl leading-tight">
          {p.name}
        </Link>
        <div className="flex items-baseline gap-2 text-sm">
          <span className="font-semibold">{p.price > 0 ? formatINR(p.sale_price ?? p.price) : "Price coming soon"}</span>
          {p.sale_price && <span className="text-muted-foreground line-through">{formatINR(p.price)}</span>}
        </div>
      </div>
      {p.tryon_enabled && <Button asChild variant="outline" size="sm" className="mt-3 w-full rounded-none border-gold/55 bg-transparent text-xs hover:bg-primary hover:text-primary-foreground"><Link to="/product/$slug" params={{ slug: p.slug }} search={{ tryon: true }} aria-label={`Try on ${p.name}`}><ScanFace /> Try on this piece</Link></Button>}
    </motion.article>
  );
}
