import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { ensureFirebase } from "@/lib/firebase";

export type AppUser = Pick<User, "uid" | "email" | "displayName" | "emailVerified">;

export function useAuth() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let unsub = () => {};
    let alive = true;
    ensureFirebase()
      .then(async (auth) => {
        const { onAuthStateChanged } = await import("firebase/auth");
        if (!alive) return;
        unsub = onAuthStateChanged(auth, (u) => {
          setUser(u);
          setLoading(false);
        });
      })
      .catch(() => setLoading(false));
    return () => {
      alive = false;
      unsub();
    };
  }, []);
  return { user, loading };
}
