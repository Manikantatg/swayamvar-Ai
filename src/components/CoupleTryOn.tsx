import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download, ImagePlus, Loader2, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { generateTryOn } from "@/lib/tryon.functions";
import type { Look } from "@/lib/stylist";

async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    const k = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.88);
  } finally { URL.revokeObjectURL(url); }
}

function load(src: string) {
  return new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
}

/** Side-by-side couple card: bride photo untouched, groom dressed by the photo Try-On. */
async function composeCouple(bride: string, groom: string): Promise<string> {
  const [b, g] = await Promise.all([load(bride), load(groom)]);
  const css = getComputedStyle(document.documentElement);
  const W = 1600, H = 1200, pad = 60, gap = 40, pw = (W - pad * 2 - gap) / 2, ph = H - pad * 2 - 90;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = css.getPropertyValue("--primary") || "maroon";
  x.fillRect(0, 0, W, H);
  const draw = (im: HTMLImageElement, left: number) => {
    const s = Math.max(pw / im.width, ph / im.height);
    const w = im.width * s, h = im.height * s;
    x.save();
    x.beginPath(); x.rect(left, pad, pw, ph); x.clip();
    x.drawImage(im, left + (pw - w) / 2, pad + (ph - h) / 2, w, h);
    x.restore();
    x.strokeStyle = css.getPropertyValue("--gold") || "goldenrod"; x.lineWidth = 4;
    x.strokeRect(left - 8, pad - 8, pw + 16, ph + 16);
  };
  draw(b, pad); draw(g, pad + pw + gap);
  x.fillStyle = css.getPropertyValue("--gold") || "goldenrod";
  x.font = "48px 'Cormorant Garamond', serif"; x.textAlign = "center";
  x.fillText("Together, by Swayamvar", W / 2, H - 45);
  return c.toDataURL("image/jpeg", 0.92);
}

export function CoupleTryOn({ bridePhoto, looks }: { bridePhoto: string; looks: Look[] }) {
  const { user } = useAuth();
  const run = useServerFn(generateTryOn);
  const ref = useRef<HTMLInputElement>(null);
  const [groom, setGroom] = useState<string | null>(null);
  const [lookIdx, setLookIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const look = looks[lookIdx];

  const go = async () => {
    if (!groom || !look?.items[0]) return;
    setBusy(true); setErr(null); setCard(null);
    try {
      const r = await run({ data: { productId: look.items[0].id, photo: groom } });
      if (!r.ok) { setErr(r.error); return; }
      setCard(await composeCouple(bridePhoto, r.image));
    } catch (e) {
      setErr((e as Error).message || "Couldn't create the look. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <section className="mx-auto mt-20 max-w-4xl border bg-card p-6 md:p-10">
      <p className="eyebrow flex items-center gap-2 text-primary"><Sparkles className="h-3.5 w-3.5" /> See you together</p>
      <h2 className="mt-2 font-display text-4xl">The couple, side by side.</h2>
      <p className="mt-2 text-sm text-muted-foreground">Add the groom's full-length photo. We dress him in the look you pick and place him beside her outfit — his face and build stay his own. Uses one of today's photo try-ons.</p>
      {!user ? (
        <Link to="/auth" className="mt-6 inline-block bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Sign in to create your couple card</Link>
      ) : (
        <div className="mt-6 grid gap-6 md:grid-cols-[200px_1fr]">
          <button type="button" onClick={() => ref.current?.click()} className="grid aspect-[3/4] place-items-center overflow-hidden border border-dashed border-gold/60 bg-muted/40 hover:border-gold">
            {groom ? <img src={groom} alt="Groom" className="h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-2 p-4 text-center text-sm text-muted-foreground"><ImagePlus className="h-7 w-7 text-gold" />Groom's photo</span>}
          </button>
          <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setGroom(await shrink(f)); }} />
          <div className="flex flex-col">
            <p className="eyebrow mb-3 text-muted-foreground">His look</p>
            <div className="flex flex-wrap gap-2">
              {looks.map((l, i) => (
                <button key={l.title + i} type="button" onClick={() => setLookIdx(i)} className={`border px-4 py-2 text-sm ${i === lookIdx ? "border-primary bg-primary text-primary-foreground" : "hover:border-gold"}`}>{l.title}</button>
              ))}
            </div>
            <button onClick={go} disabled={!groom || busy} className="mt-auto flex items-center justify-center gap-2 bg-primary py-4 text-sm font-semibold text-primary-foreground disabled:opacity-60 md:mt-8">
              {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> Dressing the groom… (about 30s, keep this screen open)</> : <><Sparkles className="h-4 w-4" /> Create our couple card</>}
            </button>
            {err && <p className="mt-3 text-sm text-primary">{err}</p>}
          </div>
        </div>
      )}
      {card && (
        <div className="mt-8">
          <img src={card} alt="Bride and groom side by side" className="w-full border" />
          <a href={card} download="swayamvar-couple.jpg" className="mt-3 inline-flex items-center gap-2 border px-5 py-2 text-sm hover:border-gold"><Download className="h-4 w-4" /> Download</a>
        </div>
      )}
    </section>
  );
}
