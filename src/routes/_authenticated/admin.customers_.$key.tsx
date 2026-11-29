import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { addCustomerNote, getCustomer, saveTask, setCustomerTags } from "@/lib/erp.functions";
import { AdminTitle, Gate, Panel, Stat, adminHead, btnCls, errMsg, inputCls } from "@/components/admin/AdminKit";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/customers_/$key")({
  head: adminHead("Customer"),
  component: () => <Gate section="customers"><Customer /></Gate>,
});

const SEG: Record<string, string> = { vip: "VIP", repeat: "Repeat", at_risk: "At risk", new: "New", prospect: "No orders yet" };

function Customer() {
  const { key } = Route.useParams();
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["admin-customer", key], queryFn: () => getCustomer({ data: { key } }) });
  const [note, setNote] = useState("");
  const [tag, setTag] = useState("");
  const [task, setTask] = useState({ title: "", due: "" });
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); qc.invalidateQueries({ queryKey: ["admin-customer", key] }); qc.invalidateQueries({ queryKey: ["admin-customers"] }); }
    catch (e) { toast.error(errMsg(e)); }
  };
  if (error) return <p className="border p-8 text-center text-sm">{error.message}</p>;
  if (!data) return <div className="shimmer h-96 bg-muted" />;
  const c = data.customer;
  const label = c.name || c.email;
  return (
    <>
      <Link to="/admin/customers" className="text-xs text-muted-foreground hover:underline">← All customers</Link>
      <AdminTitle title={label || "Customer"} sub={[c.email, c.phone, c.city].filter(Boolean).join(" · ")}
        action={c.phone ? <a className={btnCls} href={`https://wa.me/91${c.phone.replace(/\D/g, "").slice(-10)}`} target="_blank" rel="noreferrer">WhatsApp</a> : undefined} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Segment" value={SEG[c.segment]} />
        <Stat label="Lifetime" value={formatINR(c.spend)} />
        <Stat label="Orders" value={c.orders} />
        <Stat label="Try-ons" value={data.tryons} />
        <Stat label="In bag now" value={formatINR(data.cart.reduce((s, i) => s + i.price * i.qty, 0))} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Orders" className="lg:col-span-2">
          {data.orders.map((o) => (
            <Link key={o.id} to="/admin/orders/$id" params={{ id: o.id }} className="flex justify-between border-b py-2 text-sm hover:bg-muted/30">
              <span className="font-mono text-xs">#{o.id.slice(0, 8).toUpperCase()} · {new Date(o.created_at).toLocaleDateString("en-IN")}</span>
              <span className="eyebrow text-[0.6rem]">{o.status}</span><span className="font-semibold">{formatINR(o.total)}</span>
            </Link>
          ))}
          {!data.orders.length && <p className="text-sm text-muted-foreground">No orders yet.</p>}
        </Panel>
        <Panel title="Tags">
          <div className="flex flex-wrap gap-1">
            {c.tags.map((t) => (
              <button key={t} onClick={() => run(() => setCustomerTags({ data: { key, tags: c.tags.filter((x) => x !== t) } }), "Tag removed")} className="bg-muted px-2 py-1 text-xs hover:line-through">{t} ×</button>
            ))}
          </div>
          <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (tag.trim()) void run(async () => { await setCustomerTags({ data: { key, tags: [...c.tags, tag] } }); setTag(""); }, "Tag added"); }}>
            <input className={inputCls} placeholder="e.g. groom, wedding-dec" value={tag} onChange={(e) => setTag(e.target.value)} />
            <button className={btnCls}>Add</button>
          </form>
          <p className="eyebrow mt-5 text-[0.6rem] text-muted-foreground">Wishlist</p>
          <p className="text-sm">{data.wishlist.join(", ") || "—"}</p>
          <p className="eyebrow mt-4 text-[0.6rem] text-muted-foreground">Bag</p>
          <p className="text-sm">{data.cart.map((i) => `${i.qty}× ${i.name} (${i.size})`).join(", ") || "—"}</p>
          <p className="eyebrow mt-4 text-[0.6rem] text-muted-foreground">Addresses</p>
          {data.addresses.map((a) => <p key={a.id} className="text-sm">{a.line1}, {a.city} {a.pincode}</p>)}
        </Panel>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Add note">
          <textarea className={inputCls} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Wedding on 12 Dec, prefers ivory…" />
          <button className={`${btnCls} mt-2`} disabled={!note.trim()} onClick={() => run(async () => { await addCustomerNote({ data: { key, text: note } }); setNote(""); }, "Note saved")}>Save note</button>
        </Panel>
        <Panel title="Follow-ups">
          {data.tasks.map((t) => (
            <label key={t.id} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={t.done} onChange={() => run(() => saveTask({ data: { id: t.id, done: !t.done } }), "Updated")} />
              <span className={t.done ? "line-through text-muted-foreground" : ""}>{t.title}</span><span className="ml-auto text-xs text-muted-foreground">{t.due}</span>
            </label>
          ))}
          <input className={`${inputCls} mt-2`} placeholder="Call about sherwani fitting" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} />
          <input type="date" className={`${inputCls} mt-2`} value={task.due} onChange={(e) => setTask({ ...task, due: e.target.value })} aria-label="Due date" />
          <button className={`${btnCls} mt-2`} disabled={!task.title.trim()} onClick={() => run(async () => { await saveTask({ data: { ...task, customer: key, customer_label: label } }); setTask({ title: "", due: "" }); }, "Follow-up added")}>Add follow-up</button>
        </Panel>
        <Panel title="Activity">
          <ol className="max-h-80 space-y-2 overflow-y-auto border-l pl-3 text-xs">
            {data.timeline.map((t, i) => <li key={i}><span className="text-muted-foreground">{new Date(t.at).toLocaleString("en-IN")}</span><br />{t.text}</li>)}
            {!data.timeline.length && <li className="text-muted-foreground">No activity yet.</li>}
          </ol>
        </Panel>
      </div>
    </>
  );
}
