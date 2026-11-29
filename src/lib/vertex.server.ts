// Google Virtual Try-On (Vertex AI virtual-try-on-001). Server-only.
export class TryOnError extends Error {
  constructor(message: string, public kind: "config" | "busy" | "blocked" | "failed") {
    super(message);
  }
}

const URL_ =
  "https://us-central1-aiplatform.googleapis.com/v1/projects/swayamvar-280f8/locations/us-central1/publishers/google/models/virtual-try-on-001:predict";

export async function virtualTryOn(personB64: string, productB64: string): Promise<{ b64: string; mime: string }> {
  const key = process.env["VERTEX_AI_API_KEY"]?.trim();
  if (!key) throw new TryOnError("Try-On isn't switched on yet.", "config");
  const body = JSON.stringify({
    instances: [{ personImage: { image: { bytesBase64Encoded: personB64 } }, productImages: [{ image: { bytesBase64Encoded: productB64 }, productImageConfig: { productDescription: "Men's Indian ethnic garment. Fit it to the wearer's existing body exactly: keep his body width, belly, build, posture, face, hands, feet and background unchanged." } }] }],
    parameters: { sampleCount: 1, baseSteps: 48, personGeneration: "allow_adult" },
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(URL_, { method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" }, body });
    if (res.ok) {
      const j = (await res.json()) as { predictions?: { bytesBase64Encoded?: string; mimeType?: string; raiFilteredReason?: string }[] };
      const p = j.predictions?.find((x) => x.bytesBase64Encoded);
      if (!p?.bytesBase64Encoded)
        throw new TryOnError("We couldn't create a picture from that photo — try a clear, full-length photo of one person.", "blocked");
      return { b64: p.bytesBase64Encoded, mime: p.mimeType ?? "image/png" };
    }
    const text = await res.text();
    console.error(`Virtual Try-On failed [${res.status}]: ${text.slice(0, 500)}`);
    if ((res.status === 429 || res.status >= 500) && attempt === 0) {
      await new Promise((r) => setTimeout(r, 2000 + Math.random() * 1000));
      continue;
    }
    if (res.status === 429 || res.status >= 500) throw new TryOnError("Our try-on studio is busy. Please try again in a minute.", "busy");
    if (res.status === 401 || res.status === 403) throw new TryOnError("Try-On isn't switched on yet.", "config");
    if (res.status === 400 && /person|safety|filter|responsible/i.test(text))
      throw new TryOnError("We couldn't create a picture from that photo — try a clear, full-length photo of one person.", "blocked");
    throw new TryOnError("Something went wrong creating your try-on. Please try again.", "failed");
  }
  throw new TryOnError("Our try-on studio is busy. Please try again in a minute.", "busy");
}
