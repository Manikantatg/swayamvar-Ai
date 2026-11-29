import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PhoneCall } from "lucide-react";
import { getCallDesk, getCallTranscript, placeConciergeCall, runCallCampaign, saveCallSettings } from "@/lib/calls.functions";
import { CALL_TYPES, type CallType } from "@/lib/calls";
import { AdminTitle, Empty, Gate, Panel, adminHead, btnCls, errMsg, inputCls } from "@/components/admin/AdminKit";

export const Route = createFileRoute("/_authenticated/admin/calls")({
  head: adminHead("AI calls"),
  component: () => <Gate section="calls"><Calls /></Gate>,
});

const SEGMENTS = [["vip", "VIP"], ["repeat", "Repeat"], ["at_risk", "At risk"], ["new", "New"], ["prospect", "Prospects"], ["all", "Everyone"]] as const;
const types = Object.entries(CALL_TYPES) as [CallType, string][];

function Calls() {
  const qc = useQueryClient();
  const desk = useQuery({ queryKey: ["call-desk"], queryFn: () => getCallDesk() });
  const refresh = () => qc.invalidateQueries({ queryKey: ["call-desk"] });
  const [one, setOne] = useState({ type: "personal_sales" as CallType, phone: "", name: "", offer: "", context: "" });
  const [camp, setCamp] = useState({ type: "offer_update" as CallType, segment: "vip", offer: "", context: "" });
  const [cfg, setCfg] = useState({ auto_bag_calls: false, bag_call_minutes: 5, bag_offer: "" });
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { if (desk.data) setCfg(desk.data.settings); }, [desk.data]);
  const run = async (k: string, fn: () => Promise<unknown>, ok: (r: never) => string) => {
    setBusy(k);
    try { const r = await fn(); toast.success(ok(r as never)); refresh(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(""); }
  };
  return (
    <>
      <AdminTitle title="AI concierge calls" sub="Personal sales, greetings, offer updates and left-behind bag calls, voiced by your ElevenLabs concierge." />
      {desk.data && !desk.data.connected && <p className="mb-4 border border-destructive/40 p-3 text-sm">ElevenLabs isn't connected, so calls can't be placed.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Call one customer">
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void run("one", () => placeConciergeCall({ data: one }), (r: { status: string; error: string | null }) => (r.status === "placed" ? "Calling now" : `Not placed: ${r.error}`)); }}>
            <select className={inputCls} value={one.type} onChange={(e) => setOne({ ...one, type: e.target.value as CallType })}>{types.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className={inputCls} placeholder="Mobile number" value={one.phone} onChange={(e) => setOne({ ...one, phone: e.target.value })} />
              <input className={inputCls} placeholder="Customer name" value={one.name} onChange={(e) => setOne({ ...one, name: e.target.value })} />
            </div>
            <input className={inputCls} placeholder="Offer to mention (optional)" value={one.offer} onChange={(e) => setOne({ ...one, offer: e.target.value })} />
            <textarea className={inputCls} rows={2} placeholder="Notes for the concierge (optional) — e.g. wedding on 12 Dec, likes ivory" value={one.context} onChange={(e) => setOne({ ...one, context: e.target.value })} />
            <button className={btnCls} disabled={!one.phone || busy === "one"}><PhoneCall className="mr-1 inline h-4 w-4" />{busy === "one" ? "Calling…" : "Call now"}</button>
          </form>
        </Panel>
        <Panel title="Call a customer group">
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); if (!confirm("Call every customer in this group who has a phone number (up to 50)?")) return; void run("camp", () => runCallCampaign({ data: camp }), (r: { attempted: number; placed: number }) => `${r.placed} of ${r.attempted} calls placed`); }}>
            <div className="grid gap-2 sm:grid-cols-2">
              <select className={inputCls} value={camp.type} onChange={(e) => setCamp({ ...camp, type: e.target.value as CallType })}>{types.filter(([k]) => k !== "bag_recovery").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select className={inputCls} value={camp.segment} onChange={(e) => setCamp({ ...camp, segment: e.target.value })}>{SEGMENTS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </div>
            <input className={inputCls} placeholder="Offer / occasion (e.g. Diwali — 10% off sherwanis till Sunday)" value={camp.offer} onChange={(e) => setCamp({ ...camp, offer: e.target.value })} />
            <textarea className={inputCls} rows={2} placeholder="Notes for the concierge (optional)" value={camp.context} onChange={(e) => setCamp({ ...camp, context: e.target.value })} />
            <button className={btnCls} disabled={busy === "camp"}>{busy === "camp" ? "Calling the group…" : "Start group calls"}</button>
            <p className="text-xs text-muted-foreground">Only customers with a valid Indian mobile number are called. Call only people who agreed to hear from you.</p>
          </form>
        </Panel>
        <Panel title="Automatic left-behind bag calls" className="lg:col-span-2">
          <form className="grid items-end gap-3 sm:grid-cols-[auto_160px_1fr_auto]" onSubmit={(e) => { e.preventDefault(); void run("cfg", () => saveCallSettings({ data: cfg }), () => "Saved"); }}>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cfg.auto_bag_calls} onChange={(e) => setCfg({ ...cfg, auto_bag_calls: e.target.checked })} /> Call automatically</label>
            <label className="text-xs">Minutes after the bag is left<input type="number" min={5} max={1440} className={inputCls} value={cfg.bag_call_minutes} onChange={(e) => setCfg({ ...cfg, bag_call_minutes: Number(e.target.value) })} /></label>
            <label className="text-xs">Offer to mention (optional)<input className={inputCls} value={cfg.bag_offer} onChange={(e) => setCfg({ ...cfg, bag_offer: e.target.value })} /></label>
            <button className={btnCls} disabled={busy === "cfg"}>Save</button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Signed-in shoppers with a saved address phone number get one call per bag, asking why they didn't complete it. Checked every 5 minutes.</p>
        </Panel>
      </div>
      <Panel title="Call log" className="mt-4">
        <div className="divide-y text-sm">
          {desk.isLoading && <div className="shimmer h-24 bg-muted" />}
          {desk.data?.calls.map((c) => (
            <div key={c.id} className="py-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="w-36 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString("en-IN")}</span>
                <span className="flex-1">{c.name || "—"} · {c.to}</span>
                <span className="text-xs">{CALL_TYPES[c.type]}</span>
                <span className={`text-xs ${c.status === "placed" ? "text-gold" : "text-destructive"}`}>{c.status === "placed" ? "Placed" : `Failed: ${c.error}`}</span>
                {c.conversation_id && <button className="text-xs underline" onClick={() => setOpen(open === c.conversation_id ? null : c.conversation_id)}>Transcript</button>}
              </div>
              {open === c.conversation_id && c.conversation_id && <Transcript id={c.conversation_id} />}
            </div>
          ))}
          {desk.data && !desk.data.calls.length && <Empty>No calls yet.</Empty>}
        </div>
      </Panel>
    </>
  );
}

function Transcript({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["call", id], queryFn: () => getCallTranscript({ data: { conversationId: id } }) });
  if (q.isLoading) return <div className="shimmer mt-2 h-16 bg-muted" />;
  if (!q.data) return <p className="mt-2 text-xs text-muted-foreground">Transcript isn't ready yet.</p>;
  return (
    <div className="mt-2 space-y-1 bg-muted/40 p-3 text-xs">
      <p className="text-muted-foreground">Status: {q.data.status} · {q.data.seconds}s</p>
      {q.data.summary && <p className="font-semibold">{q.data.summary}</p>}
      {q.data.transcript.map((t, i) => <p key={i}><strong>{t.role === "agent" ? "Concierge" : "Customer"}:</strong> {t.text}</p>)}
    </div>
  );
}
