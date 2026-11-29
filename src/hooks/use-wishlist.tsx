import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { useAuth } from "./use-auth";
import { getMyWishlist, updateMyWishlist } from "@/lib/user.functions";
import { trackEvent } from "@/lib/firebase";

type Ctx = { ids: Set<string>; has: (id: string) => boolean; toggle: (id: string) => void };
const gw = globalThis as { __swyWishCtx?: ReturnType<typeof createContext<Ctx | null>> };
const WishCtx = (gw.__swyWishCtx ??= createContext<Ctx | null>(null));
const KEY = "swayamvar.wishlist.v1";

function readGuest(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [ids, setIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setIds(new Set(readGuest()));
      return;
    }
    (async () => {
      try {
        const guest = readGuest();
        const list = guest.length ? await updateMyWishlist({ data: { add: guest } }) : await getMyWishlist();
        if (guest.length) localStorage.removeItem(KEY);
        setIds(new Set(list));
      } catch {
        setIds(new Set(readGuest()));
      }
    })();
  }, [user, loading]);

  const toggle = useCallback(
    async (id: string) => {
      const on = ids.has(id);
      const next = new Set(ids);
      on ? next.delete(id) : next.add(id);
      setIds(next);
      if (!on) void trackEvent("add_to_wishlist", { item_id: id });
      if (!user) {
        localStorage.setItem(KEY, JSON.stringify([...next]));
        if (on) toast("Removed from wishlist");
        else
          toast.success("Saved to wishlist", {
            description: "Sign in to keep it across devices.",
            action: { label: "Sign in", onClick: () => (window.location.href = "/auth") },
          });
        return;
      }
      try {
        await updateMyWishlist({ data: on ? { remove: [id] } : { add: [id] } });
        toast.success(on ? "Removed from wishlist" : "Saved to wishlist", {
          action: on ? undefined : { label: "View", onClick: () => (window.location.href = "/wishlist") },
        });
      } catch {
        setIds(ids);
        toast.error("Couldn't update your wishlist");
      }
    },
    [user, ids],
  );

  return <WishCtx.Provider value={{ ids, has: (id) => ids.has(id), toggle }}>{children}</WishCtx.Provider>;
}

const fallback: Ctx = { ids: new Set(), has: () => false, toggle: () => {} };

export function useWishlist() {
  // Never blank the page if a hot reload briefly detaches the provider.
  return useContext(WishCtx) ?? fallback;
}
