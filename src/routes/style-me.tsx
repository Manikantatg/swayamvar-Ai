import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion } from "framer-motion";
import { LookCard } from "@/components/LookCard";
import { ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import { useRef, useState } from "react";
import { SKIN_TONES } from "@/lib/stylist";
import { recommendOutfits, type StylistResult } from "@/lib/stylist.functions";
import { formatINR } from "@/lib/pricing";

export const Route = createFileRoute("/style-me")({
  head: () => ({
    meta: [
      { title: "AI Stylist — Swayamvar Menswear" },
      { name: "description", content: "Describe your occasion, style and budget — get three complete men's ethnic looks from our collection." },
      { property: "og:title", content: "Swayamvar AI Stylist" },
      { property: "og:description", content: "Complete men's looks for your wedding, reception, sangeet or festive occasion, styled to your budget." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StyleMe,
});

const OCCASIONS = ["Wedding", "Reception", "Sangeet", "Festive", "Haldi", "Other"];
const STYLES = ["Regal", "Minimal", "Contemporary", "Traditional", "Indo-western"];
const SIZES = ["", "S", "M", "L", "XL", "XXL"];

function StyleMe() {
  const run = useServerFn(recommendOutfits);
  const [occasion, setOccasion] = useState("Wedding");
  const [styles, setStyles] = useState<string[]>(["Regal"]);
  const [colour, setColour] = useState("");
  const [notes, setNotes] = useState("");
  const [budget, setBudget] = useState(60000);
  const [size, setSize] = useState("");
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<StylistResult | null>(null);
  const [skinTone, setSkinTone] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const pickPhoto = async (f?: File) => {
    if (!f || !/^image\/(jpeg|png|webp)$/.test(f.type)) return;
    const url = URL.createObjectURL(f);
    try {
      const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      const k = Math.min(1, 1024 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      setPhoto(c.toDataURL("image/jpeg", 0.85));
    } finally { URL.revokeObjectURL(url); }
  };

  const submit = async () => {
    setLoading(true);
    setRes(null);
    try {
      const r = await run({ data: { occasion, styles, colour, notes, budget, size, skinTone, photo, avoidIds: seen } });
      setRes(r);
      setSeen((p) => [...r.looks.map((l) => l.items[0]?.id ?? ""), ...p].filter(Boolean).slice(0, 9));
      setTimeout(() => document.getElementById("looks")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch {
      setRes({ looks: [], error: "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-12 md:px-8 md:py-16">
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="royal-heading mx-auto max-w-2xl text-center">
        <p className="eyebrow flex items-center justify-center gap-2 text-primary"><Sparkles className="h-3.5 w-3.5" /> Your personal stylist</p>
        <h1 className="mt-3 text-5xl md:text-6xl">Your look, composed.</h1>
        <p className="mt-3 text-sm text-muted-foreground">Tell us about the occasion. We'll pair a hero piece with the right safa, mojari and stole — all from our collection.</p>
      </motion.header>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        className="mx-auto mt-12 max-w-3xl space-y-8 border bg-card p-6 md:p-10"
      >
        <Field label="Occasion">
          <div className="flex flex-wrap gap-2">
            {OCCASIONS.map((o) => <Chip key={o} on={occasion === o} onClick={() => setOccasion(o)}>{o}</Chip>)}
          </div>
        </Field>
        <Field label="Preferred style (pick any)">
          <div className="flex flex-wrap gap-2">
            {STYLES.map((s) => (
              <Chip key={s} on={styles.includes(s)} onClick={() => setStyles((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]))}>{s}</Chip>
            ))}
          </div>
        </Field>
        <Field label="Your skin tone (optional)">
          <div className="flex flex-wrap gap-2">
            {SKIN_TONES.map((t, i) => (
              <Chip key={t} on={skinTone === t} onClick={() => setSkinTone(skinTone === t ? "" : t)}>
                <span className="flex items-center gap-2"><span className="h-4 w-4 rounded-full border" style={{ backgroundColor: `var(--skin-${i + 1})` }} />{t}</span>
              </Chip>
            ))}
            <Chip on={!skinTone} onClick={() => setSkinTone("")}>Skip</Chip>
          </div>
        </Field>
        <Field label="Or let us read your photo (optional)">
          <div className="flex items-center gap-4">
            {photo ? (
              <div className="relative h-24 w-[72px] shrink-0 overflow-hidden border">
                <img src={photo} alt="Your photo" className="h-full w-full object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setPhoto(null)} className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-background/90"><X className="h-3 w-3" /></button>
              </div>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} className="grid h-24 w-[72px] shrink-0 place-items-center border border-dashed border-gold/60 text-gold hover:border-gold" aria-label="Upload your photo"><ImagePlus className="h-6 w-6" /></button>
            )}
            <p className="text-xs text-muted-foreground">Upload a clear photo and our stylist picks the colours and cuts from our collection that suit you best. It's used only for this suggestion and never saved.</p>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
          </div>
        </Field>
        <Field label={`Budget for the full look · ${formatINR(budget)}`}>
          <input type="range" min={5000} max={250000} step={1000} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="w-full accent-[var(--color-primary)]" aria-label="Budget" />
          <div className="mt-1 flex justify-between text-xs text-muted-foreground"><span>₹5,000</span><span>₹2,50,000</span></div>
        </Field>
        <div className="grid gap-6 md:grid-cols-2">
          <Field label="Colour preference (optional)">
            <input value={colour} onChange={(e) => setColour(e.target.value)} placeholder="Ivory, maroon, pastel…" className="w-full border-b bg-transparent py-2 outline-none focus:border-gold" maxLength={40} />
          </Field>
          <Field label="Your size (optional)">
            <select value={size} onChange={(e) => setSize(e.target.value)} className="w-full border-b bg-transparent py-2 outline-none focus:border-gold">
              {SIZES.map((s) => <option key={s} value={s}>{s || "Any size"}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Anything else? (optional)">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={400} placeholder="Day-time ceremony in Udaipur, I'm the groom's brother…" className="w-full resize-none border-b bg-transparent py-2 outline-none focus:border-gold" />
        </Field>
        <button disabled={loading} className="flex w-full items-center justify-center gap-2 bg-primary py-4 text-sm font-semibold tracking-wide text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-70">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Styling your looks…</> : <><Sparkles className="h-4 w-4" /> Style me</>}
        </button>
      </motion.form>

      <div id="looks" className="mt-16 scroll-mt-28">
        {loading && (
          <div className="grid gap-6 md:grid-cols-3">
            {[0, 1, 2].map((i) => <div key={i} className="shimmer h-[520px] bg-muted" />)}
          </div>
        )}
        {res?.error && <p className="mx-auto max-w-xl border border-primary/30 bg-primary/5 p-5 text-center text-sm">{res.error}</p>}
        <div className="grid gap-8 md:grid-cols-3">
          <AnimatePresence>
            {res?.looks.map((l, i) => <LookCard key={l.title + i} look={l} index={i} budget={budget} />)}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow mb-3 text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={`border px-4 py-2 text-sm transition-all duration-300 ${on ? "border-primary bg-primary text-primary-foreground" : "hover:border-foreground"}`}>
      {children}
    </button>
  );
}

