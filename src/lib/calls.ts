// AI concierge call rules. Pure, tested.
export type CallType = "bag_recovery" | "personal_sales" | "greeting" | "offer_update";
export const CALL_TYPES: Record<CallType, string> = {
  bag_recovery: "Left-behind bag",
  personal_sales: "Personal sales call",
  greeting: "Greeting call",
  offer_update: "Offer update",
};

/** Indian mobile numbers to E.164 (+91XXXXXXXXXX); returns null when it isn't a valid number. */
export function toE164India(raw: string): string | null {
  const d = String(raw ?? "").replace(/\D/g, "");
  const ten = d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 11 && d.startsWith("0") ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(ten) ? `+91${ten}` : null;
}

/** A signed-in bag is due a recovery call once it has sat untouched for `minutes`, has items, and wasn't already called for this bag version. */
export function bagDueForCall(cart: { items?: unknown[]; updated_at: string; called_for?: string | null }, minutes: number, now = Date.now()) {
  if (!cart.items?.length) return false;
  if (cart.called_for === cart.updated_at) return false;
  return now - new Date(cart.updated_at).getTime() >= minutes * 60_000;
}

export function callVariables(type: CallType, v: { name: string; context: string; offer: string }) {
  const purpose = {
    bag_recovery: "They added items to their bag but did not complete the purchase. Find out why and help.",
    personal_sales: "A personal styling and sales call to help them choose an outfit for their upcoming occasion.",
    greeting: "A warm greeting on behalf of the house. Do not push sales unless they ask.",
    offer_update: "Let them know about the current offer below and ask if they'd like help using it.",
  }[type];
  const opening = {
    bag_recovery: "I noticed you were styling a few pieces in your bag and wanted to see if I can help.",
    personal_sales: "I'm calling to help you choose the right look for your occasion.",
    greeting: "We wanted to send you our warm wishes.",
    offer_update: "We have a special offer we thought you'd love.",
  }[type];
  return { customer_name: v.name || "there", call_purpose: purpose, opening_line: opening, context: v.context || "none", offer: v.offer || "none" };
}
