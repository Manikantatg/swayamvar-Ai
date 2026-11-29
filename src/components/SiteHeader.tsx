import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X, ScanFace } from "lucide-react";
import { Button } from "@/components/ui/button";
import { contentQuery, DEFAULT_CONTENT } from "@/lib/content.functions";
import { useWishlist } from "@/hooks/use-wishlist";
import { useEffect, useMemo, useState } from "react";
import { useCart } from "@/lib/cart";
import { productsQuery } from "@/lib/queries";
import { productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";
import { BrandLogo } from "@/components/BrandLogo";

const nav = [
  { label: "Wedding", occasion: "Wedding", img: "sherwani-maroon" },
  { label: "Reception", occasion: "Reception", img: "bandhgala-black" },
  { label: "Sangeet", occasion: "Sangeet", img: "kurta-sage" },
  { label: "Festive", occasion: "Festive", img: "kurta-ivory" },
] as const;

export function SiteHeader() {
  const { count, setOpen } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: content } = useQuery(contentQuery);
  const { ids: wish } = useWishlist();

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const isHome = useRouterState({ select: (r) => r.location.pathname === "/" });
  const dark = isHome && !scrolled;
  const iconCls = "relative hidden h-9 w-9 items-center justify-center transition-colors hover:text-gold sm:flex";
  return (
    <>
      <div className="royal-ticker border-b border-gold/30 bg-primary text-primary-foreground" aria-label={(content ?? DEFAULT_CONTENT).announcement.text}>
        <p className="py-2 text-center text-[0.58rem] uppercase tracking-[0.3em] md:text-[0.62rem]">{(content ?? DEFAULT_CONTENT).announcement.text}</p>
      </div>
      <header
        className={`sticky top-0 z-40 border-b transition-all duration-700 ${dark ? "header-over-hero border-transparent text-ink-foreground" : "border-gold/40 bg-background/90 text-foreground shadow-sm backdrop-blur-xl"}`}
      >
        <div className={`relative mx-auto grid max-w-[1440px] grid-cols-[1fr_auto_1fr] items-center px-3 transition-all duration-500 md:px-10 h-14 md:h-16`}>
          <div className="flex items-center gap-7">
            <Button variant="ghost" size="icon" className="hover:bg-transparent hover:text-gold lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            <nav className="hidden items-center gap-5 xl:gap-7 lg:flex">
              <Link to="/shop" className="royal-nav-link">Collection</Link>
              <div className="group relative">
                <Button variant="ghost" className="royal-nav-link flex h-auto items-center gap-1 rounded-none p-0 hover:bg-transparent" aria-haspopup="true">Occasions <ChevronDown className="h-3 w-3" /></Button>
                <div className="invisible absolute left-0 top-full z-50 pt-6 opacity-0 transition-all duration-300 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  <div className="grid w-[640px] grid-cols-4 gap-4 border border-gold/40 bg-background p-5 text-foreground shadow-xl">
                    {nav.map((n) => (
                      <Link key={n.label} to="/shop" search={{ occasion: n.occasion }} className="group/item block">
                        <div className="palace-arch overflow-hidden border border-gold/40"><img src={productImage(n.img)} alt="" width={140} height={180} className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover/item:scale-110" /></div>
                        <p className="mt-2 text-center font-display text-lg">{n.label}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
              <Link to="/style-me" className="royal-nav-link">Stylist</Link>
              <Link to="/match-the-bride" className="royal-nav-link hidden xl:inline-flex">Match the Bride</Link>
            </nav>
          </div>
          <Link to="/" aria-label="Swayamvar home" className="flex justify-center"><BrandLogo tone={dark ? "gold" : "maroon"} className="w-[108px] transition-all duration-500 md:w-[132px]" /></Link>
          <div className="flex items-center justify-end gap-0.5 xl:gap-2">
            <Link to="/shop" search={{ tryon: true }} className="royal-nav-link mr-1 hidden items-center gap-1.5 text-gold lg:inline-flex"><ScanFace className="h-3.5 w-3.5" /> Try-On</Link>
            <Button variant="ghost" size="icon" aria-label="Search" title="Search" onClick={() => setSearchOpen(true)} className={iconCls}><Search className="h-5 w-5" /></Button>
            <Link to="/wishlist" aria-label={`Wishlist, ${wish.size} pieces`} className={iconCls}>
              <Heart className="h-5 w-5" />
              {wish.size > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[0.6rem] font-bold text-gold-foreground">{wish.size}</span>}
            </Link>
            <Link to="/account" aria-label="Account" className={iconCls}><User className="h-5 w-5" /></Link>
            <Button variant="ghost" size="icon" data-bag-icon aria-label={`Bag, ${count} items`} onClick={() => setOpen(true)} className="relative hover:bg-transparent hover:text-gold">
              <ShoppingBag className="h-5 w-5" />
              <AnimatePresence>
                {count > 0 && (
                  <motion.span key={count} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[0.6rem] font-bold text-gold-foreground">
                    {count}
                  </motion.span>
                )}
              </AnimatePresence>
            </Button>
          </div>
        </div>
      </header>
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="fixed inset-0 z-50 overflow-y-auto bg-primary p-6 text-primary-foreground"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Button variant="ghost" size="icon" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="mb-10">
              <X className="h-6 w-6" />
            </Button>
            <nav className="flex flex-col gap-6">
              {nav.map((n, i) => (
                <motion.div key={n.label} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}>
                  <Link to="/shop" search={{ occasion: n.occasion }} onClick={() => setMenuOpen(false)} className="font-display text-4xl">
                    {n.label}
                  </Link>
                </motion.div>
              ))}
              <Link to="/shop" onClick={() => setMenuOpen(false)} className="font-display text-4xl text-gold">Shop all</Link>
              <Link to="/style-me" onClick={() => setMenuOpen(false)} className="font-display text-4xl">Personal stylist</Link>
              <Link to="/match-the-bride" onClick={() => setMenuOpen(false)} className="font-display text-4xl">Match the Bride</Link>
              <Link to="/shop" search={{ tryon: true }} onClick={() => setMenuOpen(false)} className="flex items-center gap-2 font-display text-3xl text-gold"><ScanFace /> Virtual fitting room</Link>
              <Link to="/wishlist" onClick={() => setMenuOpen(false)} className="font-display text-4xl">Wishlist</Link>
              <Link to="/account" onClick={() => setMenuOpen(false)} className="font-display text-4xl">Account</Link>
              <Button variant="outline" onClick={() => { setMenuOpen(false); setSearchOpen(true); }} className="mt-3 justify-start rounded-none border-gold bg-transparent text-primary-foreground"><Search /> Search the collection</Button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { data } = useQuery({ ...productsQuery, enabled: open });
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s || !data) return [];
    return data
      .filter((p) => [p.name, p.sku, p.colour, p.category, p.fabric, ...p.occasion].join(" ").toLowerCase().includes(s))
      .slice(0, 6);
  }, [q, data]);

  useEffect(() => {
    if (!open) setQ("");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 bg-background/97 backdrop-blur" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="mx-auto max-w-3xl px-6 pt-20">
            <Button variant="ghost" size="icon" aria-label="Close search" onClick={onClose} className="absolute right-6 top-6">
              <X className="h-6 w-6" />
            </Button>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onClose();
                navigate({ to: "/shop", search: { q } });
              }}
            >
              <label className="eyebrow text-muted-foreground" htmlFor="site-search">Search the house</label>
              <input
                id="site-search"
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Sherwani, emerald, SWY-SH-1001…"
                className="mt-3 w-full border-b border-foreground/30 bg-transparent pb-3 font-display text-3xl outline-none placeholder:text-muted-foreground/60 focus:border-gold md:text-5xl"
              />
            </form>
            <ul className="mt-8 divide-y">
              {results.map((p, i) => (
                <motion.li key={p.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                  <Link to="/product/$slug" params={{ slug: p.slug }} onClick={onClose} className="flex items-center gap-4 py-3 hover:bg-muted/60">
                    <img src={productImage(p.image_key)} alt="" className="h-16 w-12 object-cover" width={48} height={64} />
                    <div className="flex-1">
                      <p className="font-display text-lg">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.category} · {p.colour} · {p.sku}</p>
                    </div>
                    <span className="text-sm">{formatINR(p.sale_price ?? p.price)}</span>
                  </Link>
                </motion.li>
              ))}
              {q && data && results.length === 0 && <li className="py-6 text-muted-foreground">No pieces match “{q}”.</li>}
            </ul>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
