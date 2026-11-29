<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Catalog reads and bag pricing go through server functions in src/lib/catalog.functions.ts; pricing rules live in src/lib/pricing.ts (pure, tested) — keeps totals server-authoritative.
- The bag is stored in the browser (src/lib/cart.tsx) and always re-priced on the server — guest checkout needs no account.
- Product images map from products.image_key via src/lib/images.ts — swap real photos without schema changes.
- AI stylist: the model only returns product IDs + copy (src/lib/stylist.server.ts); looks, totals and nearby-budget alternatives are computed by pure rules in src/lib/stylist.ts (tested) — prices never come from the AI.
- Backend is Firebase (user's choice): Firestore is accessed only server-side over REST with the service account (src/lib/firestore.server.ts) because firebase-admin can't run on the edge worker; browsers never touch Firestore, so Firestore security rules stay deny-all. Lovable Cloud is no longer used by app code.
- Sign-in is Firebase Auth in the browser (src/lib/firebase.ts); attachFirebaseAuth sends the ID token and requireFirebaseAuth verifies it with jose (src/lib/firebase-middleware.ts). Never call a server fn from currentIdToken/middleware — it would recurse.
- Post-login destinations use the pure tested signInDestination helper so provider-specific shopper entry cannot accidentally inherit staff routing.
- Products embed their variants (sizes/stock) in one Firestore doc; writes use updateTime preconditions so concurrent stock edits never overwrite each other. Per-user data (wishlist, addresses) lives in users/{uid}.
- Admin lives under src/routes/_authenticated/admin*; section access is defined once in src/lib/roles.ts and enforced in every admin server fn (src/lib/admin.functions.ts) via assertSection; roles live in user_roles/{uid}; owner emails in firebase-auth.server.ts always get Super Admin; each admin write appends to audit_log.
- Homepage copy (announcement, hero) comes from site_content via src/lib/content.functions.ts with in-code defaults as fallback.
- The storefront cinematic welcome is isolated in RoyalIntro, plays on every fresh page load (not in-app navigation), and is skippable and disabled for reduced motion; presentation changes preserve existing catalog, cart and Try-On contracts.
- AI Try-On uses Google Vertex virtual-try-on-001 (src/lib/vertex.server.ts, key VERTEX_AI_API_KEY); only signed-in shoppers, daily limit rule in src/lib/tryon.ts (tested, IST day); photos/results stored privately in Firebase Storage under tryons/{uid}/{id}/ and only served through ownership-checked server fns (src/lib/tryon.functions.ts).
- Photo try-on quota reads the admin store setting server-side and reserves usage with Firestore updateTime preconditions before inference, returning reservations on failure; prevents concurrent requests bypassing the daily cap.
- Product display and Try-On resolve paired images in src/lib/images.ts; tryOnImage uses a matching garment reference when available, otherwise productImage — keeps one garment identity across shopping and inference. Full stylist looks are composited client-side on white and sent in one call.
- Live camera preview uses lazily loaded MediaPipe Pose and a local 2D main-garment overlay; only a raw captured frame enters the existing Google generation flow, keeping camera frames private and AI generation separate from approximate live tracking.
- AI live mirror uses Decart Lucy VTON via short-lived tokens minted by createLiveToken (src/lib/decart.functions.ts, signed-in only); DECART_API_KEY never reaches the browser.
- ERP/CRM/analytics/finance server fns live in src/lib/erp.functions.ts; their math (GST split, segments, PO receiving, P&L) is pure in src/lib/erp.ts (tested) — keeps reports consistent and checkable.
- Shopper funnel events (view/add_to_bag/checkout) go to Firestore `events` with no personal data; signed-in bags mirror to `carts/{uid}` via CartSync for abandoned-bag follow-up.
- Stock changes from returns and purchase orders reuse the same updateTime-guarded write + stock_movements ledger as manual adjustments.

- Shared storefront branding uses BrandLogo and CDN pointers for the supplied logo; RoyalIntro uses token-based procedural velvet folds and the homepage separates editorial still photography from the campaign film — preserves brand consistency and clear product visibility.
- The homepage hero presents three photographic occasion edits in TryOnHero; each Try-On entry selects its matching catalog image_key in the page-level studio — keeps occasion browsing and fitting consistent without duplicating the generation flow.
- Photo Try-On widens the garment picture to the wearer's measured build (src/lib/body-fit.ts pure + tested, body-fit-browser.ts runs MediaPipe locally) before calling Google — the model copies the garment's cut, so a slim flat-lay otherwise slims a fuller wearer. Avoid *.client.ts names for modules imported by SSR components (import protection blocks them).
- AI Stylist shuffles the catalogue per request and passes recently suggested main IDs as an avoid list (shuffled in src/lib/stylist.ts, tested) — stops catalogue order from biasing picks. Couple card in Match the Bride reuses generateTryOn for the groom and composites bride+groom side by side on the client, never in one AI scene.
