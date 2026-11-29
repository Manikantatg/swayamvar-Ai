import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, CircleCheck, CircleX, Download, Lock, RefreshCw, Sparkles, Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { productImage, tryOnImage } from "@/lib/images";
import { formatINR } from "@/lib/pricing";
import { generateTryOn, getTryOnQuota } from "@/lib/tryon.functions";
import { trackEvent } from "@/lib/firebase";
import type { ProductWithVariants } from "@/lib/types";
import { Button } from '@/components/ui/button';
import { LiveTryOnCamera } from '@/components/LiveTryOnCamera';
import { AiLiveMirror } from '@/components/AiLiveMirror';

/** Resize to a 1024px long edge JPEG so uploads stay small and fast. */
async function prepPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose a photo (JPG, PNG or WebP)");
  if (file.size > 20 * 1024 * 1024) throw new Error("That photo is too large — please use one under 20 MB");
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Photo processing is unavailable");
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.9);
}

/** Warn early when the photo can't be a standing, full-length shot. */
function photoHint(w: number, h: number): string | null {
  if (Math.max(w, h) < 512) return "This photo is quite small — a sharper one gives a better result.";
  if (w / h > 1.05) return "This looks like a landscape shot. A tall, full-length photo works best.";
  return null;
}

export type LookPiece = { id: string; name: string; slug: string; image_key: string; price: number };
export type StudioLook = { title: string; items: LookPiece[] };

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src; });
}

/** Lay the look's flat-lays on one white canvas: main piece large, the rest stacked beside it. */
async function composeLook(items: LookPiece[]): Promise<string> {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 1024;
  const g = c.getContext("2d");
  if (!g) throw new Error("Outfit processing is unavailable");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1024, 1024);
  const imgs = await Promise.all(items.map((it) => loadImg(tryOnImage(it.image_key))));
  const fit = (im: HTMLImageElement, x: number, y: number, w: number, h: number) => {
    const s = Math.min(w / im.width, h / im.height);
    g.drawImage(im, x + (w - im.width * s) / 2, y + (h - im.height * s) / 2, im.width * s, im.height * s);
  };
  const [main, ...rest] = imgs;
  if (!main) throw new Error("Choose an outfit first");
  if (!rest.length) fit(main, 40, 40, 944, 944);
  else {
    fit(main, 24, 24, 620, 976);
    const h = 976 / rest.length;
    rest.forEach((im, i) => fit(im, 668, 24 + i * h, 332, h - 16));
  }
  return c.toDataURL("image/jpeg", 0.92);
}

