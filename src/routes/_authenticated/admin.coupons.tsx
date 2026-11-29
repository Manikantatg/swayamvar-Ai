import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { adminListCoupons, saveCoupon } from "@/lib/admin.functions";
import { AdminTitle, Gate, adminHead, btnCls, inputCls } from "@/components/admin/AdminKit";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/coupons")({
  head: adminHead("Coupons"),
  component: () => <Gate section="coupons"><Coupons /></Gate>,
});

function Coupons() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ code: "", percent_off: 10, min_subtotal: 0 });
  const { data } = useQuery({ queryKey: ["admin-coupons"], queryFn: () => adminListCoupons() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-coupons"] });
  const save = async () => {
    const code = form.code.trim().toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return void toast.error("Code: 3–20 letters or numbers");
    if (form.percent_off < 1 || form.percent_off > 90) return void toast.error("Discount must be 1–90%");
    try {
      await saveCoupon({ data: { code, percent_off: form.percent_off, min_subtotal: form.min_subtotal, active: true } });
    } catch (e) {
      return void toast.error(e instanceof Error ? e.message : "Couldn't save the code");
    }
    toast.success(`${code} saved`);
    setForm({ code: "", percent_off: 10, min_subtotal: 0 });
    refresh();
  };
  const toggle = async (code: string, active: boolean) => {
    const c = data?.find((x) => x.code === code);
    if (!c) return;
    try {
      await saveCoupon({ data: { code, percent_off: c.percent_off, min_subtotal: c.min_subtotal, active } });
    } catch (e) {
      return void toast.error(e instanceof Error ? e.message : "Couldn't update the code");
    }
    refresh();
  };
  return (
    <>
      <AdminTitle title="Coupons" />
      <div className="grid gap-3 border bg-card p-5 sm:grid-cols-[1fr_120px_160px_auto] sm:items-end">
        <label><span className="mb-1 block text-xs text-muted-foreground">Code</span><input className={inputCls} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="SHAADI15" /></label>
        <label><span className="mb-1 block text-xs text-muted-foreground">% off</span><input type="number" className={inputCls} value={form.percent_off} onChange={(e) => setForm({ ...form, percent_off: Number(e.target.value) })} /></label>
        <label><span className="mb-1 block text-xs text-muted-foreground">Min. order (₹)</span><input type="number" className={inputCls} value={form.min_subtotal} onChange={(e) => setForm({ ...form, min_subtotal: Number(e.target.value) })} /></label>
        <button className={btnCls} onClick={save}>Save</button>
      </div>
      <div className="mt-6 divide-y border">
        {data?.map((c) => (
          <div key={c.code} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <button className="font-mono font-semibold" onClick={() => setForm({ code: c.code, percent_off: c.percent_off, min_subtotal: c.min_subtotal })}>{c.code}</button>
            <span>{c.percent_off}% off</span>
            <span className="text-muted-foreground">{c.min_subtotal ? `Min ${formatINR(c.min_subtotal)}` : "No minimum"}</span>
            <label className="flex items-center gap-2"><input type="checkbox" checked={c.active} onChange={(e) => toggle(c.code, e.target.checked)} />{c.active ? "Active" : "Paused"}</label>
          </div>
        ))}
      </div>
    </>
  );
}
