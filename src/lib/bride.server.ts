// "Match the Bride": the AI reads the bride's outfit photo and picks groom looks from the catalogue (IDs only).
import { createOpenAI } from "@ai-sdk/openai";
import { generateText, Output } from "ai";
import { z } from "zod";
import type { StylistItem } from "./stylist";

const schema = z.object({
  isOutfit: z.boolean(),
  palette: z.array(z.object({ name: z.string(), hex: z.string() })),
  zari: z.string(),
  summary: z.string(),
  looks: z.array(z.object({ strategy: z.string(), title: z.string(), mainId: z.string(), accessoryIds: z.array(z.string()), why: z.string() })),
});
export type BrideReading = z.infer<typeof schema>;

export async function readBrideOutfit(catalog: StylistItem[], photo: string, occasion: string): Promise<BrideReading> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw Object.assign(new Error("AI is not configured"), { statusCode: 401 });
  const provider = createOpenAI({ baseURL: "https://ai.gateway.lovable.dev/v1", apiKey, headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" } });
  const lines = catalog.map((c) => `${c.id} | ${c.name} | ${c.category} | ${c.colour} | ${c.fabric} | ${c.occasion.join("/")} | ₹${c.price}`).join("\n");
  const { output } = await generateText({
    model: provider.responses("openai/gpt-6-astra"),
    maxRetries: 0,
    system:
      "You are the head stylist at Swayamvar, a luxury MEN'S Indian ethnic-wear house. You are shown the BRIDE's outfit (lehenga, saree or fabric swatch). " +
      "Set isOutfit=false if the image is not clothing/fabric. Describe up to 5 palette colours (name + hex) and the zari/embroidery finish. " +
      "Then pick exactly 3 groom looks from the catalogue only (exact IDs): strategy 'Harmonious complement', 'Regal contrast' and 'Tone-on-tone'. " +
      "Each look: one main garment (sherwani, kurta set, bandhgala, indo-western, jodhpuri) and 0-3 accessories (safa, mojari, stole). The groom should complement, never outshine or copy the bride. 'why' is 1-2 warm sentences referring to her outfit.",
    messages: [{ role: "user", content: [{ type: "text", text: `Occasion: ${occasion}\n\nCatalogue (id | name | category | colour | fabric | occasions | price):\n${lines}` }, { type: "image", image: photo }] }],
    output: Output.object({ schema }),
    providerOptions: { openai: { reasoningEffort: "low", store: false } },
  });
  return output;
}
