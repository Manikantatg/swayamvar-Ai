import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type CartItem = {
  variantId: string;
  productSlug: string;
  name: string;
  size: string;
  imageKey: string;
  unitPrice: number;
  qty: number;
};

type Ctx = {
  items: CartItem[];
  count: number;
  open: boolean;
  setOpen: (o: boolean) => void;
  add: (item: CartItem, opts?: { silent?: boolean }) => void;
  setQty: (variantId: string, qty: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

// Keep one context instance across hot reloads so provider and consumers always match.
const g = globalThis as { __swyCartCtx?: ReturnType<typeof createContext<Ctx | null>> };
const CartContext = (g.__swyCartCtx ??= createContext<Ctx | null>(null));
const KEY = "swayamvar.bag.v1";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setItems(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(items));
  }, [items, ready]);

  const add = useCallback((item: CartItem, opts?: { silent?: boolean }) => {
    setItems((prev) => {
      const f = prev.find((p) => p.variantId === item.variantId);
      if (f) return prev.map((p) => (p.variantId === item.variantId ? { ...p, qty: Math.min(10, p.qty + item.qty) } : p));
      return [...prev, item];
    });
    if (!opts?.silent) setOpen(true);
    void import("./erp.functions").then((m) => m.trackEvent({ data: { type: "add_to_bag", productId: item.productSlug } })).catch(() => {});
  }, []);
  const setQty = useCallback((id: string, qty: number) => {
    setItems((prev) => prev.map((p) => (p.variantId === id ? { ...p, qty: Math.max(1, Math.min(10, qty)) } : p)));
  }, []);
  const remove = useCallback((id: string) => setItems((prev) => prev.filter((p) => p.variantId !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(
    () => ({ items, count: items.reduce((s, i) => s + i.qty, 0), open, setOpen, add, setQty, remove, clear }),
    [items, open, add, setQty, remove, clear],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart outside CartProvider");
  return c;
}
