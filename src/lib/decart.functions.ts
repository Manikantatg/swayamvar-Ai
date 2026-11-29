import { createServerFn } from "@tanstack/react-start";
import { requireFirebaseAuth } from "./firebase-middleware";

export const LIVE_MODEL = "lucy-vton-latest";
export const LIVE_MAX_SECONDS = 60;

/** Mints a short-lived Decart token for one signed-in shopper's live session; the master key never leaves the server. */
export const createLiveToken = createServerFn({ method: "POST" })
  .middleware([requireFirebaseAuth])
  .handler(async ({ context }): Promise<{ ok: true; apiKey: string } | { ok: false; error: string }> => {
    const key = process.env["DECART_API_KEY"];
    if (!key) return { ok: false, error: "Live mirror is not configured yet." };
    try {
      const { createDecartClient } = await import("@decartai/sdk");
      const client = createDecartClient({ apiKey: key });
      const token = await client.tokens.create({
        expiresIn: 120,
        allowedModels: [LIVE_MODEL],
        constraints: { realtime: { maxSessionDuration: LIVE_MAX_SECONDS } },
      });
      const fs = await import("./firestore.server");
      await fs.setDoc("live_sessions", fs.newId(), { uid: context.user.uid, max_seconds: LIVE_MAX_SECONDS, created_at: new Date().toISOString() }).catch(() => {});
      return { ok: true, apiKey: token.apiKey };
    } catch (e) {
      console.error("decart token", e);
      return { ok: false, error: "Live mirror is busy. Please try again in a moment." };
    }
  });
