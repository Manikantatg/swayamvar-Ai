import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState } from "react";
import { toast } from "sonner";
import { ensureFirebase } from "@/lib/firebase";
import { addMyAddress, deleteMyAddress, getMyAddresses, getMyOrders } from "@/lib/user.functions";
import { productsQuery } from "@/lib/queries";
import { useWishlist } from "@/hooks/use-wishlist";
import { ProductCard } from "@/components/ProductCard";
import { formatINR } from "@/lib/pricing";
import { Link } from "@tanstack/react-router";
import { useMyRoles } from "@/components/admin/AdminKit";
import { MyTryOns } from "@/components/MyTryOns";

function StaffLink() {
  const { roles } = useMyRoles();
  if (!roles.length) return null;
  return <Link to="/admin" className="bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Admin dashboard</Link>;
}

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "My Account — Swayamvar" },
      { name: "description", content: "Your wishlist, saved addresses and orders." },
      { property: "og:title", content: "My Account — Swayamvar" },
      { property: "og:description", content: "Your Swayamvar account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Account,
});

const tabs = ["Wishlist", "My Try-Ons", "Addresses", "Orders"] as const;

function Account() {
  const { user } = Route.useRouteContext();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Wishlist");
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-7xl px-6 py-12 md:px-8 md:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-gold">My account</p>
          <h1 className="mt-2 text-5xl">Namaste, {user.displayName?.split(" ")[0] || "friend"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{user.email}</p>
        </div>
        <div className="flex items-center gap-6">
        <StaffLink />
        <button
          onClick={async () => {
            const { signOut } = await import("firebase/auth");
            await signOut(await ensureFirebase());
            navigate({ to: "/" });
          }}
          className="link-lux text-sm"
        >
          Sign out
        </button>
        </div>
      </div>
      <div className="mt-10 flex gap-8 border-b">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`eyebrow relative pb-3 ${tab === t ? "" : "text-muted-foreground"}`}>
            {t}
            {tab === t && <motion.span layoutId="acct" className="absolute inset-x-0 -bottom-px h-px bg-gold" />}
          </button>
        ))}
      </div>
      <div className="pt-10">
        {tab === "Wishlist" && <Wishlist />}
        {tab === "My Try-Ons" && <MyTryOns />}
        {tab === "Addresses" && <Addresses />}
        {tab === "Orders" && <Orders />}
      </div>
    </div>
  );
}

function Wishlist() {
  const { ids } = useWishlist();
  const { data } = useQuery(productsQuery);
  const list = (data ?? []).filter((p) => ids.has(p.id));
  if (!list.length) return <p className="text-muted-foreground">Tap the heart on any piece to save it here.</p>;
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4">
      {list.map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}
    </div>
  );
}

function Addresses() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["addresses"],
    queryFn: () => getMyAddresses(),
  });
  const [form, setForm] = useState({ full_name: "", phone: "", line1: "", city: "", state: "", pincode: "" });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(form.pincode)) { toast.error("Pincode must be 6 digits"); return; }
    if (!/^[6-9]\d{9}$/.test(form.phone)) { toast.error("Enter a valid 10-digit mobile number"); return; }
    try {
      await addMyAddress({ data: form });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't save address");
      return;
    }
    toast.success("Address saved");
    setForm({ full_name: "", phone: "", line1: "", city: "", state: "", pincode: "" });
    qc.invalidateQueries({ queryKey: ["addresses"] });
  };
  const del = async (id: string) => {
    await deleteMyAddress({ data: { id } });
    qc.invalidateQueries({ queryKey: ["addresses"] });
  };
  return (
    <div className="grid gap-12 md:grid-cols-2">
      <div className="space-y-4">
        {(data ?? []).length === 0 && <p className="text-muted-foreground">No saved addresses yet.</p>}
        {(data ?? []).map((a) => (
          <div key={a.id} className="border p-5 text-sm">
            <p className="font-semibold">{a.full_name} · {a.phone}</p>
            <p className="mt-1 text-muted-foreground">{a.line1}, {a.city}, {a.state} {a.pincode}</p>
            <button onClick={() => del(a.id)} className="link-lux mt-3 text-xs">Remove</button>
          </div>
        ))}
      </div>
      <form onSubmit={save} className="grid grid-cols-2 gap-4">
        {(Object.keys(form) as (keyof typeof form)[]).map((k) => (
          <label key={k} className={k === "line1" || k === "full_name" ? "col-span-2" : ""}>
            <span className="eyebrow text-muted-foreground">{k === "line1" ? "Address" : k.replace("_", " ")}</span>
            <input required value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-2 w-full border-b bg-transparent py-2 outline-none focus:border-gold" />
          </label>
        ))}
        <button className="col-span-2 mt-2 bg-primary py-3.5 text-sm font-semibold text-primary-foreground">Save address</button>
      </form>
    </div>
  );
}

function Orders() {
  const { data } = useQuery({
    queryKey: ["orders"],
    queryFn: () => getMyOrders(),
  });
  if (!data?.length) return <p className="text-muted-foreground">You haven't placed any orders yet.</p>;
  return (
    <ul className="divide-y border-y">
      {data.map((o) => (
        <li key={o.id} className="flex justify-between py-4 text-sm">
          <span>#{o.id.slice(0, 8).toUpperCase()} · {new Date(o.created_at).toLocaleDateString("en-IN")}</span>
          <span className="capitalize">{o.status} · {formatINR(o.total)}</span>
        </li>
      ))}
    </ul>
  );
}
