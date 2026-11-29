// AI concierge calls: one-off, segment campaigns and automatic left-behind bag calls. Staff fns check the "calls" section.
import { createServerFn } from "@tanstack/react-start";
import { assertSection, requireFirebaseAuth } from "./firebase-middleware";
import { bagDueForCall, CALL_TYPES, toE164India, type CallType } from "./calls";
import type { Address } from "./types";

const fs = () => import("./firestore.server");
const str = (v: unknown, n = 200) => String(v ?? "").trim().slice(0, n);
const now = () => new Date().toISOString();
const TYPES = Object.keys(CALL_TYPES) as CallType[];

export type CallRecord = {
  id: string; type: CallType; to: string; name: string; customer: string; offer: string; context: string;
  status: "placed" | "failed"; error: string | null; conversation_id: string | null; by: string; created_at: string;
};
export type CallSettings = { auto_bag_calls: boolean; bag_call_minutes: number; bag_offer: string };
const DEFAULT_CALL_SETTINGS: CallSettings = { auto_bag_calls: false, bag_call_minutes: 5, bag_offer: "" };

async function readCallSettings(): Promise<CallSettings> {
  const { getDoc } = await fs();
  const d = await getDoc<Partial<CallSettings>>("settings", "calls");
  return {
    auto_bag_calls: d?.auto_bag_calls ?? DEFAULT_CALL_SETTINGS.auto_bag_calls,
    bag_call_minutes: Math.max(5, Math.min(1440, Number(d?.bag_call_minutes) || 5)),
    bag_offer: str(d?.bag_offer, 200),
  };
}

async function dial(by: string, t: { type: CallType; phone: string; name: string; customer: string; offer: string; context: string }) {
  const { setDoc, newId } = await fs();
  const to = toE164India(t.phone);
  const id = newId();
  const rec: Omit<CallRecord, "id"> = { type: t.type, to: to ?? t.phone, name: t.name, customer: t.customer, offer: t.offer, context: t.context, status: "failed", error: null, conversation_id: null, by, created_at: now() };
  if (!to) rec.error = "No valid Indian mobile number";
  else {
    try {
      const { placeCall } = await import("./calls.server");
      rec.conversation_id = (await placeCall(to, t.type, { name: t.name, context: t.context, offer: t.offer })).conversationId;
      rec.status = "placed";
    } catch (e) {
      rec.error = (e as Error).message;
    }
  }
  await setDoc("calls", id, rec);
  return { id, ...rec };
}

export const getCallDesk = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }) => {
    await assertSection(context.user, "calls");
    const { listDocs } = await fs();
    const calls = (await listDocs<CallRecord>("calls")).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200);
    return { calls, settings: await readCallSettings(), connected: !!process.env["ELEVENLABS_API_KEY"] };
  });

export const saveCallSettings = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: Partial<CallSettings>) => ({
    auto_bag_calls: !!d.auto_bag_calls,
    bag_call_minutes: Math.max(5, Math.min(1440, Math.trunc(Number(d.bag_call_minutes) || 5))),
    bag_offer: str(d.bag_offer, 200),
  }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "calls");
    const { setDoc } = await fs();
    await setDoc("settings", "calls", data);
    const { audit } = await import("./admin.functions");
    await audit(context.user, "settings", "calls", "update", null, data);
    return true;
  });

export const placeConciergeCall = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { type: string; phone: string; name?: string; customer?: string; offer?: string; context?: string }) => {
    if (!TYPES.includes(d.type as CallType)) throw new Error("Choose a call type");
    return { type: d.type as CallType, phone: str(d.phone, 20), name: str(d.name, 80), customer: str(d.customer, 200), offer: str(d.offer, 200), context: str(d.context, 400) };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "calls");
    return dial(context.user.email, data);
  });

/** Calls every customer with a valid phone in the chosen segment (max 50 per run). */
export const runCallCampaign = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { type: string; segment: string; offer?: string; context?: string }) => {
    if (!TYPES.includes(d.type as CallType)) throw new Error("Choose a call type");
    return { type: d.type as CallType, segment: str(d.segment, 20), offer: str(d.offer, 200), context: str(d.context, 400) };
  })
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "calls");
    const { buildCustomerList } = await import("./erp.functions");
    const list = (await buildCustomerList()).filter((c) => (data.segment === "all" || c.segment === data.segment) && toE164India(c.phone)).slice(0, 50);
    const results = [];
    for (const c of list) results.push(await dial(context.user.email, { type: data.type, phone: c.phone, name: c.name, customer: c.key, offer: data.offer, context: data.context }));
    return { attempted: results.length, placed: results.filter((r) => r.status === "placed").length };
  });

export const getCallTranscript = createServerFn({ method: "GET" })
  .middleware([requireFirebaseAuth])
  .inputValidator((d: { conversationId: string }) => ({ conversationId: str(d.conversationId, 80) }))
  .handler(async ({ data, context }) => {
    await assertSection(context.user, "calls");
    const { fetchConversation } = await import("./calls.server");
    return fetchConversation(data.conversationId);
  });

/** Server-only: calls shoppers whose signed-in bag has sat untouched past the configured minutes. Used by the scheduled job. */
export async function runBagRecoveryCalls() {
  const settings = await readCallSettings();
  if (!settings.auto_bag_calls) return { checked: 0, placed: 0, skipped: "Automatic bag calls are off" };
  const { listDocs, getDoc, setDoc } = await fs();
  type Cart = { id: string; email: string; items: { name: string; size: string; qty: number; price: number }[]; updated_at: string; called_for?: string | null };
  const carts = (await listDocs<Cart & { _updateTime?: string }>("carts")).filter((c) => bagDueForCall(c, settings.bag_call_minutes));
  let placed = 0;
  for (const c of carts.slice(0, 20)) {
    const { _updateTime, ...cart } = c as Cart & { _updateTime?: string };
    await setDoc("carts", c.id, { ...cart, called_for: c.updated_at });
    const u = await getDoc<{ addresses?: Address[] }>("users", c.id);
    const a = u?.addresses?.[0];
    if (!a?.phone) continue;
    const bag = c.items.map((i) => `${i.name} (size ${i.size})`).join(", ");
    const value = c.items.reduce((s, i) => s + i.price * i.qty, 0);
    const r = await dial("automatic", { type: "bag_recovery", phone: a.phone, name: a.full_name, customer: c.id, offer: settings.bag_offer, context: `Bag: ${bag}. Bag value ₹${value}.` });
    if (r.status === "placed") placed++;
  }
  return { checked: carts.length, placed };
}
