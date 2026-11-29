// Places ElevenLabs concierge calls through the linked Exotel number. Server only.
import { callVariables, type CallType } from "./calls";

// Not secrets: the Swayamvar Concierge agent and the outbound Exotel number in the linked ElevenLabs account.
const AGENT_ID = () => process.env["ELEVENLABS_AGENT_ID"] || "agent_7101m7mcbt7hfybtn58e6p62vq0t";
const PHONE_ID = () => process.env["ELEVENLABS_PHONE_NUMBER_ID"] || "phnum_6001kxwm0809fzytfr66ghqsad58";

function key() {
  const k = process.env["ELEVENLABS_API_KEY"];
  if (!k) throw new Error("ElevenLabs is not connected");
  return k;
}

export async function placeCall(to: string, type: CallType, v: { name: string; context: string; offer: string }) {
  const res = await fetch("https://api.elevenlabs.io/v1/convai/exotel/outbound-call", {
    method: "POST",
    headers: { "xi-api-key": key(), "Content-Type": "application/json" },
    body: JSON.stringify({
      agent_id: AGENT_ID(),
      agent_phone_number_id: PHONE_ID(),
      to_number: to,
      conversation_initiation_client_data: { dynamic_variables: callVariables(type, v) },
    }),
  });
  const text = await res.text();
  if (!res.ok) {
    console.error(`ElevenLabs call failed [${res.status}]: ${text}`);
    throw new Error(res.status === 401 ? "ElevenLabs key was rejected" : res.status === 402 ? "ElevenLabs account is out of credits" : `The call couldn't be placed (${res.status})`);
  }
  const j = JSON.parse(text) as { success?: boolean; message?: string; conversation_id?: string };
  if (j.success === false) throw new Error(j.message || "The call couldn't be placed");
  return { conversationId: j.conversation_id ?? null };
}

export async function fetchConversation(id: string) {
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversations/${encodeURIComponent(id)}`, { headers: { "xi-api-key": key() } });
  if (!res.ok) return null;
  const j = (await res.json()) as {
    status?: string;
    transcript?: { role: string; message: string | null }[];
    analysis?: { transcript_summary?: string; call_successful?: string };
    metadata?: { call_duration_secs?: number };
  };
  return {
    status: j.status ?? "unknown",
    summary: j.analysis?.transcript_summary ?? "",
    seconds: j.metadata?.call_duration_secs ?? 0,
    transcript: (j.transcript ?? []).filter((t) => t.message).map((t) => ({ role: t.role, text: t.message as string })),
  };
}
