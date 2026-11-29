import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, X } from "lucide-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart";
import { productImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";
import { CompleteTheLook } from "@/components/CompleteTheLook";

export function CartDrawer() {
  const { open, setOpen, items, setQty, remove, add } = useCart();
  const removeWithUndo = (id: string) => {
    const item = items.find((i) => i.variantId === id);
    remove(id);
    if (item) toast(`Removed ${item.name}`, { action: { label: "Undo", onClick: () => add(item, { silent: true }) } });
  };
  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
          <motion.aside
            role="dialog"
            aria-label="Your bag"
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-background shadow-soft"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center justify-between border-b px-6 py-5">
              <h2 className="text-2xl">Your Bag</h2>
              <button aria-label="Close bag" onClick={() => setOpen(false)} className="p-1 transition-transform hover:rotate-90">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="py-20 text-center">
                  <p className="font-display text-2xl">Your bag is empty</p>
                  <p className="mt-2 text-sm text-muted-foreground">Begin with our wedding edit.</p>
                  <Link to="/shop" onClick={() => setOpen(false)} className="mt-6 inline-block bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">
                    Explore the collection
                  </Link>
                </div>
              ) : (
                <ul className="divide-y">
                  <AnimatePresence initial={false}>
                    {items.map((i) => (
                      <motion.li
                        key={i.variantId}
                        layout
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex gap-4 py-4"
                      >
                        <img src={productImage(i.imageKey)} alt="" className="h-28 w-20 object-cover" width={80} height={112} />
                        <div className="flex flex-1 flex-col">
                          <div className="flex justify-between gap-2">
                            <p className="font-display text-lg leading-tight">{i.name}</p>
                            <button aria-label={`Remove ${i.name}`} onClick={() => removeWithUndo(i.variantId)} className="text-muted-foreground hover:text-foreground">
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                          <p className="text-xs text-muted-foreground">Size {i.size}</p>
                          <div className="mt-auto flex items-center justify-between">
                            <div className="flex items-center border">
                              <button aria-label="Decrease" className="p-2" onClick={() => (i.qty <= 1 ? removeWithUndo(i.variantId) : setQty(i.variantId, i.qty - 1))}>
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="relative grid h-5 w-6 place-items-center overflow-hidden text-sm">
                                <AnimatePresence mode="popLayout" initial={false}>
                                  <motion.span key={i.qty} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.2 }}>
                                    {i.qty}
                                  </motion.span>
                                </AnimatePresence>
                              </span>
                              <button aria-label="Increase" className="p-2" onClick={() => setQty(i.variantId, i.qty + 1)}>
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="text-sm font-semibold">{formatINR(i.unitPrice * i.qty)}</span>
                          </div>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              )}
              {items.length > 0 && <CompleteTheLook compact />}
            </div>
            {items.length > 0 && (
              <div className="space-y-3 border-t px-6 py-5">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span className="font-semibold">{formatINR(subtotal)}</span>
                </div>
                <p className="text-xs text-muted-foreground">Coupons and shipping are confirmed in your bag.</p>
                <Link to="/bag" onClick={() => setOpen(false)} className="block bg-primary py-4 text-center text-sm font-semibold tracking-wide text-primary-foreground transition-opacity hover:opacity-90">
                  View bag & checkout
                </Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
