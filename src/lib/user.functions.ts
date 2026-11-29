import { createServerFn } from "@tanstack/react-start";
import { requireFirebaseAuth } from "./firebase-middleware";
import type { Address, Order } from "./types";
import type { AppRole } from "./roles";

type UserDoc = { wishlist?: string[]; addresses?: Address[] };

async function readUser(uid: string): Promise<UserDoc> {
  const { getDoc } = await import("./firestore.server");
  return (await getDoc<UserDoc>("users", uid)) ?? {};
}
async function writeUser(uid: string, patch: UserDoc) {
  const { setDoc } = await import("./firestore.server");
  const cur = await readUser(uid);
  await setDoc("users", uid, { wishlist: cur.wishlist ?? [], addresses: cur.addresses ?? [], ...patch });
}

export const getMyRoles = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }): Promise<AppRole[]> => {
    const { rolesFor } = await import("./firebase-auth.server");
    return rolesFor(context.user);
  });

export const getMyWishlist = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => (await readUser(context.user.uid)).wishlist ?? []);

export const updateMyWishlist = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { add?: string[]; remove?: string[] }) => ({
    add: (d.add ?? []).slice(0, 200).map((x) => String(x)),
    remove: (d.remove ?? []).slice(0, 200).map((x) => String(x)),
  }))
  .handler(async ({ data, context }): Promise<string[]> => {
    const cur = new Set<string>((await readUser(context.user.uid)).wishlist ?? []);
    data.add.forEach((id) => cur.add(id));
    data.remove.forEach((id) => cur.delete(id));
    const wishlist = [...cur].slice(0, 300);
    await writeUser(context.user.uid, { wishlist });
    return wishlist;
  });

export const getMyAddresses = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => (await readUser(context.user.uid)).addresses ?? []);

export const addMyAddress = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: Omit<Address, "id">) => {
    const a = {
      full_name: String(d.full_name ?? "").trim().slice(0, 100),
      phone: String(d.phone ?? "").trim(),
      line1: String(d.line1 ?? "").trim().slice(0, 300),
      city: String(d.city ?? "").trim().slice(0, 80),
      state: String(d.state ?? "").trim().slice(0, 80),
      pincode: String(d.pincode ?? "").trim(),
    };
    if (!/^\d{6}$/.test(a.pincode)) throw new Error("Pincode must be 6 digits");
    if (!/^[6-9]\d{9}$/.test(a.phone)) throw new Error("Enter a valid 10-digit mobile number");
    if (!a.full_name || !a.line1 || !a.city || !a.state) throw new Error("Please fill in every field");
    return a;
  })
  .handler(async ({ data, context }) => {
    const cur = (await readUser(context.user.uid)).addresses ?? [];
    if (cur.length >= 10) throw new Error("You can save up to 10 addresses");
    await writeUser(context.user.uid, { addresses: [...cur, { ...data, id: crypto.randomUUID() }] });
    return true;
  });

export const deleteMyAddress = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data, context }) => {
    const cur = (await readUser(context.user.uid)).addresses ?? [];
    await writeUser(context.user.uid, { addresses: cur.filter((a) => a.id !== data.id) });
    return true;
  });

export const getMyOrders = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    const { listDocs } = await import("./firestore.server");
    return (await listDocs<Order>("orders"))
      .filter((o) => o.user_id === context.user.uid)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  });
