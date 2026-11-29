# Mahira-level royal redesign (round 2)

Goal: match the cinematic feel of mahira2.netlify.app — curtain opening on every visit, a richer menu bar, a full-screen video-style hero on desktop, and section-by-section reveal animations — while keeping shopping and Try-On front and centre. Men's wear only.

## 1. Curtain opening on every visit
- Play the curtain intro on every fresh page load (not once per session).
- Sequence (about 3.5s): dark stage with gold dust → glowing Swayamvar monogram and tagline → heavy maroon velvet curtains with gold trim part left/right → stage light fades into the hero.
- Keep a visible "Skip" button; reduced-motion users get a quick fade instead.
- Only on first load of the site, not when moving between pages inside it.

## 2. New menu bar (Mahira style)
- Thin top announcement strip (gold text on maroon).
- Main bar: centred Swayamvar wordmark, links split left (Shop, Wedding, Occasions) and right (Try-On, search, wishlist, account, bag).
- Transparent over the hero, turns into ivory glass with gold hairline once you scroll; shrinks slightly.
- Gold underline sweep on link hover; a "Collections" mega-menu with occasion photos.
- Phone: full-screen maroon menu that slides in with staggered links and a gold "Try it on" button.

## 3. Desktop hero rebuild
- Full-screen (100vh) hero with a slow cinematic motion background (generated men's sherwani clips / Ken-Burns on stills until real video is supplied).
- Large Cormorant headline revealed letter-by-letter, gold divider, two clear buttons: "Shop the collection" and "Try it on live".
- Three featured outfits shown as palace-arch cards on the right on desktop, floating with soft parallax; stacked carousel on phone.
- Scroll cue at the bottom; fixes the current empty/unbalanced desktop layout.

## 4. Sections and animations below the hero
- Gold-diamond ticker (keep), then: Occasions as tall arch tiles with hover zoom; "Royal Fitting Suite" Try-On showcase with before/after; Bestsellers rail; Craft story with parallax image; testimonial strip; closing call-to-action.
- Scroll reveals: fade-up, mask wipe on images, gold line draws, number count-ups.
- Subtle custom gold cursor glow on desktop only.

## 5. Checks
- Test phone (392px) and desktop (1440px) with screenshots; confirm intro plays on reload, skip works, menu works, and shopping/Try-On buttons still open correctly.

## Technical details
- RoyalIntro: drop sessionStorage gate; mount once in root so client-side navigation doesn't replay.
- SiteHeader rewrite with scroll state and mega-menu; TryOnHero replaced by new RoyalHero; framer-motion for choreography.
- Hero motion: generate 2–3 short men's ethnic clips (videogen) stored as assets with poster fallback; autoplay muted, playsInline, paused when tab hidden.
- All colors via existing tokens (maroon, ivory, champagne gold); no changes to cart, catalog, or Try-On logic.
