import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { adminSearchOrders, adminUpdateOrder } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Gate, adminHead, errMsg, inputCls } from "@/components/admin/AdminKit";
import { ORDER_STATUSES } from "@/lib/roles";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/orders")({
  head: adminHead("Orders"),
  component: () => <Gate section="orders"><Orders /></Gate>,
});

const PAGE = 25;

function Orders() {
  const qc = useQueryClient();
  const [f, setF] = useState({ status: "", q: "", from: "", to: "", min: 0, city: "" });
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<"new" | "old" | "high" | "low">("new");
  const { data, isLoading } = useQuery({ queryKey: ["admin-orders", f], queryFn: () => adminSearchOrders({ data: f }) });
  const rows = [...(data ?? [])].sort((a, b) =>
    sort === "new" ? b.created_at.localeCompare(a.created_at) : sort === "old" ? a.created_at.localeCompare(b.created_at) : sort === "high" ? b.total - a.total : a.total - b.total,
  );
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);
  const set = (k: keyof typeof f, v: string | number) => { setF((p) => ({ ...p, [k]: v })); setPage(0); setSel(new Set()); };
  const bulk = async (status: string) => {
    try {
      const r = await adminUpdateOrder({ data: { ids: [...sel], status } });
      toast.success(`${r.updated} orders marked ${status}`);
      setSel(new Set());
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
    } catch (e) { toast.error(errMsg(e)); }
  };
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  return (
    <>
      <AdminTitle title="Orders" sub={`${rows.length} orders · ${formatINR(rows.reduce((s, o) => s + o.total, 0))}`}
        action={<CsvButton name="orders" rows={rows.map((o) => ({ id: o.id, date: o.created_at, email: o.email, name: o.address?.full_name ?? "", city: o.address?.city ?? "", state: o.address?.state ?? "", status: o.status, subtotal: o.subtotal, discount: o.discount, shipping: o.shipping, total: o.total }))} />} />
      <div className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <input className={`${inputCls} lg:col-span-2`} placeholder="Search ID, name, phone, email" value={f.q} onChange={(e) => set("q", e.target.value)} />
        <select className={inputCls} value={f.status} onChange={(e) => set("status", e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input type="date" className={inputCls} aria-label="From" value={f.from} onChange={(e) => set("from", e.target.value)} />
        <input type="date" className={inputCls} aria-label="To" value={f.to} onChange={(e) => set("to", e.target.value)} />
        <input className={inputCls} placeholder="City" value={f.city} onChange={(e) => set("city", e.target.value)} />
        <input type="number" className={inputCls} placeholder="Min ₹" value={f.min || ""} onChange={(e) => set("min", Number(e.target.value))} />
        <select className={inputCls} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="new">Newest first</option><option value="old">Oldest first</option>
          <option value="high">Highest value</option><option value="low">Lowest value</option>
        </select>
      </div>
      {sel.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 border border-gold bg-muted/40 p-3 text-sm">
          <span className="font-semibold">{sel.size} selected</span>
          {(["paid", "packed", "shipped", "delivered", "cancelled"] as const).map((s) => (
            <button key={s} onClick={() => bulk(s)} className="border bg-background px-3 py-1 text-xs capitalize hover:border-foreground">Mark {s}</button>
          ))}
          <button onClick={() => setSel(new Set())} className="ml-auto text-xs underline">Clear</button>
        </div>
      )}
      <div className="overflow-x-auto border">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="p-3"><input type="checkbox" aria-label="Select page" checked={shown.length > 0 && shown.every((o) => sel.has(o.id))} onChange={(e) => setSel(e.target.checked ? new Set([...sel, ...shown.map((o) => o.id)]) : new Set())} /></th>
              <th className="p-3">Order</th><th className="p-3">Date</th><th className="p-3">Customer</th><th className="p-3">City</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <tr><td colSpan={7}><div className="shimmer m-3 h-24 bg-muted" /></td></tr>}
            {shown.map((o) => (
              <tr key={o.id} className="hover:bg-muted/20">
                <td className="p-3"><input type="checkbox" aria-label={`Select ${o.id}`} checked={sel.has(o.id)} onChange={() => toggle(o.id)} /></td>
                <td className="p-3"><Link to="/admin/orders/$id" params={{ id: o.id }} className="font-mono text-xs underline-offset-2 hover:underline">#{o.id.slice(0, 8).toUpperCase()}</Link></td>
                <td className="p-3 text-muted-foreground">{new Date(o.created_at).toLocaleDateString("en-IN")}</td>
                <td className="p-3">{o.address?.full_name || o.email}</td>
                <td className="p-3 text-muted-foreground">{o.address?.city ?? "—"}</td>
                <td className="p-3"><span className="eyebrow bg-muted px-2 py-1 text-[0.6rem]">{o.status}</span></td>
                <td className="p-3 text-right font-semibold">{formatINR(o.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.length === 0 && <Empty>No orders match these filters.</Empty>}
      </div>
      {rows.length > PAGE && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs">
          <button disabled={!page} onClick={() => setPage(page - 1)} className="border px-3 py-1 disabled:opacity-40">Previous</button>
          <span>Page {page + 1} of {Math.ceil(rows.length / PAGE)}</span>
          <button disabled={(page + 1) * PAGE >= rows.length} onClick={() => setPage(page + 1)} className="border px-3 py-1 disabled:opacity-40">Next</button>
        </div>
      )}
    </>
  );
}
