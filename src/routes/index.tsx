import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, ScanFace, Sparkles, Camera, Diamond, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AnimatePresence } from "framer-motion";
import { useState } from "react";
import { productsQuery } from "@/lib/queries";
import { images } from "@/lib/images";
import { ProductCard } from "@/components/ProductCard";
import { Reveal } from "@/components/Reveal";
import { TryOnHero } from "@/components/TryOnHero";
import { TryOnStudio } from "@/components/TryOnStudio";
import emerald from "@/assets/royal-emerald-editorial.jpg";
import heroVideo from "@/assets/videos/royal_groom_hero.mp4.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Swayamvar — The Royal Celebration Collection & Virtual Try-On" },
      { name: "description", content: "Explore men’s celebration wear with live camera previews, AI styling and photo try-ons." },
      { property: "og:title", content: "Swayamvar — Your Virtual Fitting Room" },
      { property: "og:description", content: "Try sherwanis, bandhgalas and kurta sets on your own photo with AI Try-On." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery),
  component: Home,
});

const occasions = [
  { name: "Wedding", img: images["sherwani-maroon"], line: "For the groom" },
  { name: "Reception", img: images["bandhgala-black"], line: "Evening tailoring" },
  { name: "Sangeet", img: images["kurta-sage"], line: "Made to move" },
  { name: "Festive", img: images["kurta-ivory"], line: "Celebrate in silk" },
] as const;

