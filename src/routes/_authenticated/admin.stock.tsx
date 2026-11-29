import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { listStock, recordStockMovement } from "@/lib/admin.functions";
import { AdminTitle, Gate, adminHead, btnCls, inputCls } from "@/components/admin/AdminKit";

export const Route = createFileRoute("/_authenticated/admin/stock")({
  head: adminHead("Stock movements"),
  component: () => <Gate section="stock"><Stock /></Gate>,
});

const KINDS = [
  { v: "restock", l: "Restock (+)", sign: 1 },
  { v: "return", l: "Return (+)", sign: 1 },
  { v: "sale", l: "Offline sale (−)", sign: -1 },
  { v: "adjustment", l: "Adjustment (±)", sign: 0 },
] as const;

function Stock() {
  const qc = useQueryClient();
  const [variantId, setVariantId] = useState("");
  const [kind, setKind] = useState<(typeof KINDS)[number]["v"]>("restock");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: stock } = useQuery({ queryKey: ["admin-stock"], queryFn: () => listStock() });
  const variants = stock?.variants;
  const moves = stock?.moves as
    | { id: string; created_at: string; sku: string; product_name: string; kind: string; delta: number; reason: string | null }[]
    | undefined;
  const sel = variants?.find((v) => v.id === variantId);
  const k = KINDS.find((x) => x.v === kind)!;
  const delta = k.sign === 0 ? qty : k.sign * Math.abs(qty);

  const submit = async () => {
    if (!sel) return void toast.error("Choose a SKU");
    if (!delta) return void toast.error("Quantity can't be zero");
    setBusy(true);
    try {
      await recordStockMovement({ data: { productId: sel.productId, variantId: sel.id, kind, delta, reason } });
    } catch (e) {
      setBusy(false);
      return void toast.error(e instanceof Error ? e.message : "Couldn't record the movement");
    }
    setBusy(false);
    toast.success(`${sel.sku}: ${sel.stock} → ${sel.stock + delta}`);
    setReason("");
    qc.invalidateQueries({ queryKey: ["admin-stock"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  };

  return (
    <>
      <AdminTitle title="Stock movements" sub="Every stock change is recorded here." />
      <div className="grid gap-3 border bg-card p-5 md:grid-cols-[2fr_1fr_100px_2fr_auto] md:items-end">
        <label><span className="mb-1 block text-xs text-muted-foreground">SKU</span>
          <select className={inputCls} value={variantId} onChange={(e) => setVariantId(e.target.value)}>
            <option value="">Choose…</option>
            {variants?.map((v) => <option key={v.id} value={v.id}>{v.sku} · {v.productName} · {v.size} ({v.stock})</option>)}
          </select>
        </label>
        <label><span className="mb-1 block text-xs text-muted-foreground">Type</span>
          <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>{KINDS.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select>
        </label>
        <label><span className="mb-1 block text-xs text-muted-foreground">Qty</span><input type="number" className={inputCls} value={qty} onChange={(e) => setQty(Number(e.target.value))} /></label>
        <label><span className="mb-1 block text-xs text-muted-foreground">Reason</span><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="New shipment from Lucknow" /></label>
        <button className={btnCls} disabled={busy} onClick={submit}>Record</button>
      </div>
      {sel && <p className="mt-2 text-xs text-muted-foreground">New stock will be {sel.stock + delta}.</p>}
      <div className="mt-8 overflow-x-auto border">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider"><tr><th className="p-3">When</th><th>SKU</th><th>Type</th><th>Change</th><th>Reason</th></tr></thead>
          <tbody>
            {moves?.map((m) => {
              return (
                <tr key={m.id} className="border-t">
                  <td className="p-3 text-xs">{new Date(m.created_at).toLocaleString("en-IN")}</td>
                  <td>{m.sku} <span className="text-muted-foreground">{m.product_name}</span></td>
                  <td className="capitalize">{m.kind}</td>
                  <td className={m.delta > 0 ? "text-emerald-700" : "text-primary"}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                  <td className="text-muted-foreground">{m.reason}</td>
                </tr>
              );
            })}
            {moves?.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No movements yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
