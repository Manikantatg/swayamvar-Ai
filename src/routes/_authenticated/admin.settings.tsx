import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { getSettings, saveSettings, type StoreSettings } from "@/lib/erp.functions";
import { AdminTitle, Gate, Panel, adminHead, btnCls, errMsg, inputCls } from "@/components/admin/AdminKit";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: adminHead("Store settings"),
  component: () => <Gate section="settings"><Settings /></Gate>,
});

const FIELDS: { k: keyof StoreSettings; label: string; num?: boolean; max?: number; hint?: string }[] = [
  { k: "business_name", label: "Business name (on invoices)" },
  { k: "gstin", label: "GSTIN" },
  { k: "state", label: "Store's state", hint: "Orders shipped inside this state get CGST + SGST; others get IGST." },
  { k: "invoice_prefix", label: "Invoice prefix" },
  { k: "shipping_fee", label: "Shipping fee (₹)", num: true },
  { k: "free_shipping_over", label: "Free shipping over (₹)", num: true },
  { k: "low_stock_default", label: "Default low-stock alert (pcs)", num: true },
  { k: "tryon_daily_limit", label: "Daily photo try-ons per shopper", num: true, max: 50, hint: "Resets at midnight India time. Set 0 to pause photo try-ons. Live mirror sessions are separate." },
  { k: "tryon_cost_inr", label: "Cost per photo try-on (₹)", num: true, hint: "Used for the AI spend estimate." },
  { k: "live_cost_per_min_inr", label: "Cost per live mirror minute (₹)", num: true },
];

function Settings() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["admin-settings"], queryFn: () => getSettings() });
  const [form, setForm] = useState<StoreSettings | null>(null);
  useEffect(() => { if (data) setForm(data); }, [data]);
  if (!form) return <div className="shimmer h-96 bg-muted" />;
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await saveSettings({ data: form }); toast.success("Settings saved"); qc.invalidateQueries({ queryKey: ["admin-settings"] }); qc.invalidateQueries({ queryKey: ["tryon-quota"] }); }
    catch (err) { toast.error(errMsg(err)); }
  };
  return (
    <>
      <AdminTitle title="Store settings" sub="Used on invoices, GST reports, stock alerts and AI cost estimates." />
      <Panel title="Business">
        <form onSubmit={save} className="grid gap-4 md:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.k} className="text-xs text-muted-foreground">{f.label}
              <input className={`${inputCls} mt-1`} type={f.num ? "number" : "text"} min={0} max={f.max} step={f.num ? 1 : undefined} required={f.k === "tryon_daily_limit"} value={String(form[f.k])}
                onChange={(e) => setForm({ ...form, [f.k]: f.num ? Number(e.target.value) : e.target.value })} />
              {f.hint && <span className="mt-1 block">{f.hint}</span>}
            </label>
          ))}
          <div className="md:col-span-2"><Button type="submit" className={btnCls}>Save settings</Button></div>
        </form>
      </Panel>
    </>
  );
}
