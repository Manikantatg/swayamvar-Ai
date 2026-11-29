import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight, Diamond, ScanFace } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { images } from "@/lib/images";

const looks = [
  { occasion: "Sangeet", title: "The celebration", detail: "Sage silk · Kurta sets", key: "kurta-sage" },
  { occasion: "Wedding", title: "The royal groom", detail: "Velvet & zardozi · Sherwanis", key: "sherwani-maroon" },
  { occasion: "Reception", title: "The evening heir", detail: "Sharp tailoring · Bandhgalas", key: "bandhgala-black" },
] as const;

export function TryOnHero({ onTry }: { onTry: (imageKey?: string) => void }) {
  const reduced = useReducedMotion();
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(1);
  const select = (index: number, smooth = true) => {
    const container = rail.current;
    const child = container?.children.item(index);
    if (!container || !(child instanceof HTMLElement)) return;
    container.scrollTo({ left: child.offsetLeft - (container.clientWidth - child.clientWidth) / 2, behavior: smooth && !reduced ? "smooth" : "instant" });
    setActive(index);
  };
  useEffect(() => { select(1, false); }, []);

  return <section className="palace-triptych relative isolate overflow-hidden bg-primary text-primary-foreground" aria-label="Swayamvar celebration collection">
    <div className="triptych-heading relative mx-auto px-5 text-center">
      <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
        <p className="ornament eyebrow text-gold"><span>The celebration collection</span></p>
        <h1 className="mt-2 font-display text-5xl leading-none md:text-6xl">Swayamvar</h1>
        <p className="mt-2 font-display text-xl italic text-primary-foreground/85 md:text-2xl">Three ceremonies. <span className="text-gold">One unforgettable you.</span></p>
      </motion.div>
    </div>
    <div ref={rail} className="triptych-rail" onScroll={() => {
      const container = rail.current;
      if (!container || container.scrollWidth <= container.clientWidth) return;
      const middle = container.scrollLeft + container.clientWidth / 2;
      const distances = Array.from(container.children).map((child) => child instanceof HTMLElement ? Math.abs(child.offsetLeft + child.clientWidth / 2 - middle) : Infinity);
      setActive(distances.indexOf(Math.min(...distances)));
    }}>
      {looks.map((look, i) => <motion.article key={look.occasion} className={`triptych-look ${i === 1 ? "triptych-groom" : ""}`}
        initial={reduced ? false : { opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.15 + i * 0.12 }}>
        <Link to="/shop" search={{ occasion: look.occasion }} className="triptych-arch group relative block" aria-label={`Shop the ${look.occasion} collection`}>
          <div className="triptych-picture overflow-hidden">
            <img src={images[look.key]} alt={`${look.title}: men's ${look.detail}`} width={768} height={1024} fetchPriority={i === 1 ? "high" : "auto"} className="h-full w-full object-cover transition-transform duration-[1400ms] group-hover:scale-[1.025]" />
          </div>
          <span className="triptych-occasion absolute bottom-3 left-1/2 -translate-x-1/2 border border-gold/50 bg-primary/95 px-4 py-1.5 text-[10px] uppercase text-primary-foreground">{look.occasion}</span>
        </Link>
        <div className="mt-3 text-center">
          <h2 className="font-display text-2xl leading-none md:text-3xl">{look.title}</h2>
          <p className="mt-2 text-[10px] text-primary-foreground/65 md:text-xs">{look.detail}</p>
          <div className="mt-2 flex items-center justify-center gap-1">
            <Button asChild variant="ghost" className="h-9 rounded-none px-3 text-xs hover:bg-primary-foreground/10 hover:text-gold"><Link to="/shop" search={{ occasion: look.occasion }}>Shop the edit <ArrowRight className="h-3 w-3" /></Link></Button>
            <span className="h-4 w-px bg-gold/40" aria-hidden="true" />
            <Button variant="ghost" onClick={() => onTry(look.key)} className="h-9 rounded-none px-3 text-xs text-gold hover:bg-primary-foreground/10 hover:text-gold" aria-label={`Try on the ${look.occasion} look`}><ScanFace /> Try on</Button>
          </div>
        </div>
      </motion.article>)}
    </div>
    <div className="mt-3 flex items-center justify-center gap-4 md:hidden" aria-label="Choose a ceremony">
      <Button variant="ghost" size="icon" aria-label="Previous ceremony" disabled={active === 0} onClick={() => select(active - 1)} className="h-8 w-8 hover:bg-primary-foreground/10 hover:text-gold"><ChevronLeft /></Button>
      {looks.map((look, i) => <Button key={look.occasion} variant="ghost" size="icon" aria-label={`Show ${look.occasion}`} aria-pressed={active === i} onClick={() => select(i)} className={`h-7 w-7 hover:bg-primary-foreground/10 hover:text-gold ${active === i ? "text-gold" : "text-primary-foreground/35"}`}><Diamond className={`h-2.5 w-2.5 ${active === i ? "fill-current" : ""}`} /></Button>)}
      <Button variant="ghost" size="icon" aria-label="Next ceremony" disabled={active === 2} onClick={() => select(active + 1)} className="h-8 w-8 hover:bg-primary-foreground/10 hover:text-gold"><ChevronRight /></Button>
    </div>
    <div className="triptych-foot mx-auto flex items-center justify-center gap-3 text-center text-[10px] text-primary-foreground/65"><span className="h-px w-8 bg-gold/40" /><ScanFace className="h-3.5 w-3.5 text-gold" /><span>Your occasion. Your look. Your virtual fitting room.</span><span className="h-px w-8 bg-gold/40" /></div>
  </section>;
}
