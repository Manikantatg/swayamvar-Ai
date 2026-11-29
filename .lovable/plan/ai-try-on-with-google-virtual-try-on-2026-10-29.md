# AI Try-On with Google Virtual Try-On

Signed-in shoppers upload a photo of themselves and see any Try-On-ready outfit on it. Each try-on is saved to their account so they can see it again later.

## What shoppers get
- **Try it on** button on every Try-On-ready product (the button exists today but only says "launches soon"). It opens a full-screen Try-On studio.
- **Studio steps:**
  1. Upload or take a photo, with tips on what works best (full body, facing forward, good light) and a preview.
  2. Pick the outfit. The current product is pre-selected, and they can switch to any other Try-On-ready piece.
  3. Generate. While it works, a shimmer animation and a gold progress line show, then the result fades in.
- **Result:** the shopper's photo and the try-on picture side by side with a slider to compare them, plus Download, Try another outfit and Add to Bag.
- **"My Try-Ons" tab** on the account page: a gallery of past try-ons with the outfit name. Each one can be opened, added to the bag or deleted.
- **Signed-out shoppers** see "Sign in to try it on", and come back to the same product after signing in.
- **Daily limit:** 5 try-ons per shopper per day (I picked this number, so you can change it). The studio shows how many are left today.
- **Clear messages** when a photo is too large, isn't a photo, has no person in it, or the service is busy.
- **Privacy:** a note in the studio says the photo is saved privately to their account and that deleting a try-on removes both pictures.

## What you need to do in Google Cloud (project swayamvar-280f8)
1. **Turn on billing.** In Firebase this means upgrading to the Blaze plan. Google charges per try-on image.
2. **Vertex AI key:** use the Vertex AI API key you just shared. After you approve, I'll ask you to re-enter it in a secure form (saved as `VERTEX_AI_API_KEY`) and the server sends it as `x-goog-api-key`. Because the key appeared in chat, create a fresh one and delete the old one in Google Cloud → APIs & Services → Credentials, then enter the new one in the form.
3. **Give your Firebase service account permission** (IAM): add the role "Vertex AI User" to the firebase-adminsdk service account you already shared.
4. **Turn on Firebase Storage** (Storage → Get started) so photos can be saved.

No new keys are needed. The Firebase key you already saved is reused.

## Admin
- The admin products page already has a "Try-On ready" switch. It now controls which products show the button.
- The dashboard gets a count of try-ons this week.

## Technical details
- **Server function** `generateTryOn` (Firebase sign-in required):
  - Accepts the photo as a compressed JPEG of at most 4 MB, resized in the browser to a 1024 px long edge.
  - Checks the daily count stored in `tryon_usage/{uid}_{date}`.
  - Fetches the product's image from the store's own pictures.
  - Calls `POST https://us-central1-aiplatform.googleapis.com/v1/projects/swayamvar-280f8/locations/us-central1/publishers/google/models/virtual-try-on-001:predict` with `personImage` and `productImages`, `sampleCount: 1`, `personGeneration: "allow_adult"` and `safetySetting` at the default.
  - Uses an access token from the existing service account, adding the `cloud-platform` scope in `firestore.server.ts`.
- **Error handling:**
  - 429/5xx: one retry with backoff.
  - 403 or "API disabled": a clear "Try-On isn't switched on yet" message.
  - A safety filter blocking the image, or an empty result: "We couldn't create a picture from that photo, try another."
- **Saving the pictures:** both images go to the private Firebase Storage bucket `swayamvar-280f8.firebasestorage.app` under `tryons/{uid}/{id}/` using the Cloud Storage REST API. The record is stored in `users/{uid}/tryons`, or as a `tryons` collection with a `uid` field. Pictures are served through a sign-in-checked server function that returns base64 or short-lived download URLs, so nobody can see another shopper's photos.
- **Other server functions:** `listMyTryOns` and `deleteTryOn`. Deleting removes both stored pictures and the record.
- **New files:** `src/lib/tryon.functions.ts`, `src/lib/vertex.server.ts`, `src/lib/storage.server.ts`, `src/components/TryOnStudio.tsx`, and an account tab component.
- **Tests:** a small test for the daily-limit rule (the 6th try-on in a day is refused, and the count resets the next day).
- **Checking it works:** a live call is made with a sample photo once you've done the Google Cloud steps. Until then the studio shows the "not switched on yet" message.
