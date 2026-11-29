# Plan: Fair AI Stylist, skin tone choice, couple Try-On for Match the Bride

## 1. Stylist bias toward items you viewed
What the code shows today: the AI Stylist never receives your browsing history. It only sees your answers plus the whole catalogue, always in the same order. So the bias your friend noticed most likely comes from catalogue order (the AI picks the first matching items) and from how few outfits each occasion has, not from your history. This is not yet confirmed.
- First, reproduce it: run the same brief in a new browser and after viewing other outfits, then compare results.
- Fix: shuffle the catalogue before every request, tell the AI to spread its 3 looks across different colours and pieces, and drop repeats from your last suggestions.
- If it turns out history is involved after all, remove that link.

## 2. Skin tone choice and photo-based outfit pick in AI Stylist
- New option: upload your photo, and the AI looks at your skin tone and build, then picks the best-suiting outfits from our catalogue (with a short reason for each). The photo is used only for that request and not stored.
- Add a "Your skin tone" row with 5 swatches (Fair, Wheatish, Medium, Dusky, Deep) plus "Skip".
- The AI uses it to pick flattering colours and explains why in each look ("Deep maroon lifts a wheatish tone…").
- Stored only for that request; not saved to your profile.

## 3. Couple Try-On in Match the Bride
- New optional step after the 3 groom looks: upload a groom photo (the bride outfit photo is already there).
- "See us together": generates the groom wearing the chosen look via the existing Google Try-On, then places the bride photo and the groom result side by side on a royal frame. You can download or share the card.
- Uses one photo try-on from the groom's daily allowance of 10. Signed-in only. Photos stay private like today's Try-On.
- Limitation: Google Try-On dresses one person per photo, so we can't put both people in one AI scene. The side-by-side card avoids changing anyone's body or face.

## Technical details
- `stylist.server.ts`: Fisher–Yates shuffle catalogue lines per request; add `skinTone` to `StylistBrief` and prompt; diversity instruction. Pure post-check in `stylist.ts` rejects looks sharing a main garment (tested).
- `style-me.tsx`: skin tone swatches (design tokens), sent in brief; optional photo upload (client shrink to 1024px) sent to a vision-capable Gateway model that returns skin tone/build hints, then the normal stylist flow picks catalogue IDs.
- `match-the-bride.tsx`: groom upload + reuse `tryon.functions.ts` generation (quota reservation unchanged); client canvas composite for the couple card.
- Tests: skin tone option list, duplicate-look rule.
