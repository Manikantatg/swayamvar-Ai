import { useEffect, useRef } from "react";
import { useCart } from "@/lib/cart";
import { useAuth } from "@/hooks/use-auth";
import { syncCart } from "@/lib/erp.functions";

/** Mirrors a signed-in shopper's bag to the back office (debounced) so staff can follow up on abandoned bags. */
export function CartSync() {
  const { items } = useCart();
  const { user } = useAuth();
  const last = useRef<string>("");
  useEffect(() => {
    if (!user) return;
    const payload = items.map((i) => ({ name: i.name, size: i.size, qty: i.qty, price: i.unitPrice }));
    const sig = JSON.stringify(payload);
    if (sig === last.current) return;
    const t = setTimeout(() => {
      last.current = sig;
      void syncCart({ data: { items: payload } }).catch(() => {});
    }, 3000);
    return () => clearTimeout(t);
  }, [items, user]);
  return null;
}
