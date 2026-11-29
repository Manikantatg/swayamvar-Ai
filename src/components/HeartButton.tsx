import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Heart } from "lucide-react";
import { useState } from "react";
import { useWishlist } from "@/hooks/use-wishlist";

export function HeartButton({ productId, className = "", iconClass = "h-4 w-4" }: { productId: string; className?: string; iconClass?: string }) {
  const { has, toggle } = useWishlist();
  const liked = has(productId);
  const reduce = useReducedMotion();
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={liked}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!liked) setBurst((b) => b + 1);
        toggle(productId);
      }}
      className={`relative ${className}`}
    >
      <motion.span key={liked ? "on" : "off"} initial={reduce ? false : { scale: 0.6 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }} className="grid place-items-center">
        <Heart className={`${iconClass} transition-colors ${liked ? "fill-primary text-primary" : "text-foreground"}`} />
      </motion.span>
      <AnimatePresence>
        {!reduce && burst > 0 && liked && (
          <motion.span key={burst} className="pointer-events-none absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.7 }}>
            {Array.from({ length: 6 }).map((_, i) => {
              const a = (i / 6) * Math.PI * 2;
              return (
                <motion.span
                  key={i}
                  className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-gold"
                  initial={{ x: "-50%", y: "-50%", scale: 1 }}
                  animate={{ x: `calc(-50% + ${Math.cos(a) * 18}px)`, y: `calc(-50% + ${Math.sin(a) * 18}px)`, scale: 0 }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
              );
            })}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
