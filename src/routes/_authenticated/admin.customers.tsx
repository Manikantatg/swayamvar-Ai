import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listCustomers } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Gate, Stat, adminHead, inputCls } from "@/components/admin/AdminKit";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/customers")({
  head: adminHead("Customers"),
  component: () => <Gate section="customers"><Customers /></Gate>,
});

const SEGMENT_LABEL: Record<string, string> = { vip: "VIP", repeat: "Repeat", at_risk: "At risk", new: "New", prospect: "No orders yet" };
const PAGE = 30;

function Customers() {
  const { data, isLoading } = useQuery({ queryKey: ["admin-customers"], queryFn: () => listCustomers() });
  const [q, setQ] = useState("");
  const [seg, setSeg] = useState("");
  const [page, setPage] = useState(0);
  const rows = (data ?? []).filter((c) => (!seg || c.segment === seg) && (!q || [c.name, c.email, c.phone, c.city, ...c.tags].some((v) => v.toLowerCase().includes(q.toLowerCase()))));
  const count = (s: string) => (data ?? []).filter((c) => c.segment === s).length;
  return (
    <>
      <AdminTitle title="Customers" sub={`${data?.length ?? 0} people · lifetime ${formatINR((data ?? []).reduce((s, c) => s + c.spend, 0))}`}
        action={<CsvButton name={`customers${seg ? `-${seg}` : ""}`} rows={rows.map(({ key, tags, ...c }) => ({ ...c, segment: SEGMENT_LABEL[c.segment], tags: tags.join(" ") }))} />} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {Object.entries(SEGMENT_LABEL).map(([k, l]) => (
          <button key={k} onClick={() => { setSeg(seg === k ? "" : k); setPage(0); }} className={`text-left ${seg === k ? "ring-2 ring-primary" : ""}`}>
            <Stat label={l} value={count(k)} />
          </button>
        ))}
      </div>
      <input className={`${inputCls} mb-3 max-w-md`} placeholder="Search name, email, phone, city, tag" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      <p className="mb-3 text-xs text-muted-foreground">Tip: filter a segment, then CSV to export it for a WhatsApp or email campaign.</p>
      <div className="overflow-x-auto border">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
            <tr><th className="p-3">Customer</th><th className="p-3">City</th><th className="p-3">Segment</th><th className="p-3">Orders</th><th className="p-3">Last order</th><th className="p-3 text-right">Lifetime</th></tr>
          </thead>
          <tbody className="divide-y">
            {isLoading && <tr><td colSpan={6}><div className="shimmer m-3 h-24 bg-muted" /></td></tr>}
            {rows.slice(page * PAGE, page * PAGE + PAGE).map((c) => (
              <tr key={c.key} className="hover:bg-muted/20">
                <td className="p-3"><Link to="/admin/customers/$key" params={{ key: c.key }} className="font-medium hover:underline">{c.name || c.email || "Unnamed"}</Link><span className="block text-xs text-muted-foreground">{c.email}</span></td>
                <td className="p-3 text-muted-foreground">{c.city || "—"}</td>
                <td className="p-3"><span className="eyebrow bg-muted px-2 py-1 text-[0.6rem]">{SEGMENT_LABEL[c.segment]}</span></td>
                <td className="p-3">{c.orders}</td>
                <td className="p-3 text-muted-foreground">{c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString("en-IN") : "—"}</td>
                <td className="p-3 text-right font-semibold">{formatINR(c.spend)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data && !rows.length && <Empty>No customers match.</Empty>}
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
