import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { listReturns, setReturnStatus } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Gate, Stat, adminHead, errMsg } from "@/components/admin/AdminKit";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/returns")({
  head: adminHead("Returns & refunds"),
  component: () => <Gate section="returns"><Returns /></Gate>,
});

function Returns() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("requested");
  const { data, isLoading } = useQuery({ queryKey: ["admin-returns"], queryFn: () => listReturns() });
  const act = async (id: string, status: "approved" | "rejected" | "refunded") => {
    try { await setReturnStatus({ data: { id, status } }); toast.success(`Return ${status}`); qc.invalidateQueries({ queryKey: ["admin-returns"] }); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const rows = (data ?? []).filter((r) => !tab || r.status === tab);
  const sum = (s: string) => (data ?? []).filter((r) => r.status === s).reduce((a, r) => a + r.refund_amount, 0);
  return (
    <>
      <AdminTitle title="Returns & refunds" sub="Start a return from any order page. Approving puts the items back in stock." action={<CsvButton name="returns" rows={(data ?? []).map(({ items, ...r }) => ({ ...r, items: items.map((i) => `${i.qty}x ${i.product_name} ${i.size}`).join("; ") }))} />} />
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Stat label="Waiting" value={(data ?? []).filter((r) => r.status === "requested").length} />
        <Stat label="Approved, to refund" value={formatINR(sum("approved"))} />
        <Stat label="Refunded" value={formatINR(sum("refunded"))} />
      </div>
      <div className="mb-3 flex gap-1">
        {[["requested", "Waiting"], ["approved", "Approved"], ["refunded", "Refunded"], ["rejected", "Rejected"], ["", "All"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k!)} className={`border px-3 py-1 text-xs ${tab === k ? "border-primary bg-primary text-primary-foreground" : ""}`}>{l}</button>
        ))}
      </div>
      <div className="divide-y border">
        {isLoading && <div className="shimmer m-3 h-24 bg-muted" />}
        {rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
            <div className="min-w-0 flex-1">
              <Link to="/admin/orders/$id" params={{ id: r.order_id }} className="font-mono text-xs hover:underline">Order #{r.order_id.slice(0, 8).toUpperCase()}</Link>
              <p className="mt-1">{r.reason}</p>
              <p className="text-xs text-muted-foreground">{r.items.map((i) => `${i.qty}× ${i.product_name} (${i.size})`).join(", ")} · {new Date(r.created_at).toLocaleDateString("en-IN")}</p>
            </div>
            <span className="font-semibold">{formatINR(r.refund_amount)}</span>
            <span className="eyebrow bg-muted px-2 py-1 text-[0.6rem]">{r.status}</span>
            {r.status === "requested" && <>
              <button onClick={() => act(r.id, "approved")} className="border border-primary px-3 py-1 text-xs">Approve & restock</button>
              <button onClick={() => act(r.id, "rejected")} className="border px-3 py-1 text-xs">Reject</button>
            </>}
            {r.status === "approved" && <button onClick={() => act(r.id, "refunded")} className="bg-primary px-3 py-1 text-xs text-primary-foreground">Mark refunded</button>}
          </div>
        ))}
        {data && !rows.length && <Empty>Nothing here.</Empty>}
      </div>
    </>
  );
}
