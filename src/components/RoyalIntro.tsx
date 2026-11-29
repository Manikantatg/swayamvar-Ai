import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/BrandLogo";

export function RoyalIntro() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setOpen(true);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => setOpen(false), 3900);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(timer); document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [open]);
  return <AnimatePresence>{open && <motion.div role="dialog" aria-modal="true" aria-label="Welcome to Swayamvar" className="fixed inset-0 z-[100] overflow-hidden" exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
    {[-1, 1].map(direction => <motion.div key={direction} className={`velvet-panel absolute inset-y-0 w-[51%] ${direction < 0 ? "left-0" : "right-0"}`} initial={{ x: 0 }} animate={{ x: `${direction * 104}%` }} transition={{ delay: 1.55, duration: 2.15, ease: [0.76, 0, 0.24, 1] }}>
      <div className="velvet-folds">{Array.from({ length: 7 }, (_, i) => <div className="velvet-fold" key={i} />)}</div>
      <span className={`velvet-seam absolute inset-y-0 ${direction < 0 ? "right-0" : "left-0"}`} />
      <span className="velvet-hem absolute inset-x-0 bottom-0" />
    </motion.div>)}
    <motion.div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: [0, 1, 1, 0], scale: [0.96, 1, 1, 1.03] }} transition={{ duration: 2.4, times: [0, 0.25, 0.65, 1] }}>
      <BrandLogo tone="gold" className="w-[260px] relative z-10 drop-shadow-lg md:w-[400px]" />
      <p className="mt-8 text-center font-display text-xl italic text-primary-foreground md:text-2xl">The art of a grand entrance.</p>
    </motion.div>
    <Button autoFocus variant="ghost" onClick={() => setOpen(false)} className="absolute bottom-7 right-7 rounded-none border border-gold/50 bg-primary text-primary-foreground hover:bg-gold hover:text-gold-foreground">Skip <ArrowRight /></Button>
  </motion.div>}</AnimatePresence>;
}
