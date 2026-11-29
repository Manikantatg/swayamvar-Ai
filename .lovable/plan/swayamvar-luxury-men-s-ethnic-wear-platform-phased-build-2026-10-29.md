# Swayamvar — Luxury Men's Ethnic-Wear Platform (Phased Build)

Men's wear only (sherwanis, kurta sets, bandhgalas, Indo-westerns, jodhpuris, safas, mojaris, stoles, accessories). No women's products, models or imagery anywhere.

The PRD covers months of work, so we build it in phases. Each phase works on its own and ships. This plan covers **Phase 1 in full** and outlines the rest.

## Visual direction
- Pearl/ivory base, deep maroon accent, charcoal text, restrained champagne-gold details.
- Editorial serif headlines (Cormorant Garamond) + clean sans for UI (Manrope).
- Motion: soft page fades, image reveals on scroll, gold hairline hover underlines, slide-in bag drawer, shimmer reveal for try-on results. Honors reduced-motion.
- Mobile-first: sticky "Add to Bag" bar, bottom-sheet filters, touch-sized controls.

## Phase 1 — Storefront, accounts, bag (this build)
1. **Home**: full-bleed campaign hero with one CTA, Shop by Occasion (Wedding, Reception, Festive, Sangeet), curated collections, new arrivals, AI Try-On teaser, craftsmanship story, footer with policies/contact.
2. **Collection / Occasion pages**: product grid, filters (price, colour, size, fabric, occasion, in stock), sorting, mobile filter sheet, empty states.
3. **Search**: autocomplete by name, SKU, colour, category.
4. **Product page**: gallery with zoom, variant (size/colour) selection, live stock, price/sale price, fabric, craft, care, size guide, delivery estimate, returns, wishlist, Add to Bag, "Complete the Look" + similar styles (rules-based).
5. **Bag drawer + bag page**: quantities, coupon field, server-calculated totals.
6. **Accounts**: email sign-up/sign-in + Google, wishlist, saved addresses, order history shell.
7. **Sample catalogue**: ~16 products with generated editorial imagery, seeded in the database.

## Later phases (outlined, built on request)
- **Phase 2 — Checkout & payments**: guest checkout, addresses, Razorpay order + verified webhook, order lifecycle, confirmation page.
- **Phase 3 — AI Try-On**: consent screen, private photo upload, background job with queued/processing/done/failed states, shimmer reveal, delete action, daily quota and spend caps. Uses the built-in AI image model now; provider stays swappable.
- **Phase 4 — Admin**: roles (Super Admin, Store, Inventory, Order, Marketing, Content), products/SKUs/stock movements, orders, coupons, homepage CMS, KPI dashboard, audit log.
- **Phase 5 — WhatsApp & analytics**: order notifications (needs Meta Business account), event tracking and funnel dashboards.

## Needs from you (not blocking Phase 1)
- Temporary men's wear images (AI-generated) are used for the logo, products and banners; you can swap in real photos anytime later.
- Razorpay keys (Phase 2), WhatsApp Business account (Phase 5).

## Technical details
- TanStack Start (the PRD suggests Next.js; this platform uses TanStack Start, equivalent capability) + Tailwind + shadcn, framer-motion for animation.
- Lovable Cloud for database, auth, storage. Tables: products, product_images, variants (SKU/size/colour/stock), categories, collections, carts/cart_items, wishlists, addresses, coupons, orders/order_items, profiles, user_roles (separate table, security-definer check).
- Prices and stock read server-side only; cart totals computed in a server function.
- Per-route head() metadata; tests for coupon/total rules.
