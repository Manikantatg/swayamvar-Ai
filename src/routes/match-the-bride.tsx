import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion } from "framer-motion";
import { ImagePlus, Loader2, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { matchTheBride, type BrideResult } from "@/lib/bride.functions";
import { LookCard } from "@/components/LookCard";
import { CoupleTryOn } from "@/components/CoupleTryOn";

export const Route = createFileRoute("/match-the-bride")({
  head: () => ({
    meta: [
      { title: "Match the Bride — Swayamvar Groom Styling" },
      { name: "description", content: "Upload the bride's lehenga or saree and get three groom looks that complement her colours and zari, from Swayamvar's menswear." },
      { property: "og:title", content: "Match the Bride — Swayamvar" },
      { property: "og:description", content: "Groom outfits styled to complement the bride's lehenga colours and zari." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MatchTheBride,
});

const OCCASIONS = ["Wedding", "Reception", "Sangeet", "Haldi", "Engagement"];

/** Shrinks the photo in the browser so uploads stay small and fast. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const s = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function MatchTheBride() {
  const run = useServerFn(matchTheBride);
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [occasion, setOccasion] = useState("Wedding");
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<BrideResult | null>(null);

  const pick = async (f?: File) => {
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { setRes({ palette: [], zari: "", summary: "", looks: [], error: "Please choose a JPG, PNG or WebP photo." }); return; }
    setRes(null);
    setPhoto(await shrink(f));
  };
  const submit = async () => {
    if (!photo) return;
    setLoading(true); setRes(null);
    try {
      setRes(await run({ data: { photo, occasion } }));
      setTimeout(() => document.getElementById("looks")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setRes({ palette: [], zari: "", summary: "", looks: [], error: (e as Error).message || "Something went wrong. Please try again." });
    } finally { setLoading(false); }
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-12 md:px-8 md:py-16">
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="royal-heading mx-auto max-w-2xl text-center">
        <p className="eyebrow flex items-center justify-center gap-2 text-primary"><Sparkles className="h-3.5 w-3.5" /> Match the bride</p>
        <h1 className="mt-3 text-5xl md:text-6xl">Dressed to stand beside her.</h1>
        <p className="mt-3 text-sm text-muted-foreground">Share a photo of her lehenga, saree or fabric. We read its colours and zari, compose three groom looks that complement — never compete — then show you both side by side.</p>
      </motion.header>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mx-auto mt-12 grid max-w-4xl gap-8 border bg-card p-6 md:grid-cols-[280px_1fr] md:p-10">
        <button type="button" onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void pick(e.dataTransfer.files[0]); }}
          className="group relative grid aspect-[3/4] place-items-center overflow-hidden border border-dashed border-gold/60 bg-muted/40 transition-colors hover:border-gold">
          {photo ? <img src={photo} alt="Bride's outfit" className="h-full w-full object-cover" /> : (
            <span className="flex flex-col items-center gap-2 px-6 text-center text-sm text-muted-foreground">
              <ImagePlus className="h-8 w-8 text-gold" /> Tap or drop the bride's outfit photo
            </span>
          )}
          {photo && <span className="absolute bottom-2 left-2 bg-background/90 px-2 py-1 text-[0.65rem]">Change photo</span>}
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
        <div className="flex flex-col">
          <p className="eyebrow mb-3 text-muted-foreground">Occasion</p>
          <div className="flex flex-wrap gap-2">
            {OCCASIONS.map((o) => (
              <button key={o} type="button" onClick={() => setOccasion(o)} className={`border px-4 py-2 text-sm transition-colors ${occasion === o ? "border-primary bg-primary text-primary-foreground" : "hover:border-gold"}`}>{o}</button>
            ))}
          </div>
          {res && res.palette.length > 0 && (
            <div className="mt-8">
              <p className="eyebrow mb-3 text-gold">Her palette</p>
              <div className="flex flex-wrap gap-3">
                {res.palette.map((c) => (
                  <span key={c.hex} className="flex items-center gap-2 text-xs">
                    <span className="h-7 w-7 rounded-full border shadow-sm" style={{ backgroundColor: c.hex }} />{c.name}
                  </span>
                ))}
              </div>
              {res.zari && <p className="mt-3 text-xs text-muted-foreground">Zari & work: {res.zari}</p>}
              {res.summary && <p className="mt-2 text-sm">{res.summary}</p>}
            </div>
          )}
          <button onClick={submit} disabled={!photo || loading} className="mt-auto flex w-full items-center justify-center gap-2 bg-primary py-4 text-sm font-semibold tracking-wide text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60 md:mt-8">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Reading her outfit…</> : <><Sparkles className="h-4 w-4" /> Find his look</>}
          </button>
          <p className="mt-2 text-center text-[0.7rem] text-muted-foreground">The photo is only used to suggest looks and isn't saved.</p>
        </div>
      </motion.div>

      <div id="looks" className="mt-16 scroll-mt-28">
        {loading && <div className="grid gap-6 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="shimmer h-[520px] bg-muted" />)}</div>}
        {res?.error && <p className="mx-auto max-w-xl border border-primary/30 bg-primary/5 p-5 text-center text-sm">{res.error}</p>}
        <div className="grid gap-8 md:grid-cols-3">
          <AnimatePresence>{res?.looks.map((l, i) => <LookCard key={l.title + i} look={l} index={i} eyebrow={l.strategy} />)}</AnimatePresence>
        </div>
        {photo && res && res.looks.length > 0 && <CoupleTryOn bridePhoto={photo} looks={res.looks} />}
      </div>
    </div>
  );
}