function Home() {
  const { data: products } = useSuspenseQuery(productsQuery);
  const [trying, setTrying] = useState(false);
  const [heroLook, setHeroLook] = useState<string>();

  const newArrivals = products.filter((p) => p.is_new).slice(0, 4);
  const bestsellers = products.filter((p) => p.is_bestseller).slice(0, 4);

  const tryReady = products.filter((p) => p.tryon_enabled);
  const selectedTryProduct = tryReady.find((p) => p.image_key === heroLook) ?? tryReady[0];

  return (
    <>
      <TryOnHero onTry={(key) => { setHeroLook(key); setTrying(true); }} />
      <AnimatePresence>{trying && <TryOnStudio {...(selectedTryProduct ? { product: selectedTryProduct } : {})} products={tryReady} onClose={() => { setTrying(false); setHeroLook(undefined); }} />}</AnimatePresence>

      <div className="royal-ticker" aria-label="Heritage. Celebration. Individuality.">
        <div className="royal-ticker-track" aria-hidden="true">{[0, 1].map((copy) => <div key={copy} className="flex">{["Rooted in heritage", "Made for your moment", "The royal wedding edit", "A reflection of you"].map((text) => <span key={text}><Diamond />{text}</span>)}</div>)}</div>
      </div>

      <section id="royal-collection" className="royal-section mx-auto max-w-7xl scroll-mt-28 px-5 md:px-10">
        <Reveal className="royal-heading mb-10 text-center"><p className="eyebrow text-primary">The Swayamvar edit</p><h2 className="mt-3 text-4xl md:text-6xl">Dressed for <em className="text-primary">destiny.</em></h2><p className="mt-4 text-sm text-muted-foreground">Three expressions. One unforgettable entrance.</p></Reveal>
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 md:gap-7">
          {[{ title: "The royal groom", sub: "Sherwanis", image: images["sherwani-maroon"], category: "Sherwani" }, { title: "The modern heir", sub: "Indo-western", image: emerald, category: "Indo-Western" }, { title: "The evening gentleman", sub: "Bandhgalas", image: images["bandhgala-black"], category: "Bandhgala" }].map((item, i) => <Reveal key={item.title} delay={i * 0.12}>
            <Link to="/shop" search={{ category: item.category }} className="group block text-center"><div className={`editorial-portrait palace-arch overflow-hidden border border-gold/50 ${i === 1 ? "sm:mt-10" : ""}`}><img src={item.image} alt={item.title + " — men's celebration wear"} loading="lazy" width={768} height={1024} className="aspect-[3/4] w-full object-cover transition-transform duration-[1400ms] group-hover:scale-105" /></div><p className="eyebrow mt-6 text-muted-foreground">{item.sub}</p><h3 className="mt-2 font-display text-3xl">{item.title}</h3><span className="mt-4 inline-flex items-center gap-2 text-xs text-primary">Explore the edit <ArrowRight className="h-3.5 w-3.5" /></span></Link>
          </Reveal>)}
        </div>
      </section>

      <section className="royal-fittings border-y border-gold/40">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-14 md:grid-cols-[0.8fr_1.2fr] md:gap-16 md:px-10 md:py-20">
          <Reveal className="relative mx-auto w-full max-w-[340px]">
            <div className="palace-arch relative aspect-[4/5] overflow-hidden border border-gold/60">
              <img src={images['tryon-after']} alt="Illustrative preview of an ivory sherwani on a man" loading="lazy" width={768} height={1024} className="h-full w-full object-cover" />
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-primary/90 px-3 py-2 text-[0.6rem] text-primary-foreground">Illustrative AI preview</span>
            </div>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="eyebrow flex items-center gap-2 text-gold"><ScanFace className="h-4 w-4" /> The royal fitting suite</p>
            <h2 className="mt-4 text-4xl leading-tight md:text-6xl">Before the grand entrance,<br /><em className="text-gold">see yourself in it.</em></h2>
            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-3 text-xs text-primary-foreground/80"><span className="flex items-center gap-2"><Camera className="h-4 w-4 text-gold" /> Live camera</span><span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-gold" /> Photo try-on</span><span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-gold" /> Private to you</span></div>
            <div className="mt-8 flex flex-wrap gap-3"><Button variant="gold" onClick={() => setTrying(true)} className="h-12 px-6"><ScanFace /> Enter the fitting room <ArrowRight /></Button><Button asChild variant="outline" className="h-12 rounded-none border-gold/60 bg-transparent px-5 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/style-me"><Sparkles /> Style my occasion</Link></Button></div>
          </Reveal>
        </div>
      </section>

      {/* Occasions */}
      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-20">
        <Reveal className="royal-heading mb-9 text-center">
          <p className="eyebrow text-primary">The art of celebration</p>
          <h2 className="mt-3 text-4xl md:text-5xl">Every ceremony, considered.</h2>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
          {occasions.map((o, i) => (
            <Reveal key={o.name} delay={i * 0.08}>
              <Link to="/shop" search={{ occasion: o.name }} className="palace-arch group relative block aspect-[3/4] overflow-hidden border border-gold/40">
                <img src={o.img} alt={`${o.name} menswear`} loading="lazy" width={768} height={1024} className="h-full w-full object-cover transition-transform duration-[1400ms] group-hover:scale-110" />
                <div className="veil absolute inset-0 transition-opacity duration-500 group-hover:opacity-80" />
                <div className="absolute inset-x-0 bottom-0 p-4 text-ink-foreground md:p-6">
                  <p className="text-[0.65rem] tracking-[0.25em] uppercase opacity-80">{o.line}</p>
                  <p className="font-display text-3xl md:text-4xl">{o.name}</p>
                  <span className="mt-2 block h-px w-0 bg-gold transition-all duration-700 group-hover:w-16" />
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="royal-film relative isolate overflow-hidden text-ink-foreground">
        <video src={heroVideo.url} poster={images.hero} muted autoPlay loop playsInline preload="none" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
        <div className="veil absolute inset-0" />
        <Reveal className="relative mx-auto flex min-h-[460px] max-w-7xl flex-col items-center justify-end px-6 py-14 text-center md:min-h-[580px]"><p className="eyebrow text-gold">A Swayamvar story</p><h2 className="mt-4 text-5xl md:text-7xl">Not just worn.<br /><em>Remembered.</em></h2><Button asChild variant="gold" className="mt-7 h-12 px-6"><Link to="/shop" search={{ occasion: "Wedding" }}>The wedding collection <ArrowRight /></Link></Button></Reveal>
      </section>
      {/* New arrivals — ivory salon with a featured first piece */}
      <section className="salon-section">
        <div className="royal-section mx-auto max-w-7xl px-5 md:px-10">
          <Reveal className="mb-10 text-center">
            <p className="ornament eyebrow"><span>Just arrived</span></p>
            <h2 className="mt-3 text-4xl md:text-6xl">New this <em className="text-primary">season.</em></h2>
            <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">Fresh from the atelier — each piece ready for your fitting room.</p>
          </Reveal>
          <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-6">
            {newArrivals.map((p, i) => <div key={p.id} className={i % 2 ? "md:mt-12" : ""}><ProductCard p={p} index={i} /></div>)}
          </div>
          <div className="mt-10 text-center"><Button asChild variant="royal" className="h-11 px-6"><Link to="/shop">See all new pieces <ArrowRight /></Link></Button></div>
        </div>
      </section>

      {/* Bestsellers — maroon vault with ranked pieces */}
      <section className="vault-section">
        <div className="royal-section relative mx-auto max-w-7xl px-8 md:px-14">
          <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow text-gold">Most loved</p><h2 className="mt-2 text-4xl md:text-6xl">The <em className="text-gold">bestsellers.</em></h2></div>
            <p className="max-w-xs text-sm text-muted-foreground">The pieces grooms and their families return for, season after season.</p>
          </Reveal>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
            {bestsellers.map((p, i) => <div key={p.id}><p className="rank-badge mb-3">{String(i + 1).padStart(2, "0")}</p><div className="bg-background p-2 text-foreground"><ProductCard p={p} index={i} /></div></div>)}
          </div>
        </div>
      </section>

      {/* Craft */}
      <section className="royal-section mx-auto grid max-w-7xl items-center gap-8 px-5 md:grid-cols-5 md:gap-16 md:px-10">
        <Reveal className="md:col-span-3">
          <div className="atelier-frame relative">
            <img src={images.craft} alt="Artisan hand-stitching gold zardozi on maroon velvet" loading="lazy" width={1280} height={960} className="w-full object-cover transition-transform duration-[2000ms] hover:scale-105" />
          </div>
        </Reveal>
        <Reveal delay={0.1} className="md:col-span-2">
          <p className="eyebrow text-gold">The craft</p>
          <h2 className="mt-3 text-4xl leading-tight md:text-5xl">A legacy in<br /><em className="text-primary">every thread.</em></h2>
          <div className="gold-rule my-6 w-20" />
          <p className="text-muted-foreground">
            Zardozi. Dabka. Kasab. Discover the textures and traditions woven into our celebration collection.
          </p>
          <Button asChild variant="royal" className="mt-7 h-11"><Link to="/shop">Discover the collection <ArrowRight /></Link></Button>
        </Reveal>
      </section>
      {/* Personal stylist — dark candlelit stage */}
      <section className="stylist-stage">
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-6 py-16 md:grid-cols-2 md:px-10 md:py-24">
          <Reveal>
            <p className="eyebrow flex items-center gap-2 text-gold"><Diamond className="h-4 w-4" /> Your personal stylist</p>
            <h2 className="mt-4 text-5xl leading-[1.05] md:text-7xl">Your look,<br /><em className="text-gold">composed.</em></h2>
            <p className="mt-5 max-w-md text-ink-foreground/75">Tell us the occasion, your colours and your budget. Our stylist builds a complete look — then lets you try it on in one tap.</p>
            <ol className="mt-7 grid max-w-md gap-3 text-sm">
              {["Share your occasion and budget", "Receive a complete curated look", "Try the whole look on your photo"].map((t, k) => <li key={t} className="flex items-center gap-4 border-b border-gold/25 pb-3"><span className="font-display text-2xl text-gold">{k + 1}</span>{t}</li>)}
            </ol>
            <Button asChild variant="gold" className="mt-8 h-12 px-7"><Link to="/style-me"><Sparkles /> Meet your stylist <ArrowRight /></Link></Button>
          </Reveal>
          <Reveal delay={0.12} className="mx-auto grid w-full max-w-md grid-cols-2 gap-3">
            <div className="palace-arch aspect-[3/4] overflow-hidden border border-gold/50"><img src={images["sherwani-navy"]} alt="Navy sherwani look" loading="lazy" width={768} height={1024} className="h-full w-full object-cover" /></div>
            <div className="palace-arch mt-12 aspect-[3/4] overflow-hidden border border-gold/50"><img src={images["kurta-ivory"]} alt="Ivory kurta look" loading="lazy" width={768} height={1024} className="h-full w-full object-cover" /></div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
