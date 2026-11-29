# Try-On first: better results, full-look try-ons, and a Try-On led homepage

## 1. Better Try-On results (only the clothes change)
- **Outfit pictures made for Try-On:** for every Try-On-ready product, make a clean "flat-lay" picture: the garment alone on plain white, no model and no background. Google's try-on works best with these. Today it gets a photo of a model, so it redraws the whole person.
- Each product keeps its normal shop photo. The new flat-lay is used only for Try-On.
- **Studio guidance with Do / Don't cards** (simple line icons, no emojis):
  - Do: full-length or knee-up photo, facing the camera, arms relaxed, plain background, good light.
  - Don't: close-up selfies, sitting, crossed arms, more than one person, baggy layers covering the body.
- A quick check runs on the uploaded photo and warns if it is too small or too wide/narrow to be a standing shot.

## 2. Try on a full AI Stylist look in one go
- Each of the 3 looks from the AI Stylist gets a **"Try on this look"** button.
- The server combines the look's pieces (top, bottom and stole/accessory) into one white flat-lay picture. Try-On then runs **once** and shows the whole outfit on the shopper.
- The result shows a list of the pieces in the look, each with an Add button, plus "Add whole look to bag".
- Each look try-on counts as 1 of the 5 daily try-ons. It is saved in My Try-Ons with the look's name.
- Product pages keep the single-piece Try-On.

## 3. Homepage built around Try-On
- **New top section:** "See it on you before you buy." It has a before/after slider you can drag (a man's photo and the same man wearing a sherwani), a big **Try it on now** button, and a "3 steps · about 40 seconds" strip with line icons.
- Less empty space throughout: tighter sections and denser product grids, so more shows on a phone.
- **"Try-On ready" rail:** the Try-On pieces get a gold "Try On" badge and a one-tap Try button on each card.
- **Stylist + Try-On band:** "Tell us the occasion → get 3 looks → try the whole look on."
- The main headline stays, but the Try-On section comes first. The occasions, bestsellers and craft sections stay, made more compact.
- A floating **Try On** pill appears on mobile after you scroll.

## 4. Small details, done well
- **Add to bag button** shows the steps: a spinner, then a tick, then "Added". The bag icon count bounces. If no size is picked, the size row shakes and gets a short hint.
- The wishlist heart fills with a little burst, and a quiet message lets you undo.
- All icons are SVG line icons (no emojis), with clear focus rings and big enough tap areas on mobile.
- Motion is turned down for people who have reduced motion switched on.

## Technical details
- New product field `tryon_image_key` maps to new generated flat-lay assets in `src/lib/images.ts`. Falls back to `image_key`.
- `vertex.server.ts`: add `baseSteps` (default 32) and keep `personGeneration: "allow_adult"`. Send the product image only as a white-background garment image.
- Composite: since the edge worker has no image library, ready-made composites are generated per stylist pairing as assets wouldn't scale. So the browser builds the composite instead: in the studio, the selected pieces' flat-lays are drawn on a 1024×1024 white canvas (grid layout) and sent as `productImage` along with the list of `productIds`. The server checks that every ID is Try-On enabled and that the look size is 2–4 pieces.
- `generateTryOn` accepts `{ productIds[], photo, composite? }`. The record stores `productIds` and `lookName`. The daily quota rule stays the same and its test is extended (a look counts as 1).
- `TryOnStudio` gets `initialLook` support. `style-me.tsx` gets a "Try on this look" button. `MyTryOns` shows looks.
- Homepage: new `TryOnHero` with a drag compare slider (generated before/after images of a man) and a `TryOnRail`. The `ProductCard` badge gets a Try button.
- Images are temporary AI-generated menswear pictures. No women.
