import { createOpenAI } from "@ai-sdk/openai";
import { Output, streamText } from "ai";
import { z } from "zod";
import { shuffled, type AiLook, type StylistItem } from "./stylist";

const schema = z.object({
  looks: z.array(
    z.object({
      title: z.string(),
      mainId: z.string(),
      accessoryIds: z.array(z.string()),
      why: z.string(),
    }),
  ),
});

export type StylistBrief = {
  occasion: string;
  styles: string[];
  notes: string;
  colour: string;
  budget: number;
  size: string;
  skinTone: string;
  photo: string | null;
  avoidIds: string[];
};

export async function askStylist(catalog: StylistItem[], brief: StylistBrief, signal?: AbortSignal): Promise<AiLook[]> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw Object.assign(new Error("AI is not configured"), { statusCode: 401 });
  let runId: string | undefined;
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: async (input, init) => {
      const headers = new Headers(init?.headers);
      if (runId) headers.set("X-Lovable-AIG-Run-ID", runId);
      const res = await fetch(input, { ...init, headers });
      runId ??= res.headers.get("X-Lovable-AIG-Run-ID") ?? undefined;
      return res;
    },
  });
  const lines = shuffled(catalog)
    .map((c) => `${c.id} | ${c.name} | ${c.category} | ${c.colour} | ${c.fabric} | ${c.occasion.join("/")} | ₹${c.price}`)
    .join("\n");
  const result = streamText({
    model: provider.responses("openai/gpt-6-astra"),
    maxRetries: 0,
    ...(signal ? { abortSignal: signal } : {}),
    instructions:
      "You are the head stylist at Swayamvar, a luxury MEN'S Indian ethnic-wear house. Recommend only from the catalogue given (men's wear only). " +
      "Return up to 3 distinct looks. Each look has one main garment (sherwani, kurta set, bandhgala, indo-western, jodhpuri) as mainId, and 0-3 complementary accessory IDs (safa, mojari, stole, accessories) from the catalogue. " +
      "Respect the budget for the whole look where possible. Use exact IDs only. 'why' is one or two warm, specific sentences. Titles are short and evocative. " +
      "The 3 looks must use different main garments with clearly different colours. Prefer pieces NOT in the avoid list so suggestions stay fresh. " +
      "If a skin tone or a photo of the shopper is given, choose colours that flatter that skin tone and cuts that suit his build, and mention it warmly in why. Never comment negatively on appearance.",
    messages: [
      {
        role: "user",
        content: [{ type: "text" as const, text:
          `Skin tone: ${brief.skinTone || "not given"}\nAvoid (recently suggested): ${brief.avoidIds.join(", ") || "none"}\n` +
          `Occasion: ${brief.occasion}\nStyle: ${brief.styles.join(", ") || "any"}\nColour preference: ${brief.colour || "none"}\n` +
          `Budget for the whole look: ₹${brief.budget}\nSize: ${brief.size || "any"}\nNotes: ${brief.notes || "none"}\n\n` +
          `Catalogue (id | name | category | colour | fabric | occasions | price):\n${lines}` }, ...(brief.photo ? [{ type: "image" as const, image: brief.photo }] : [])],
      },
    ],
    output: Output.object({ schema }),
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  const out = await result.output;
  return out.looks;
}
