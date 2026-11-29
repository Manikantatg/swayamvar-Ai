import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  BarChart3, Boxes, ClipboardList, FileText, Landmark, LayoutTemplate, ListTodo, Package, Search, Settings,
  Tag, Truck, Undo2, UserRound, Users, Warehouse, X, PhoneCall, Megaphone,
} from "lucide-react";
import { useMyRoles, adminHead } from "@/components/admin/AdminKit";
import { canAccess, ROLE_LABELS, type AdminSection } from "@/lib/roles";
import { adminSearch } from "@/lib/erp.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: adminHead("Dashboard"),
  component: AdminLayout,
});

type L = { to: string; label: string; section: AdminSection; icon: typeof BarChart3 };
const groups: { name: string; links: L[] }[] = [
  { name: "Overview", links: [{ to: "/admin", label: "Analytics", section: "dashboard", icon: BarChart3 }] },
  { name: "Sales", links: [
    { to: "/admin/orders", label: "Orders", section: "orders", icon: ClipboardList },
    { to: "/admin/returns", label: "Returns & refunds", section: "returns", icon: Undo2 },
  ] },
  { name: "Inventory", links: [
    { to: "/admin/products", label: "Products & SKUs", section: "products", icon: Package },
    { to: "/admin/inventory", label: "Stock health", section: "stock", icon: Warehouse },
    { to: "/admin/stock", label: "Stock movements", section: "stock", icon: Boxes },
    { to: "/admin/suppliers", label: "Suppliers", section: "suppliers", icon: Truck },
    { to: "/admin/purchase-orders", label: "Purchase orders", section: "purchasing", icon: FileText },
  ] },
  { name: "Customers", links: [
    { to: "/admin/customers", label: "Customers", section: "customers", icon: UserRound },
    { to: "/admin/tasks", label: "Follow-ups & bags", section: "crm", icon: ListTodo },
    { to: "/admin/calls", label: "AI calls", section: "calls", icon: PhoneCall },
  ] },
  { name: "Marketing", links: [
    { to: "/admin/marketing", label: "Ads & reach", section: "marketing", icon: Megaphone },
    { to: "/admin/coupons", label: "Coupons", section: "coupons", icon: Tag },
    { to: "/admin/content", label: "Homepage", section: "content", icon: LayoutTemplate },
  ] },
  { name: "Finance", links: [{ to: "/admin/finance", label: "GST & P&L", section: "finance", icon: Landmark }] },
  { name: "Settings", links: [
    { to: "/admin/settings", label: "Store settings", section: "settings", icon: Settings },
    { to: "/admin/staff", label: "Staff & roles", section: "staff", icon: Users },
    { to: "/admin/audit", label: "Audit log", section: "audit", icon: FileText },
  ] },
];

function AdminLayout() {
  const { roles, loading } = useMyRoles();
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen(true); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  if (loading) return <div className="mx-auto max-w-7xl px-6 py-16"><div className="shimmer h-96 bg-muted" /></div>;
  if (!roles.length)
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="text-4xl">Staff only</h1>
        <p className="mt-3 text-sm text-muted-foreground">Your account doesn't have a staff role. Ask a Super Admin to add you.</p>
        <Link to="/" className="mt-6 inline-block bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Back to the store</Link>
      </div>
    );
  return (
    <div className="mx-auto grid max-w-[1400px] gap-6 px-4 py-8 md:grid-cols-[230px_1fr] md:px-8">
      <aside className="md:sticky md:top-28 md:max-h-[calc(100vh-8rem)] md:self-start md:overflow-y-auto">
        <p className="eyebrow text-gold">Swayamvar back office</p>
        <p className="mt-1 text-xs text-muted-foreground">{roles.map((r) => ROLE_LABELS[r]).join(", ")}</p>
        <button onClick={() => setSearchOpen(true)} className="mt-4 flex w-full items-center gap-2 border bg-background px-3 py-2 text-left text-xs text-muted-foreground hover:border-gold">
          <Search className="h-3.5 w-3.5" /> Search… <span className="ml-auto font-mono text-[0.6rem]">Ctrl K</span>
        </button>
        <nav className="mt-4 flex gap-1 overflow-x-auto pb-2 md:flex-col md:gap-0 md:pb-0">
          {groups.map((g) => {
            const visible = g.links.filter((l) => canAccess(roles, l.section));
            if (!visible.length) return null;
            return (
              <div key={g.name} className="flex shrink-0 gap-1 md:mt-4 md:flex-col">
                <p className="eyebrow hidden px-3 pb-1 text-[0.55rem] text-muted-foreground md:block">{g.name}</p>
                {visible.map((l) => (
                  <Link key={l.to} to={l.to} activeOptions={{ exact: l.to === "/admin" }}
                    className="flex shrink-0 items-center gap-2 px-3 py-2 text-sm transition-colors hover:bg-muted"
                    activeProps={{ className: "bg-primary text-primary-foreground hover:bg-primary" }}>
                    <l.icon className="h-4 w-4" /> {l.label}
                  </Link>
                ))}
              </div>
            );
          })}
        </nav>
      </aside>
      <section className="min-w-0"><Outlet /></section>
      {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [deb, setDeb] = useState("");
  const navigate = useNavigate();
  useEffect(() => { const t = setTimeout(() => setDeb(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { data, isFetching } = useQuery({ queryKey: ["admin-search", deb], queryFn: () => adminSearch({ data: { q: deb } }), enabled: deb.length >= 2 });
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/40 p-4 pt-[12vh]" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search admin">
      <div className="w-full max-w-xl border bg-background shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b px-4">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Escape" && onClose()}
            placeholder="Order ID, customer name, phone, email, SKU…" className="w-full bg-transparent py-4 text-sm outline-none" />
          <button onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        <div className="max-h-[50vh] overflow-y-auto">
          {deb.length < 2 && <p className="p-6 text-center text-xs text-muted-foreground">Type at least 2 characters</p>}
          {deb.length >= 2 && isFetching && !data && <div className="shimmer m-4 h-20 bg-muted" />}
          {data?.length === 0 && <p className="p-6 text-center text-xs text-muted-foreground">No matches</p>}
          {data?.map((r, i) => (
            <button key={i} onClick={() => { onClose(); void navigate({ to: r.to, params: r.params as never }); }}
              className="flex w-full items-center gap-3 border-b px-4 py-3 text-left text-sm hover:bg-muted">
              <span className="eyebrow w-16 text-[0.55rem] text-gold">{r.kind}</span>
              <span className="font-medium">{r.label}</span>
              <span className="ml-auto truncate text-xs text-muted-foreground">{r.sub}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
