import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tryOnImage } from "@/lib/images";
import { createLiveToken, LIVE_MAX_SECONDS, LIVE_MODEL } from "@/lib/decart.functions";

type Garment = { imageKey: string; name: string };
type Session = { set: (s: { prompt: string; image?: Blob | undefined; enhance?: boolean }) => Promise<void>; disconnect: () => void };

async function garmentBlob(key: string) {
  const res = await fetch(tryOnImage(key));
  return res.ok ? await res.blob() : undefined;
}
const promptFor = (name: string) => `Substitute the current outfit with this men's ${name}, Indian ethnic wear, keeping the person's face, hair and body unchanged`;

/** Turns Decart/SDK errors into shopper-friendly text; null when unknown. */
function friendly(msg: string): string | null {
  const m = msg.toLowerCase();
  if (m.includes("insufficient credits") || m.includes("credit")) return "The AI live mirror is paused right now. Please use the photo try-on meanwhile.";
  if (m.includes("capacity") || m.includes("busy")) return "The AI live mirror is busy. Please try again in a minute.";
  if (m.includes("expired")) return "Your live session expired. Turn it on again.";
  if (m.includes("stale connect") || m.includes("pc connection")) return null;
  return msg && msg.length < 90 ? msg : null;
}

/** Real-time AI mirror (Decart Lucy VTON) — camera streams to Decart, dressed video streams back. */
export function AiLiveMirror({ garment, onCapture }: { garment: Garment | undefined; onCapture: (photo: string) => void }) {
  const out = useRef<HTMLVideoElement>(null);
  const session = useRef<Session | null>(null);
  const media = useRef<MediaStream | null>(null);
  const [state, setState] = useState<"off" | "connecting" | "live">("off");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(LIVE_MAX_SECONDS);

  const stop = () => {
    session.current?.disconnect(); session.current = null;
    media.current?.getTracks().forEach(t => t.stop()); media.current = null;
    setState("off");
  };
  useEffect(() => stop, []);

  // Swap outfit live whenever the chosen garment changes.
  useEffect(() => {
    if (state !== "live" || !garment || !session.current) return;
    void garmentBlob(garment.imageKey).then(image => session.current?.set({ prompt: promptFor(garment.name), image, enhance: false }));
  }, [garment?.imageKey, state]);

  useEffect(() => {
    if (state !== "live") return;
    setLeft(LIVE_MAX_SECONDS);
    const t = setInterval(() => setLeft(s => { if (s <= 1) { stop(); return 0; } return s - 1; }), 1000);
    return () => clearInterval(t);
  }, [state]);

  const start = async () => {
    setError(""); setState("connecting");
    let serverReason = "";
    try {
      const { createDecartClient, models } = await import("@decartai/sdk");
      const model = models.realtime(LIVE_MODEL);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { frameRate: model.fps, width: model.width, height: model.height } });
      media.current = stream;
      const client = createDecartClient({
        apiKeyProvider: async () => {
          const r = await createLiveToken();
          if (!r.ok) throw new Error(r.error);
          return r.apiKey;
        },
      });
      const image = garment ? await garmentBlob(garment.imageKey) : undefined;
      const rt = await client.realtime.connect(stream, {
        model, mirror: "auto",
        onRemoteStream: (s: MediaStream) => { if (out.current) { out.current.srcObject = s; void out.current.play(); } },
        onError: (err: Error) => {
          serverReason = err?.message ?? "";
          setError(friendly(serverReason) ?? "The live mirror lost connection. Turn it on again.");
        },
        onDisconnect: () => setState("off"),
        initialState: garment ? { prompt: { text: promptFor(garment.name), enhance: false }, image } : undefined,
      } as never);
      session.current = rt as unknown as Session;
      setState("live");
    } catch (e) {
      stop();
      const name = e instanceof Error ? e.name : "";
      setError(name === "NotAllowedError" ? "Camera permission was denied. Allow camera access to use the live mirror."
        : name === "NotFoundError" ? "No camera found on this device."
        : friendly(serverReason) ?? friendly(e instanceof Error ? e.message : "") ?? "Live mirror is unavailable right now. Please try again in a moment.");
    }
  };

  const capture = () => {
    const v = out.current; if (!v?.videoWidth) return;
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0); onCapture(c.toDataURL("image/jpeg", 0.92)); stop();
  };

  return <div className="space-y-3">
    <div className="relative aspect-[3/4] overflow-hidden bg-ink text-ink-foreground">
      <video ref={out} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
      {state !== "live" && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
        {state === "connecting" ? <><Loader2 className="h-8 w-8 animate-spin text-gold" /><p className="text-sm">Dressing you live…</p></> : <>
          <Sparkles className="h-8 w-8 text-gold" />
          <p className="font-display text-2xl">AI live mirror</p>
          <p className="max-w-xs text-xs text-ink-foreground/70">See {garment?.name ?? "the outfit"} on you as you move. Sessions last {LIVE_MAX_SECONDS} seconds.</p>
          <Button onClick={() => void start()} disabled={!garment} className="bg-gold text-gold-foreground hover:bg-gold/90"><Camera /> Start live mirror</Button>
        </>}
      </div>}
      {state === "live" && <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-ink/80 p-3 text-xs">
        <span role="status" className="flex items-center gap-2"><span className="h-2 w-2 animate-pulse rounded-full bg-destructive" /> Live · {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>
        <Button variant="ghost" size="icon" aria-label="Stop live mirror" onClick={stop}><CameraOff /></Button>
      </div>}
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {state === "live" && <Button onClick={capture} className="w-full"><Camera /> Capture this look</Button>}
  </div>;
}
