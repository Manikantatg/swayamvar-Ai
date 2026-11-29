# AI Outfit Stylist, Admin (Phase 4) and Bag/Wishlist polish

Men's wear only throughout. Three parts, built in this order.

## 1. AI Outfit Stylist
- New "Style Me" page (link in header, home page teaser, and a button on the shop page).
- Shopper fills a short form: occasion (Wedding, Reception, Sangeet, Festive, Haldi, Other), preferred style (chips: Regal, Minimal, Contemporary, Traditional, Indo-western + free text), colour preference (optional), budget (slider in INR), size (optional).
- The AI reads only our real catalogue and returns 3 complete looks (main piece + matching safa/mojari/stole/accessory where available), each with a short "why this works" note and total price.
- **Nearby suggestions** under each look:
  - "Slightly above budget" and "Save more" alternatives within about 20% of the budget.
  - "Similar style" pieces in other colours/fabrics.
- Each piece shows Add to Bag and Wishlist; "Add whole look to bag" in one tap.
- Answers stream in with a shimmer card reveal; friendly messages for out-of-credits or busy errors. Works without signing in.
- Prices and stock come from the database, never from the AI, so totals are always correct.

## 2. Admin dashboard (Phase 4)
Separate `/admin` area, visible only to staff. Each role sees only its sections:

| Section | Super Admin | Store | Inventory | Order | Marketing | Content |
|---|---|---|---|---|---|---|
| KPI dashboard | yes | yes | – | yes | yes | – |
| Products & SKUs | yes | yes | stock only | – | – | – |
| Stock movements | yes | yes | yes | – | – | – |
| Orders | yes | yes | – | yes | – | – |
| Coupons | yes | – | – | – | yes | – |
| Homepage CMS | yes | – | – | – | yes | yes |
| Staff & roles | yes | – | – | – | – | – |
| Audit log | yes | yes (read) | – | – | – | – |

- **KPI dashboard**: revenue, orders, average order value, low-stock alerts, top products, 30-day charts.
- **Products & SKUs**: list/search, create/edit (name, category, occasion, colour, fabric, price, sale price, flags, description, craft, care, image), variants per size with SKU and stock.
- **Stock movements**: every stock change is recorded (restock, adjustment, sale, return) with reason and who did it; stock can only be changed through a movement.
- **Orders**: list with status filter, order detail, status changes (pending → paid → packed → shipped → delivered / cancelled / returned).
- **Coupons**: create, edit, activate/deactivate, percent off, minimum order.
- **Homepage CMS**: edit hero headline/subtitle/button, announcement bar text, featured collections order; the live home page reads these.
- **Staff & roles**: Super Admin adds staff by email and assigns roles.
- **Audit log**: who changed what and when, for every admin action.
- After this is built, your own account will be made Super Admin (sign up first if you haven't).

## 3. Small UX polish
- **Add to Bag**: button shows a spinner then a tick, product image "flies" to the bag icon, bag count bounces, toast with "View bag"; size reminder shakes the size picker if none chosen; sold-out sizes disabled with "Notify me" style label.
- **Wishlist**: heart pops with a small burst, instant feedback, signed-out shoppers' hearts are remembered and saved after they sign in; new Wishlist page in the account with Move to Bag.
- Bag drawer: quantity +/- with smooth number change, undo when removing an item.
- All animations respect reduced-motion.

## Technical details
- AI: server function calling Lovable AI Gateway (`openai/gpt-6-astra`, Responses API, streamed, strict JSON schema returning product IDs + notes). Catalogue (id, name, category, occasion, colour, fabric, price, stock) is sent in the prompt; the server validates returned IDs, re-prices, and computes nearby-budget alternatives with deterministic rules (pure function + tests). Handles 402/429 with clear messages.
- New tables (with grants + RLS via `has_role`): `stock_movements`, `order_items`, `site_content` (key/value JSON for CMS), `audit_log`. Admin write policies per role on products, variants, coupons, orders. Triggers: stock movement updates variant stock; audit log written by triggers on admin-managed tables.
- `is_staff()` helper; `/admin` routes under `_authenticated` with role check from `user_roles`; all admin server functions verify role server-side.
- Guest wishlist in browser storage, merged on sign-in.
- Tests: role-permission map, nearby-budget rule, stock movement math.
- Header/home read CMS content with fallbacks to current copy.
