import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { createPurchaseOrder, getInventoryReport, listPurchaseOrders, listSuppliers, updatePurchaseOrder, type PurchaseOrder } from "@/lib/erp.functions";
import { AdminTitle, Empty, Gate, Panel, adminHead, btnCls, errMsg, inputCls } from "@/components/admin/AdminKit";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/purchase-orders")({
  head: adminHead("Purchase orders"),
  component: () => <Gate section="purchasing"><PurchaseOrders /></Gate>,
});

function PurchaseOrders() {
  const qc = useQueryClient();
  const pos = useQuery({ queryKey: ["admin-pos"], queryFn: () => listPurchaseOrders() });
  const sup = useQuery({ queryKey: ["admin-suppliers"], queryFn: () => listSuppliers() });
  const inv = useQuery({ queryKey: ["admin-inventory"], queryFn: () => getInventoryReport() });
  const [supplier, setSupplier] = useState("");
  const [expected, setExpected] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<string | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-pos"] }); qc.invalidateQueries({ queryKey: ["admin-inventory"] }); };
  const rows = [...(inv.data?.rows ?? [])].sort((a, b) => Number(b.low) - Number(a.low) || a.stock - b.stock);
  const lines = rows.filter((r) => (qty[r.variantId] ?? 0) > 0).map((r) => ({ productId: r.productId, variantId: r.variantId, qty: qty[r.variantId]!, cost: r.cost }));
  const create = async () => {
    try { await createPurchaseOrder({ data: { supplier_id: supplier, expected, lines } }); toast.success("Purchase order created"); setQty({}); refresh(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const fillLow = () => setQty(Object.fromEntries(rows.filter((r) => r.low).map((r) => [r.variantId, Math.max(1, r.lowStock * 2 - r.stock)])));
  return (
    <>
      <AdminTitle title="Purchase orders" sub="Draft → sent → received. Receiving adds stock automatically." />
      <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
        <div className="divide-y border">
          {pos.isLoading && <div className="shimmer m-3 h-24 bg-muted" />}
          {pos.data?.map((po) => <PoRow key={po.id} po={po} open={open === po.id} onToggle={() => setOpen(open === po.id ? null : po.id)} onDone={refresh} />)}
          {pos.data && !pos.data.length && <Empty>No purchase orders yet.</Empty>}
        </div>
        <Panel title="New purchase order">
          {sup.data && !sup.data.length ? (
            <p className="text-sm">Add a supplier first. <Link to="/admin/suppliers" className="underline">Go to suppliers</Link></p>
          ) : (
            <div className="grid gap-2">
              <select className={inputCls} value={supplier} onChange={(e) => setSupplier(e.target.value)} aria-label="Supplier">
                <option value="">Choose supplier</option>
                {sup.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <label className="text-xs text-muted-foreground">Expected delivery<input type="date" className={inputCls} value={expected} onChange={(e) => setExpected(e.target.value)} /></label>
              <button type="button" onClick={fillLow} className="border px-3 py-1 text-xs hover:border-foreground">Fill from reorder list</button>
              <div className="max-h-72 divide-y overflow-y-auto border">
                {rows.map((r) => (
                  <div key={r.variantId} className="flex items-center gap-2 px-2 py-1.5 text-xs">
                    <span className={`flex-1 truncate ${r.low ? "text-destructive" : ""}`}>{r.product} · {r.size} <span className="text-muted-foreground">({r.stock})</span></span>
                    <input type="number" min={0} className={`${inputCls} w-16 py-1`} aria-label={`Qty ${r.sku}`} value={qty[r.variantId] ?? ""} onChange={(e) => setQty({ ...qty, [r.variantId]: Number(e.target.value) })} />
                  </div>
                ))}
              </div>
              <p className="text-xs">{lines.length} sizes · {lines.reduce((s, l) => s + l.qty, 0)} pcs · {formatINR(lines.reduce((s, l) => s + l.qty * l.cost, 0))} at cost</p>
              <button className={btnCls} disabled={!supplier || !lines.length} onClick={create}>Create draft</button>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

function PoRow({ po, open, onToggle, onDone }: { po: PurchaseOrder; open: boolean; onToggle: () => void; onDone: () => void }) {
  const [rec, setRec] = useState<Record<string, number>>({});
  const act = async (action: "send" | "cancel" | "receive") => {
    try { await updatePurchaseOrder({ data: { id: po.id, action, receipt: rec } }); toast.success(action === "receive" ? "Stock received" : action === "send" ? "Marked as sent" : "Cancelled"); setRec({}); onDone(); }
    catch (e) { toast.error(errMsg(e)); }
  };
  const pcs = po.lines.reduce((s, l) => s + l.qty, 0), got = po.lines.reduce((s, l) => s + l.received, 0);
  return (
    <div>
      <button onClick={onToggle} className="flex w-full flex-wrap items-center gap-3 p-4 text-left text-sm hover:bg-muted/30">
        <span className="font-mono text-xs">{po.number}</span><span className="flex-1">{po.supplier_name}</span>
        <span className="text-xs text-muted-foreground">{got}/{pcs} pcs{po.expected && ` · due ${po.expected}`}</span>
        <span className="eyebrow bg-muted px-2 py-1 text-[0.6rem]">{po.status}</span>
      </button>
      {open && (
        <div className="bg-muted/20 p-4 text-sm">
          {po.lines.map((l) => (
            <div key={l.variantId} className="flex items-center gap-3 py-1">
              <span className="flex-1 font-mono text-xs">{l.sku}</span><span className="text-xs">{l.received}/{l.qty} received</span>
              {["sent", "partial"].includes(po.status) && l.received < l.qty && (
                <input type="number" min={0} max={l.qty - l.received} placeholder="arrived" aria-label={`Arrived ${l.sku}`} className={`${inputCls} w-20 py-1`} value={rec[l.variantId] ?? ""} onChange={(e) => setRec({ ...rec, [l.variantId]: Number(e.target.value) })} />
              )}
            </div>
          ))}
          <div className="mt-3 flex gap-2">
            {po.status === "draft" && <button className={btnCls} onClick={() => act("send")}>Mark sent to supplier</button>}
            {["sent", "partial"].includes(po.status) && <button className={btnCls} onClick={() => act("receive")}>Receive stock</button>}
            {["draft", "sent"].includes(po.status) && <button className="border px-3 py-1 text-xs" onClick={() => act("cancel")}>Cancel</button>}
          </div>
        </div>
      )}
    </div>
  );
}
