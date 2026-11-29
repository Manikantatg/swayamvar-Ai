import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getFinance } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Gate, Panel, Stat, adminHead, inputCls } from "@/components/admin/AdminKit";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/finance")({
  head: adminHead("Finance"),
  component: () => <Gate section="finance"><Finance /></Gate>,
});

const fy = () => {
  const d = new Date();
  const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `${y}-04-01`;
};

function Finance() {
  const [from, setFrom] = useState(fy());
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const { data, error } = useQuery({ queryKey: ["admin-finance", from, to], queryFn: () => getFinance({ data: { from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z` } }) });
  const t = data?.total;
  return (
    <>
      <AdminTitle title="GST & profit" sub="All prices are GST-inclusive. Apparel GST: 5% up to ₹2,500 a piece, 18% above."
        action={<div className="flex gap-2">
          <input type="date" aria-label="From" className={`${inputCls} w-36`} value={from} onChange={(e) => setFrom(e.target.value)} />
          <input type="date" aria-label="To" className={`${inputCls} w-36`} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>} />
      {error && <p className="mb-4 border border-destructive p-3 text-sm text-destructive">{error.message}</p>}
      {data && data.missingCost > 0 && <p className="mb-4 border border-gold bg-muted/40 p-3 text-sm">{data.missingCost} products have no cost price, so profit is overstated. Add them in Stock health.</p>}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Gross sales" value={t ? formatINR(t.revenue) : "—"} hint={t ? `${t.orders} orders` : undefined} />
        <Stat label="GST collected" value={t ? formatINR(t.gst) : "—"} hint={t ? `CGST ${formatINR(t.cgst)} · SGST ${formatINR(t.sgst)} · IGST ${formatINR(t.igst)}` : undefined} />
        <Stat label="Refunds" value={t ? formatINR(t.refunds) : "—"} />
        <Stat label="Net revenue" value={t ? formatINR(t.netRevenue) : "—"} />
        <Stat label="Cost of goods" value={t ? formatINR(t.cogs) : "—"} />
        <Stat label="Gross profit" value={t ? formatINR(t.grossProfit) : "—"} hint={t ? `${t.margin}% margin` : undefined} />
        <Stat label="AI try-on spend" value={t ? formatINR(t.ai) : "—"} hint="Estimate from Settings rates" />
        <Stat label="Profit" value={t ? formatINR(t.profit) : "—"} />
      </div>
      <Panel title="Monthly profit & loss" className="mt-4" action={<CsvButton name="monthly-pnl" rows={data?.monthly ?? []} />}>
        {data?.monthly.length ? (
          <>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="period" fontSize={11} /><YAxis fontSize={11} width={64} />
                  <Tooltip formatter={(v: number) => formatINR(v)} /><Legend />
                  <Bar dataKey="netRevenue" name="Net revenue" fill="var(--primary)" />
                  <Bar dataKey="profit" name="Profit" fill="var(--gold)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] text-xs">
                <thead className="text-left text-muted-foreground"><tr>{["Month", "Sales", "GST", "CGST", "SGST", "IGST", "Refunds", "Cost", "AI", "Profit"].map((h) => <th key={h} className="py-2">{h}</th>)}</tr></thead>
                <tbody className="divide-y">{data.monthly.map((m) => (
                  <tr key={m.period}><td className="py-2">{m.period}</td>{[m.revenue, m.gst, m.cgst, m.sgst, m.igst, m.refunds, m.cogs, m.ai, m.profit].map((v, i) => <td key={i}>{formatINR(v)}</td>)}</tr>
                ))}</tbody>
              </table>
            </div>
          </>
        ) : <Empty>No sales in this period.</Empty>}
      </Panel>
      <Panel title="Daily sales summary" className="mt-4" action={<CsvButton name="daily-sales" rows={data?.daily ?? []} />}>
        <div className="max-h-80 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="text-left text-muted-foreground"><tr><th className="py-2">Day</th><th>Orders</th><th>Sales</th><th>GST</th><th>Refunds</th><th>Net</th></tr></thead>
            <tbody className="divide-y">{data?.daily.map((d) => <tr key={d.period}><td className="py-1.5">{d.period}</td><td>{d.orders}</td><td>{formatINR(d.revenue)}</td><td>{formatINR(d.gst)}</td><td>{formatINR(d.refunds)}</td><td>{formatINR(d.netRevenue)}</td></tr>)}</tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}
