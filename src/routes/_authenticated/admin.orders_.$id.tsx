import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { adminGetOrder, adminUpdateOrder, createReturn } from "@/lib/erp.functions";
import { AdminTitle, Gate, Panel, adminHead, btnCls, errMsg, inputCls } from "@/components/admin/AdminKit";
import { ORDER_STATUSES } from "@/lib/roles";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/orders_/$id")({
  head: adminHead("Order"),
  component: () => <Gate section="orders"><OrderDetail /></Gate>,
});

function OrderDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["admin-order", id], queryFn: () => adminGetOrder({ data: { id } }) });
  const [note, setNote] = useState("");
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [reason, setReason] = useState("");
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-order", id] }); qc.invalidateQueries({ queryKey: ["admin-orders"] }); };
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); refresh(); } catch (e) { toast.error(errMsg(e)); }
  };
  if (error) return <p className="border p-8 text-center text-sm">{error.message}</p>;
  if (!data) return <div className="shimmer h-96 bg-muted" />;
  const { order: o, lines, settings, returns } = data;
  const tax = lines.reduce((s, l) => ({ cgst: s.cgst + l.cgst, sgst: s.sgst + l.sgst, igst: s.igst + l.igst, taxable: s.taxable + l.taxable }), { cgst: 0, sgst: 0, igst: 0, taxable: 0 });
  const invoiceNo = `${settings.invoice_prefix}-${o.created_at.slice(0, 4)}-${o.id.slice(0, 6).toUpperCase()}`;
  return (
    <>
      <div className="print:hidden">
        <Link to="/admin/orders" className="text-xs text-muted-foreground hover:underline">← All orders</Link>
        <AdminTitle title={`Order #${o.id.slice(0, 8).toUpperCase()}`} sub={`${new Date(o.created_at).toLocaleString("en-IN")} · ${o.email}`}
          action={<button onClick={() => window.print()} className={btnCls}>Print invoice & packing slip</button>} />
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Status" className="lg:col-span-2">
            <div className="flex flex-wrap gap-2">
              {ORDER_STATUSES.map((s) => (
                <button key={s} disabled={s === o.status} onClick={() => run(() => adminUpdateOrder({ data: { ids: [o.id], status: s } }), `Marked ${s}`)}
                  className={`border px-3 py-1 text-xs capitalize ${s === o.status ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground"}`}>{s}</button>
              ))}
            </div>
            <ol className="mt-4 space-y-1 border-l pl-4 text-xs">
              <li><span className="text-muted-foreground">{new Date(o.created_at).toLocaleString("en-IN")}</span> · Order placed</li>
              {(o.timeline ?? []).map((t, i) => <li key={i}><span className="text-muted-foreground">{new Date(t.at).toLocaleString("en-IN")}</span> · <span className="capitalize">{t.status}</span> by {t.by}</li>)}
            </ol>
          </Panel>
          <Panel title="Shipping">
            {o.address ? (
              <p className="text-sm leading-relaxed">{o.address.full_name}<br />{o.address.line1}<br />{o.address.city}, {o.address.state} {o.address.pincode}<br />{o.address.phone}</p>
            ) : <p className="text-sm text-muted-foreground">No address recorded.</p>}
            <div className="mt-4 grid gap-2">
              <input className={inputCls} placeholder={o.tracking?.courier || "Courier (e.g. Delhivery)"} value={courier} onChange={(e) => setCourier(e.target.value)} />
              <input className={inputCls} placeholder={o.tracking?.number || "Tracking number"} value={tracking} onChange={(e) => setTracking(e.target.value)} />
              <button className={btnCls} disabled={!courier && !tracking} onClick={() => run(() => adminUpdateOrder({ data: { ids: [o.id], courier, tracking, status: o.status === "packed" || o.status === "paid" ? "shipped" : undefined } }), "Tracking saved")}>Save tracking</button>
            </div>
          </Panel>
        </div>
        <Panel title="Items" className="mt-4">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-2">Item</th><th>Qty</th><th>GST</th><th className="text-right">Amount</th></tr></thead>
            <tbody className="divide-y">
              {lines.map((l, i) => <tr key={i}><td className="py-2">{l.product_name} · {l.size}</td><td>{l.qty}</td><td>{l.rate}%</td><td className="text-right">{formatINR(l.unit_price * l.qty)}</td></tr>)}
            </tbody>
          </table>
          <div className="mt-3 space-y-1 border-t pt-3 text-right text-sm">
            <p>Subtotal {formatINR(o.subtotal)}</p>
            {o.discount > 0 && <p>Discount −{formatINR(o.discount)}{o.coupon ? ` (${o.coupon})` : ""}</p>}
            <p>Shipping {formatINR(o.shipping)}</p>
            <p className="text-lg font-semibold">Total {formatINR(o.total)}</p>
            <p className="text-xs text-muted-foreground">Includes GST {formatINR(tax.cgst + tax.sgst + tax.igst)}</p>
          </div>
        </Panel>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Panel title="Staff notes">
            {(o.notes ?? []).map((n, i) => <p key={i} className="border-b py-2 text-sm">{n.text}<span className="block text-xs text-muted-foreground">{n.by} · {new Date(n.at).toLocaleString("en-IN")}</span></p>)}
            <textarea className={`${inputCls} mt-2`} rows={2} placeholder="Add a note" value={note} onChange={(e) => setNote(e.target.value)} />
            <button className={`${btnCls} mt-2`} disabled={!note.trim()} onClick={() => run(async () => { await adminUpdateOrder({ data: { ids: [o.id], note } }); setNote(""); }, "Note added")}>Add note</button>
          </Panel>
          <Panel title="Returns">
            {returns.map((r) => <p key={r.id} className="border-b py-2 text-sm"><span className="capitalize">{r.status}</span> · {formatINR(r.refund_amount)} — {r.reason}</p>)}
            <input className={`${inputCls} mt-2`} placeholder="Reason (e.g. size too small)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <button className={`${btnCls} mt-2`} disabled={!reason.trim()} onClick={() => run(async () => { await createReturn({ data: { order_id: o.id, reason } }); setReason(""); }, "Return request created")}>Start a return for all items</button>
          </Panel>
        </div>
      </div>

      {/* Printable tax invoice + packing slip */}
      <div className="hidden text-sm print:block">
        <h1 className="text-2xl">{settings.business_name} — Tax Invoice</h1>
        <p>Invoice {invoiceNo} · {new Date(o.created_at).toLocaleDateString("en-IN")}{settings.gstin && ` · GSTIN ${settings.gstin}`} · Place of supply: {o.address?.state ?? settings.state}</p>
        <p className="mt-2">Bill to: {o.address?.full_name ?? o.email}, {o.address?.line1} {o.address?.city} {o.address?.state} {o.address?.pincode}</p>
        <table className="mt-4 w-full border text-xs">
          <thead><tr className="border-b text-left"><th className="p-1">Item</th><th>Qty</th><th>Taxable</th><th>GST%</th><th>CGST</th><th>SGST</th><th>IGST</th><th>Total</th></tr></thead>
          <tbody>{lines.map((l, i) => <tr key={i} className="border-b"><td className="p-1">{l.product_name} ({l.size})</td><td>{l.qty}</td><td>{formatINR(l.taxable)}</td><td>{l.rate}</td><td>{formatINR(l.cgst)}</td><td>{formatINR(l.sgst)}</td><td>{formatINR(l.igst)}</td><td>{formatINR(l.unit_price * l.qty)}</td></tr>)}</tbody>
        </table>
        <p className="mt-2 text-right">Discount −{formatINR(o.discount)} · Shipping {formatINR(o.shipping)} · <b>Total {formatINR(o.total)}</b></p>
        <div className="mt-10 border-t-2 border-dashed pt-6" style={{ breakBefore: "page" }}>
          <h2 className="text-xl">Packing slip — #{o.id.slice(0, 8).toUpperCase()}</h2>
          <p>{o.address?.full_name} · {o.address?.phone}<br />{o.address?.line1}, {o.address?.city}, {o.address?.state} {o.address?.pincode}</p>
          <ul className="mt-3 list-disc pl-5">{lines.map((l, i) => <li key={i}>{l.qty} × {l.product_name} — size {l.size}</li>)}</ul>
        </div>
      </div>
    </>
  );
}
