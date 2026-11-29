import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getMarketingOverview } from "@/lib/marketing.functions";
import { AdminTitle, Gate, Panel, adminHead } from "@/components/admin/AdminKit";

export const Route = createFileRoute("/_authenticated/admin/marketing")({
  head: adminHead("Marketing & ads"),
  component: () => <Gate section="marketing"><Marketing /></Gate>,
});

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="border p-4"><p className="eyebrow text-muted-foreground">{label}</p><p className="mt-1 text-2xl">{value}</p></div>;
}

function Marketing() {
  const q = useQuery({ queryKey: ["marketing"], queryFn: () => getMarketingOverview() });
  const d = q.data;
  if (!d) return <div className="shimmer h-96 bg-muted" />;
  const rate = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : "—");
  return (
    <>
      <AdminTitle title="Marketing & ads" sub="Google and Meta ads, Google search visibility and shopper signals — last 30 days." />
      <div className="grid gap-4 md:grid-cols-2">
        {([["Google Ads", d.ads.google, "Search, YouTube, Maps and Shopping ads"], ["Meta Ads", d.ads.meta, "Facebook and Instagram ads"]] as const).map(([name, on, sub]) => (
          <Panel key={name} title={name} action={<span className={`text-xs ${on ? "text-gold" : "text-muted-foreground"}`}>{on ? "Connected" : "Not connected"}</span>}>
            <p className="text-sm text-muted-foreground">{sub}</p>
            {!on && <p className="mt-3 text-sm">Create the ad account, then ask in the Lovable chat to connect it — spend, clicks and return on ad spend will show here.</p>}
          </Panel>
        ))}
      </div>
      <Panel title="Shopper funnel" className="mt-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <Stat label="Product views" value={d.funnel.views} />
          <Stat label="Added to bag" value={`${d.funnel.addToBag} · ${rate(d.funnel.addToBag, d.funnel.views)}`} />
          <Stat label="Checkouts" value={`${d.funnel.checkout} · ${rate(d.funnel.checkout, d.funnel.addToBag)}`} />
          <Stat label="Try-ons" value={d.funnel.tryon} />
        </div>
      </Panel>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Panel title="Google search stars">
          <p className="text-sm">{d.reviews.count ? <>{d.reviews.count} reviews · average <strong>{d.reviews.avg}★</strong></> : "No reviews yet."}</p>
          <p className="mt-2 text-xs text-muted-foreground">Every product page tells Google its price, stock and star rating, so they can appear in search results once Google re-reads the page.</p>
        </Panel>
        <Panel title="AI concierge calls" action={<Link to="/admin/calls" className="text-xs underline">Open</Link>}>
          <p className="text-sm">{d.calls} calls placed</p>
        </Panel>
      </div>
    </>
  );
}
