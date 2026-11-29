import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getAnalytics } from "@/lib/erp.functions";
import { AdminTitle, CsvButton, Empty, Panel, Stat, adminHead, inputCls, useMyRoles } from "@/components/admin/AdminKit";
import { canAccess } from "@/lib/roles";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: adminHead("Analytics"),
  component: () => {
    const { roles } = useMyRoles();
    if (!canAccess(roles, "dashboard")) return <QuickLinks />;
    return <Analytics />;
  },
});

const day = (offset: number) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);
const PRESETS = [
  { label: "Today", from: () => day(0) },
  { label: "7 days", from: () => day(6) },
  { label: "30 days", from: () => day(29) },
  { label: "90 days", from: () => day(89) },
];
const COLORS = ["var(--primary)", "var(--gold)", "var(--foreground)", "var(--muted-foreground)", "var(--accent)", "var(--border)"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Analytics() {
  const [from, setFrom] = useState(day(29));
  const [to, setTo] = useState(day(0));
  const { data, error } = useQuery({
    queryKey: ["admin-analytics", from, to],
    queryFn: () => getAnalytics({ data: { from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z` } }),
  });
  const k = data?.kpis, c = data?.change;
  const maxHeat = Math.max(1, ...(data?.heat.flat() ?? [1]));
  return (
    <>
      <AdminTitle
        title="Analytics"
        sub="Sales, customers, try-ons and conversion"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => (
              <button key={p.label} onClick={() => { setFrom(p.from()); setTo(day(0)); }}
                className={`border px-3 py-1.5 text-xs ${from === p.from() && to === day(0) ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground"}`}>{p.label}</button>
            ))}
            <input type="date" aria-label="From" className={`${inputCls} w-36`} value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            <input type="date" aria-label="To" className={`${inputCls} w-36`} value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
        }
      />
      {error && <p className="mb-4 border border-destructive p-3 text-sm text-destructive">{error.message}</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat label="Revenue" value={k ? formatINR(k.revenue) : "—"} change={c?.revenue} />
        <Stat label="Orders" value={k?.orders ?? "—"} change={c?.orders} />
        <Stat label="Avg. order" value={k ? formatINR(k.aov) : "—"} change={c?.aov} />
        <Stat label="Units sold" value={k?.units ?? "—"} change={c?.units} />
        <Stat label="New customers" value={k?.newCustomers ?? "—"} change={c?.newCustomers} />
        <Stat label="Returning" value={k?.returningCustomers ?? "—"} change={c?.returningCustomers} />
      </div>

      <Panel title="Daily revenue" className="mt-4" action={<CsvButton rows={data?.daily ?? []} name="daily-revenue" />}>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.daily ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="day" fontSize={11} />
              <YAxis fontSize={11} width={64} tickFormatter={(v: number) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Area dataKey="revenue" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.15} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Panel title="Conversion funnel" action={<CsvButton rows={data?.funnel ?? []} name="funnel" />}>
          {data?.funnel.map((f, i) => {
            const top = data.funnel[0]!.value || 1;
            return (
              <div key={f.name} className="mb-3">
                <div className="flex justify-between text-xs"><span>{f.name}</span><span className="font-semibold">{f.value}{i > 0 && ` · ${Math.round((f.value / top) * 100)}%`}</span></div>
                <div className="mt-1 h-2 bg-muted"><div className="h-2 bg-primary" style={{ width: `${Math.max(2, (f.value / top) * 100)}%` }} /></div>
              </div>
            );
          })}
        </Panel>
        <Panel title="AI Try-On">
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Photo try-ons" value={data?.tryon.photo ?? "—"} />
            <Stat label="Live sessions" value={data?.tryon.liveSessions ?? "—"} />
            <Stat label="Live minutes" value={data?.tryon.liveMinutes ?? "—"} />
            <Stat label="Est. AI cost" value={data ? formatINR(data.tryon.estCost) : "—"} />
          </div>
        </Panel>
        <Panel title="Orders by status" action={<CsvButton rows={data?.byStatus ?? []} name="orders-by-status" />}>
          {data?.byStatus.length ? (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data.byStatus} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75}>
                    {data.byStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : <Empty>No orders in this period.</Empty>}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <BarPanel title="Top products" rows={data?.topProducts ?? []} />
        <BarPanel title="Sales by category" rows={data?.byCategory ?? []} />
        <BarPanel title="Sales by occasion" rows={data?.byOccasion ?? []} />
        <BarPanel title="Sales by state" rows={data?.byState ?? []} />
      </div>

      <Panel title="When customers buy (IST)" className="mt-4">
        <div className="overflow-x-auto">
          <div className="grid min-w-[640px] grid-cols-[40px_repeat(24,1fr)] gap-0.5 text-[0.55rem]">
            <span />
            {Array.from({ length: 24 }, (_, h) => <span key={h} className="text-center text-muted-foreground">{h}</span>)}
            {data?.heat.map((row, d) => [
              <span key={`l${d}`} className="text-muted-foreground">{DOW[d]}</span>,
              ...row.map((v, h) => <span key={`${d}-${h}`} title={`${DOW[d]} ${h}:00 — ${v} orders`} className="h-5 bg-primary" style={{ opacity: v ? 0.15 + (v / maxHeat) * 0.85 : 0.04 }} />),
            ])}
          </div>
        </div>
      </Panel>
    </>
  );
}

function BarPanel({ title, rows }: { title: string; rows: { name: string; value: number }[] }) {
  return (
    <Panel title={title} action={<CsvButton rows={rows} name={title.toLowerCase().replace(/\s+/g, "-")} />}>
      {rows.length ? (
        <div style={{ height: Math.max(120, rows.length * 30) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ left: 10 }}>
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="name" width={130} fontSize={11} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="value" fill="var(--primary)" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : <Empty>No sales in this period.</Empty>}
    </Panel>
  );
}

function QuickLinks() {
  return (
    <>
      <AdminTitle title="Welcome" sub="Pick a section from the menu to get started." />
      <Link to="/admin/inventory" className="text-sm underline">Open stock health</Link>
    </>
  );
}
