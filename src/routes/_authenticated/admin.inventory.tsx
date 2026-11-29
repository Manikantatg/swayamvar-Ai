import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { getInventoryReport, setCostPrice, setLowStockLimit } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Gate, Panel, Stat, adminHead, errMsg, inputCls, useMyRoles } from "@/components/admin/AdminKit";
import { canEditProducts } from "@/lib/roles";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/inventory")({
  head: adminHead("Stock health"),
  component: () => <Gate section="stock"><Inventory /></Gate>,
});

function Inventory() {
  const qc = useQueryClient();
  const { roles } = useMyRoles();
  const { data, isLoading } = useQuery({ queryKey: ["admin-inventory"], queryFn: () => getInventoryReport() });
  const [onlyLow, setOnlyLow] = useState(true);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); qc.invalidateQueries({ queryKey: ["admin-inventory"] }); } catch (e) { toast.error(errMsg(e)); }
  };
  const rows = (data?.rows ?? []).filter((r) => !onlyLow || r.low).sort((a, b) => a.stock - b.stock);
  const products = [...new Map((data?.rows ?? []).map((r) => [r.productId, r])).values()];
  return (
    <>
      <AdminTitle title="Stock health" sub="Low stock, reorder list, stock value and slow sellers"
        action={<Link to="/admin/purchase-orders" className="bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">New purchase order</Link>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Low-stock sizes" value={data?.lowCount ?? "—"} />
        <Stat label="Stock value (cost)" value={data ? formatINR(data.stockValue) : "—"} />
        <Stat label="Stock value (retail)" value={data ? formatINR(data.retailValue) : "—"} />
        <Stat label="No sales in 60 days" value={data?.deadStock.length ?? "—"} />
      </div>
      <Panel title={onlyLow ? "Reorder list" : "All sizes"} className="mt-4"
        action={<div className="flex items-center gap-3"><label className="text-xs"><input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} /> Low only</label><CsvButton name="stock" rows={rows} /></div>}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">SKU</th><th>Product</th><th>Size</th><th>In stock</th><th>Alert at</th><th className="text-right">Value</th></tr></thead>
            <tbody className="divide-y">
              {isLoading && <tr><td colSpan={6}><div className="shimmer h-20 bg-muted" /></td></tr>}
              {rows.map((r) => (
                <tr key={r.variantId}>
                  <td className="py-2 font-mono text-xs">{r.sku}</td><td>{r.product}</td><td>{r.size}</td>
                  <td className={r.low ? "font-semibold text-destructive" : ""}>{r.stock}</td>
                  <td><input type="number" min={0} defaultValue={r.lowStock} aria-label={`Alert level for ${r.sku}`} className={`${inputCls} w-20 py-1`}
                    onBlur={(e) => Number(e.target.value) !== r.lowStock && run(() => setLowStockLimit({ data: { productId: r.productId, variantId: r.variantId, limit: Number(e.target.value) } }), "Alert level saved")} /></td>
                  <td className="text-right">{formatINR(r.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && !rows.length && <Empty>All sizes are above their alert level.</Empty>}
        </div>
      </Panel>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Cost prices (for margin)">
          <p className="mb-2 text-xs text-muted-foreground">What you pay per piece. Used for stock value and profit.</p>
          <div className="max-h-96 divide-y overflow-y-auto">
            {products.map((p) => (
              <div key={p.productId} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="truncate">{p.product}</span>
                <input type="number" min={0} defaultValue={p.cost || ""} placeholder="₹" disabled={!canEditProducts(roles)} aria-label={`Cost of ${p.product}`} className={`${inputCls} w-28 py-1`}
                  onBlur={(e) => Number(e.target.value) !== p.cost && run(() => setCostPrice({ data: { productId: p.productId, cost: Number(e.target.value) } }), "Cost saved")} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Slow sellers (no sales in 60 days)" action={<CsvButton name="dead-stock" rows={data?.deadStock ?? []} />}>
          {(data?.deadStock ?? []).map((d) => <p key={d.id} className="flex justify-between border-b py-2 text-sm"><span>{d.name}</span><span>{d.units} pcs</span></p>)}
          {data && !data.deadStock.length && <Empty>Everything is selling.</Empty>}
        </Panel>
      </div>
    </>
  );
}
