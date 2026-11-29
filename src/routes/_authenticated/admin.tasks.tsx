import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { listAbandonedCarts, listTasks, saveTask } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Gate, Panel, adminHead, btnCls, errMsg, inputCls } from "@/components/admin/AdminKit";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/tasks")({
  head: adminHead("Follow-ups"),
  component: () => <Gate section="crm"><Tasks /></Gate>,
});

function Tasks() {
  const qc = useQueryClient();
  const tasks = useQuery({ queryKey: ["admin-tasks"], queryFn: () => listTasks() });
  const carts = useQuery({ queryKey: ["admin-carts"], queryFn: () => listAbandonedCarts() });
  const [form, setForm] = useState({ title: "", assignee: "", due: "" });
  const [showDone, setShowDone] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); qc.invalidateQueries({ queryKey: ["admin-tasks"] }); } catch (e) { toast.error(errMsg(e)); }
  };
  const list = (tasks.data ?? []).filter((t) => showDone || !t.done);
  return (
    <>
      <AdminTitle title="Follow-ups & abandoned bags" sub="Tasks for your team, and shoppers who left items in their bag." />
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Panel title={`Follow-ups (${(tasks.data ?? []).filter((t) => !t.done).length} open)`} action={<label className="text-xs"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show done</label>}>
          <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_180px_140px_auto]" onSubmit={(e) => { e.preventDefault(); void run(async () => { await saveTask({ data: form }); setForm({ title: "", assignee: "", due: "" }); }, "Follow-up added"); }}>
            <input className={inputCls} placeholder="What needs doing?" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <input className={inputCls} placeholder="Assign to (email)" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} />
            <input type="date" className={inputCls} aria-label="Due" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} />
            <button className={btnCls} disabled={!form.title.trim()}>Add</button>
          </form>
          <div className="divide-y">
            {tasks.isLoading && <div className="shimmer h-24 bg-muted" />}
            {list.map((t) => (
              <label key={t.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <input type="checkbox" checked={t.done} onChange={() => run(() => saveTask({ data: { id: t.id, done: !t.done } }), t.done ? "Reopened" : "Done")} />
                <span className={`flex-1 ${t.done ? "text-muted-foreground line-through" : ""}`}>{t.title}
                  {t.customer && <Link to="/admin/customers/$key" params={{ key: t.customer }} className="ml-2 text-xs text-gold hover:underline">{t.customer_label || "customer"}</Link>}
                </span>
                <span className="text-xs text-muted-foreground">{t.assignee}</span>
                <span className={`text-xs ${!t.done && t.due < today ? "font-semibold text-destructive" : "text-muted-foreground"}`}>{t.due}</span>
              </label>
            ))}
            {tasks.data && !list.length && <Empty>No open follow-ups.</Empty>}
          </div>
        </Panel>
        <Panel title="Abandoned bags" action={<CsvButton name="abandoned-bags" rows={(carts.data ?? []).map((c) => ({ email: c.email, value: c.value, items: c.items.map((i) => `${i.qty}x ${i.name} ${i.size}`).join("; "), updated: c.updated_at }))} />}>
          <p className="mb-3 text-xs text-muted-foreground">Signed-in shoppers whose bag hasn't changed for 2+ hours.</p>
          {(carts.data ?? []).map((c) => (
            <div key={c.id} className="border-b py-2 text-sm">
              <div className="flex justify-between"><Link to="/admin/customers/$key" params={{ key: c.id }} className="font-medium hover:underline">{c.email}</Link><span className="font-semibold">{formatINR(c.value)}</span></div>
              <p className="text-xs text-muted-foreground">{c.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
              <div className="mt-1 flex gap-2">
                <a href={`mailto:${c.email}?subject=${encodeURIComponent("Your Swayamvar bag is waiting")}`} className="text-xs underline">Email</a>
                <button className="text-xs underline" onClick={() => run(() => saveTask({ data: { title: `Follow up on bag worth ${formatINR(c.value)}`, customer: c.id, customer_label: c.email } }), "Follow-up added")}>Add follow-up</button>
              </div>
            </div>
          ))}
          {carts.data && !carts.data.length && <Empty>No abandoned bags.</Empty>}
        </Panel>
      </div>
    </>
  );
}