export function TryOnStudio({ product, products, look, onClose }: { product?: ProductWithVariants; products?: ProductWithVariants[]; look?: StudioLook; onClose: () => void }) {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const options = (products ?? []).filter((p) => p.tryon_enabled);
  const [pick, setPick] = useState(product?.id ?? "");
  const [hint, setHint] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState<'upload' | 'camera' | 'ai'>('upload');
  const fileRef = useRef<HTMLInputElement>(null);
  const quota = useQuery({ queryKey: ["tryon-quota", user?.uid], queryFn: () => getTryOnQuota(), enabled: !!user });
  const chosen = options.find((p) => p.id === pick) ?? product;
  const backTo = product ? `/product/${product.slug}` : "/style-me";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [busy, onClose]);

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const url = await prepPhoto(f);
      const im = await loadImg(url);
      setHint(photoHint(im.naturalWidth, im.naturalHeight));
      setPhoto(url);
      setResult(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "We couldn't read that photo");
    }
  };

  const run = async () => {
    if (!photo || (!look && !chosen)) return;
    setBusy(true);
    setResult(null);
    try {
      // Widen the outfit picture to the wearer's build so Google keeps his body size.
      const { fitGarmentToBody } = await import("@/lib/body-fit-browser");
      const base = look ? await composeLook(look.items) : tryOnImage(chosen!.image_key);
      const { garment } = await fitGarmentToBody(base, photo).catch(() => ({ garment: look ? base : undefined }));
      const r = look
        ? await generateTryOn({ data: { productIds: look.items.map((i) => i.id), photo, garment: garment ?? base, lookName: look.title } })
        : await generateTryOn({ data: { productIds: chosen ? [chosen.id] : [], photo, ...(garment ? { garment } : {}) } });
      qc.setQueryData(["tryon-quota", user?.uid], { remaining: r.remaining, limit: r.limit });
      if (!r.ok) return void toast.error(r.error);
      setResult(r.image);
      qc.invalidateQueries({ queryKey: ["my-tryons"] });
      void trackEvent("tryon_generated", { item_id: look ? "look" : chosen?.id });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong — please try again");
    } finally {
      setBusy(false);
    }
  };

  const remaining = quota.data?.remaining;

  if (typeof document === "undefined") return null;
  return createPortal(
    <motion.div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-ink/60 backdrop-blur-sm md:items-center md:p-6"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => !busy && onClose()}>
      <motion.div role="dialog" aria-modal="true" aria-label="AI Try-On" onClick={(e) => e.stopPropagation()}
        initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative flex max-h-full w-full max-w-5xl flex-col overflow-y-auto bg-background md:max-h-[92vh]">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <p className="flex items-center gap-2 font-display text-2xl"><Sparkles className="h-5 w-5 text-gold" /> Try-On studio</p>
          <div className="flex items-center gap-4">
            {user && remaining !== undefined && <span className="text-xs text-muted-foreground">{remaining} of {quota.data?.limit} left today</span>}
            <Button variant="ghost" size="icon" aria-label="Close" disabled={busy} onClick={onClose}><X className="h-5 w-5" /></Button>
          </div>
        </div>

        {loading ? (
          <div className="shimmer m-6 h-80 bg-muted" />
        ) : !user ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <Lock className="h-8 w-8 text-gold" />
            <h2 className="mt-4 text-4xl">Sign in to try it on</h2>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">Your try-ons are saved privately to your account so you can compare looks later.</p>
            <Link to="/auth" search={{ redirect: backTo }} className="mt-6 bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground">Sign in</Link>
          </div>
        ) : (
          <div className="grid gap-6 p-5 md:grid-cols-[1fr_1.2fr] md:p-6">
            <div className="space-y-5">
              <div>
                <p className="eyebrow mb-2 text-muted-foreground">1 · Your photo</p>
                <div className="mb-3 grid grid-cols-3 gap-1 border bg-secondary p-1" role="group" aria-label="Photo source">
                  <Button variant={source === 'upload' ? 'default' : 'ghost'} disabled={busy} aria-pressed={source === 'upload'} onClick={() => setSource('upload')}><Upload /> Upload photo</Button>
                  <Button variant={source === 'camera' ? 'default' : 'ghost'} disabled={busy} aria-pressed={source === 'camera'} onClick={() => setSource('camera')}><Camera /> Camera</Button>
                  <Button variant={source === 'ai' ? 'default' : 'ghost'} disabled={busy} aria-pressed={source === 'ai'} onClick={() => setSource('ai')}><Sparkles /> AI live</Button>
                </div>
                <input ref={fileRef} type="file" accept="image/*" className="sr-only" aria-label="Upload your photo" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ''; }} />
                {source === 'ai' ? <AiLiveMirror garment={(look?.items[0] ?? chosen) ? { imageKey: (look?.items[0] ?? chosen)!.image_key, name: (look?.items[0] ?? chosen)!.name } : undefined} onCapture={url => { setPhoto(url); setResult(null); setSource('upload'); setHint(null); }} /> : source === 'camera' ? <LiveTryOnCamera imageKey={look?.items[0]?.image_key ?? chosen?.image_key} onCapture={url => { setPhoto(url); setResult(null); setSource('upload'); setHint(null); }} /> : <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy}
                  onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}
                  className="group relative flex h-auto aspect-[4/3] w-full whitespace-normal p-0 md:aspect-[4/5] items-center justify-center overflow-hidden border border-dashed transition-colors hover:border-gold">
                  {photo ? (
                    <>
                      <img src={photo} alt="Your photo" className="h-full w-full object-contain" />
                      <span className="absolute bottom-3 left-3 flex items-center gap-1.5 bg-background/90 px-3 py-1.5 text-xs font-semibold"><RefreshCw className="h-3.5 w-3.5" /> Change photo</span>
                    </>
                  ) : (
                    <span className="flex flex-col items-center gap-2 px-6 text-center text-sm">
                      <span className="flex gap-2 text-gold"><Upload className="h-6 w-6" /><Camera className="h-6 w-6" /></span>
                      <span className="font-semibold">Choose your photo</span>
                      <span className="text-xs text-muted-foreground">Full length, facing forward, good light, just you in the frame.</span>
                    </span>
                  )}
                </Button>}
                {hint && <p role="status" className="mt-2 border-l-2 border-gold bg-secondary/50 px-3 py-2 text-xs">{hint}</p>}
                <PhotoGuide />
              </div>
              {look ? (
              <div>
                <p className="eyebrow mb-2 text-muted-foreground">2 · The full look · one try-on</p>
                <p className="font-display text-xl leading-tight">{look.title}</p>
                <div className="mt-2 flex gap-2">
                  {look.items.map((it) => (
                    <div key={it.id} className="w-16 shrink-0" title={it.name}>
                      <img src={tryOnImage(it.image_key)} alt={it.name} className="h-20 w-16 border bg-background object-contain" />
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{look.items.length} pieces · {formatINR(look.items.reduce((a, b) => a + b.price, 0))}</p>
              </div>
              ) : chosen && (
              <div>
                <p className="eyebrow mb-2 text-muted-foreground">2 · The outfit</p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {options.map((p) => (
                    <Button variant="ghost" key={p.id} onClick={() => { setPick(p.id); setResult(null); }} disabled={busy} title={p.name} aria-pressed={p.id === pick}
                      className={`h-auto shrink-0 border-2 p-0 transition-all ${p.id === pick ? "border-gold" : "border-transparent opacity-70 hover:opacity-100"}`}>
                      <img src={productImage(p.image_key)} alt={p.name} className="h-20 w-16 object-cover" />
                    </Button>
                  ))}
                </div>
                <p className="mt-2 text-sm">{chosen.name} · <span className="text-muted-foreground">{chosen.price > 0 ? formatINR(chosen.sale_price ?? chosen.price) : "Price coming soon"}</span></p>
              </div>
              )}
              <Button onClick={run} disabled={!photo || (!look && !chosen) || busy || remaining === 0 || quota.isLoading || quota.isError}
                className="flex h-12 w-full items-center justify-center gap-2 bg-primary py-4 text-sm font-semibold text-primary-foreground transition-opacity disabled:opacity-50">
                <Sparkles className="h-4 w-4" /> {busy ? "Tailoring your look…" : remaining === 0 ? "Come back tomorrow" : "3 · See it on me"}
              </Button>
              {quota.isError && <p role="alert" className="text-xs text-destructive">Unable to check today's allowance. <Button variant="link" onClick={() => quota.refetch()}>Retry</Button></p>}
              <p className="text-xs text-muted-foreground">Your photo is saved privately to your account. Deleting a try-on removes both pictures.</p>
            </div>

            <div className="relative min-h-[520px] overflow-hidden bg-muted md:min-h-[640px]">
              <AnimatePresence mode="wait">
                {busy ? (
                  <motion.div key="busy" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0">
                    {photo && <img src={photo} alt="" className="h-full w-full scale-105 object-cover opacity-40 blur-md" />}
                    <div className="shimmer absolute inset-0" />
                    <div className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-border">
                      <motion.div className="h-full bg-gold" initial={{ width: "0%" }} animate={{ width: "92%" }} transition={{ duration: 45, ease: "easeOut" }} />
                    </div>
                    <p className="absolute inset-x-0 top-1/2 text-center font-display text-2xl">Our tailors are at work… <span className="block text-sm text-muted-foreground">usually under a minute</span></p>
                  </motion.div>
                ) : result && photo ? (
                  <motion.div key="res" initial={{ opacity: 0, scale: 1.02 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }} className="absolute inset-0 flex flex-col">
                    <CompareSlider before={photo} after={result} />
                    <div className="flex flex-wrap gap-2 bg-background p-3">
                      <a href={result} download={`swayamvar-${look ? "look" : chosen?.slug}.png`} className="flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold hover:border-foreground"><Download className="h-3.5 w-3.5" /> Download</a>
                      <Button variant="outline" size="sm" onClick={() => setResult(null)}>{look ? "Try again" : "Try another outfit"}</Button>
                      {look ? (
                        <Button onClick={onClose} className="ml-auto whitespace-normal">Back to the look</Button>
                      ) : chosen && (
                        <Link to="/product/$slug" params={{ slug: chosen.slug }} onClick={onClose} className="ml-auto bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">Choose size & add to bag</Link>
                      )}
                      <p className="w-full text-[0.65rem] text-muted-foreground">AI preview: facial details, proportions and accessories may vary. Not a fit guarantee.</p>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0">
                    {look ? (
                      <div className="grid h-full grid-cols-2 gap-2 bg-background p-4">
                        {look.items.map((it) => <img key={it.id} src={tryOnImage(it.image_key)} alt={it.name} className="h-full w-full object-contain" />)}
                      </div>
                    ) : chosen && <img src={productImage(chosen.image_key)} alt={chosen.name} className="h-full w-full object-cover opacity-80" />}
                    <p className="absolute inset-x-0 bottom-0 bg-background/90 p-4 text-center text-sm">Your look will appear here</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

export function CompareSlider({ before, after }: { before: string; after: string }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="relative min-h-0 flex-1 select-none overflow-hidden">
      <img src={after} alt="You in the outfit" className="absolute inset-0 h-full w-full object-contain" />
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <img src={before} alt="Your photo" className="absolute inset-0 h-full w-full object-contain" />
      </div>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-gold" style={{ left: `${pos}%` }} />
      <span className="absolute left-3 top-3 bg-background/90 px-2 py-1 text-[0.65rem] font-semibold">Before</span>
      <span className="absolute right-3 top-3 bg-gold px-2 py-1 text-[0.65rem] font-semibold text-gold-foreground">After</span>
      <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} aria-label="Compare before and after"
        className="absolute inset-x-0 bottom-3 mx-auto w-2/3 accent-[var(--gold)]" />
    </div>
  );
}

const DOS = ["Full-length or knee-up", "Facing the camera, arms relaxed", "Plain background, good light"];
const DONTS = ["Close-up selfies or sitting", "Crossed arms or bags", "More than one person"];

function PhotoGuide() {
  return (
    <div className="mt-3 grid grid-cols-2 gap-2 text-[0.72rem]">
      <ul className="space-y-1.5 border p-3">
        <li className="eyebrow text-[0.6rem] text-foreground">Do</li>
        {DOS.map((d) => <li key={d} className="flex gap-1.5"><CircleCheck className="mt-px h-3.5 w-3.5 shrink-0 text-gold" />{d}</li>)}
      </ul>
      <ul className="space-y-1.5 border p-3">
        <li className="eyebrow text-[0.6rem] text-foreground">Avoid</li>
        {DONTS.map((d) => <li key={d} className="flex gap-1.5 text-muted-foreground"><CircleX className="mt-px h-3.5 w-3.5 shrink-0 text-primary" />{d}</li>)}
      </ul>
    </div>
  );
}
