import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { listSuppliers, saveSupplier, type Supplier } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Gate, Panel, adminHead, btnCls, errMsg, inputCls } from "@/components/admin/AdminKit";

export const Route = createFileRoute("/_authenticated/admin/suppliers")({
  head: adminHead("Suppliers"),
  component: () => <Gate section="suppliers"><Suppliers /></Gate>,
});

const blank = { name: "", gstin: "", contact: "", phone: "", email: "", lead_days: 14 };

function Suppliers() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-suppliers"], queryFn: () => listSuppliers() });
  const [form, setForm] = useState<Partial<Supplier>>(blank);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await saveSupplier({ data: form }); toast.success(form.id ? "Supplier updated" : "Supplier added"); setForm(blank); qc.invalidateQueries({ queryKey: ["admin-suppliers"] }); }
    catch (err) { toast.error(errMsg(err)); }
  };
  const f = (k: keyof Supplier, label: string, type = "text") => (
    <input className={inputCls} type={type} placeholder={label} aria-label={label} value={String(form[k] ?? "")} onChange={(e) => setForm({ ...form, [k]: type === "number" ? Number(e.target.value) : e.target.value })} />
  );
  return (
    <>
      <AdminTitle title="Suppliers" sub="Weavers, karigars and fabric houses you buy from" action={<CsvButton name="suppliers" rows={data ?? []} />} />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="divide-y border">
          {isLoading && <div className="shimmer m-3 h-24 bg-muted" />}
          {data?.map((s) => (
            <button key={s.id} onClick={() => setForm(s)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left text-sm hover:bg-muted/30">
              <span className="flex-1 font-medium">{s.name}<span className="block text-xs text-muted-foreground">{[s.contact, s.phone, s.email].filter(Boolean).join(" · ")}</span></span>
              {s.gstin && <span className="font-mono text-xs">{s.gstin}</span>}
              <span className="text-xs text-muted-foreground">{s.lead_days} day lead</span>
            </button>
          ))}
          {data && !data.length && <Empty>No suppliers yet. Add your first on the right.</Empty>}
        </div>
        <Panel title={form.id ? "Edit supplier" : "Add supplier"}>
          <form onSubmit={save} className="grid gap-2">
            {f("name", "Business name")}{f("gstin", "GSTIN")}{f("contact", "Contact person")}{f("phone", "Phone")}{f("email", "Email", "email")}
            <label className="text-xs text-muted-foreground">Lead time (days){f("lead_days", "Lead time", "number")}</label>
            <button className={btnCls}>{form.id ? "Save changes" : "Add supplier"}</button>
            {form.id && <button type="button" onClick={() => setForm(blank)} className="text-xs underline">Cancel</button>}
          </form>
        </Panel>
      </div>
    </>
  );
}
