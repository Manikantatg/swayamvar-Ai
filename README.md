# 👑 Swayamvar (Fabric Planet) — AI-Native Royal Ethnic Wear & Operating System

> **The Intelligent E-Commerce Flagship for Indian Wedding & Festive Fashion**  
> Powered by TanStack Start v1 (React 19), Google Vertex AI Virtual Try-On, Edge Computing, and an Integrated AI Executive Suite.

---

## 📖 Executive Summary & Core Idea

High-ticket Indian luxury ethnic wear (sherwanis, royal bandhgalas, indowesterns, kurtas, and bridal ensembles ranging from ₹5,000 to ₹1,00,000+) suffers from the highest purchase hesitation and return rates in e-commerce (25%–40%). 

Shoppers struggle with **fit anxiety**, **silhouette apprehension**, and **wedding couple coordination**:
- *Will this heavy embroidered collar or rigid bandhgala look flattering on my actual body build and skin tone?*
- *How will my groom sherwani complement my partner's bridal lehenga or saree under wedding lighting?*

**Swayamvar** reimagines ethnic e-commerce as an **AI-driven luxury digital couture house**. It pairs cinematic royal storefront storytelling with state-of-the-art computer vision and generative AI:
1. **Hyper-Realistic AI Virtual Try-On** with automated body-width measurement and texture preservation.
2. **AI Personal Stylist** that analyzes skin tones and photo uploads to recommend personalized royal ensembles.
3. **"Match the Bride" Couple Try-On Studio** allowing couples to visualize their coordinated wedding looks side-by-side.
4. **Autonomous AI Executive Suite & Co-Founder** embedded into the admin desk to automate inventory replenishment, festive marketing campaigns, and business operations under CEO/CFO approval.

---

## 🌟 Comprehensive Feature Catalog & Real-World Use Cases

### 1. 🪞 AI Virtual Try-On Studio (Shopper Experience)
* **What it does:** Allows shoppers to upload their full-length photograph and see themselves dressed in royal sherwanis, kurtas, or bandhgalas with photographic realism within seconds.
* **Under the Hood:**
  * **Paired Image Pipeline:** Editorial campaign photos are presented to browsing customers for maximum visual attraction, while isolated white-background ghost-mannequin reference assets (`#FFFFFF`) are passed to the diffusion model. This eliminates model posture interference and ensures pure garment transfer.
  * **Build & Body-Fit Preservation (MediaPipe + Horizonal Warping):** Standard try-on models compress plus-size bodies into the slim cut of the garment. Swayamvar runs local MediaPipe pose detection to measure shoulder-to-waist ratios and pre-warps the garment contours horizontally. When rendered via Google Vertex AI (`virtual-try-on-001`), the customer’s true physique and belly width are respected without false slimming.
  * **Controlled Quota System:** Enforces a daily 10-try-on allowance per registered user (configurable by store admins) protected by atomic database preconditions to prevent credit abuse.
  * **Privacy First:** User uploads and generated try-on assets are stored in private cloud storage buckets accessible solely via cryptographically signed user-authenticated URLs.

---

### 2. 📹 Live Mirror & Pose Tracking
* **What it does:** Provides an instant live mirror experience through the customer's device camera.
* **Use Case:** Shoppers standing in front of their laptop or phone can preview live posture alignment with the garment draped in real time before committing to full high-resolution AI diffusion generation.
* **Decart Lucy VTON Integration:** Employs short-lived server-minted tokens to deliver ultra-low-latency real-time video virtual fitting without exposing API secrets to the client.

---

### 3. 🎨 AI Royal Stylist ("Style Me")
* **What it does:** An intelligent digital concierge that curates a 3-look royal wardrobe (e.g., Sangeet, Wedding Ceremony, Reception).
* **Key Innovations:**
  * **Skin Tone Harmonization:** Offers 5 curated complexion palettes (*Fair, Wheatish, Medium, Dusky, Deep*) or an optional photo upload. The AI vision engine analyzes undertones and pairs them with complementary royal shades (e.g., emerald silks for warm wheatish tones, deep maroon velvets for dusky complexions).
  * **Shuffle & Anti-Repetition Engine:** Implements a Fisher-Yates catalogue shuffle and negative history tracking (`avoidIds`). Every styling session produces fresh, diverse pairings across fabrics, colours, and cuts rather than regurgitating the top catalogue entries.
  * **Authoritative Server Pricing:** The AI suggests product IDs and personalized editorial descriptions only; totals, discounts, and currency calculations are strictly governed by immutable backend financial rules.

---

### 4. 💍 "Match the Bride" — Couple Visualizer
* **What it does:** Solves the #1 dilemma of Indian wedding shopping: ensuring the groom’s sherwani perfectly complements the bride’s lehenga or saree.
* **Use Case:**
  1. The groom or bride uploads a photo or swatch of the bridal outfit.
  2. The AI Stylist analyzes the color harmonies, embroidery work, and silhouette of the bridal attire.
  3. The groom selects his preferred matching sherwani and generates his AI Try-On.
  4. The client-side compositing canvas automatically merges both into an elegant, framed **"Together, by Swayamvar"** royal keepsake ready for family sharing on WhatsApp and Instagram.

---

### 5. 💬 WhatsApp Concierge & Abandoned Cart Recovery
* **What it does:** Bridges luxury e-commerce with high-touch personal sales.
* **Features:**
  * **"Chat with Stylist" on WhatsApp:** Instant pre-configured WhatsApp direct message linking the exact product, SKU, and size the shopper is browsing.
  * **Cart Abandonment Tracking:** Syncs active shopper carts to the database in real-time. Shoppers who abandon high-ticket wedding outfits receive automated concierge follow-ups with instant size guidance or private fitting appointments.

---

### 6. 💼 Enterprise Admin & ERP Suite
Built for store managers, warehouse coordinators, and finance leaders:
* **Catalog & Variant Stock Control:** Live inventory tracking per size (36 to 48) with atomic Firestore `updateTime` concurrency guards, preventing duplicate sales during wedding peak rushes.
* **Purchasing & Supplier POs:** Purchase order creation, batch receiving, supplier payment ledgers, and automated stock movement journals.
* **Returns & Alteration Management:** Structured workflows for processing ethnic alterations and restocking reverse-logistics items.
* **Financial Intelligence:** Automatic GST splits (CGST/SGST/IGST), gross margin calculation, profit & loss statements, and high-value customer segmentation.
* **Role-Based Access Control (RBAC):** Strict permission layers enforcing separate boundaries for Super Admin, Store Managers, Warehouse Logistics, and Customer Support.

---

### 7. 🤖 AI Executive Suite & Co-Founder Desk
An autonomous executive boardroom operating inside the admin dashboard:
* **The AI Co-Founder:** Acts as the strategic advisor analyzing overall margins, customer acquisition cost, and revenue trajectory.
* **Operations Manager:** Monitored against stock levels, pending dispatches, supplier delivery times, and low-inventory alerts.
* **Marketing Manager:** Tracks Indian wedding *muhurats* (auspicious dates) and festive seasons (Diwali, Navratri, Eid, Wedding Season), automatically generating promotional banners, discount coupons, and Instagram GTM campaigns.
* **CEO/CFO Approval Desk:** The AI cannot change prices or spend capital unilaterally. Every recommended action produces an interactive **CEO Sign-Off Card** requiring single-click human authorization.
* **Dual Voice & Chat Interface:** Fully hands-free voice conversations for the store owner on the move or detailed analytical chat for desk operations.

---

## 🏛️ System Architecture

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        CLIENT / STOREFRONT                             │
│   • TanStack Start v1 (React 19)   • Tailwind CSS v4                   │
│   • Client-side MediaPipe Pose     • Client-side Canvas Compositor     │
│   • Firebase Web Auth (ID Tokens)  • Client Cart & Persistent Storage  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ HTTPS / RPC (createServerFn)
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     EDGE / SERVER FUNCTIONS RUNTIME                    │
│   • TanStack createServerFn (Server-Authoritative Boundaries)          │
│   • Jose JWT Verification & RBAC Access Assertion                      │
│   • Server-Side Pricing, GST & Discount Computation                    │
│   • Image Resolution Router (Editorial vs. Ghost-Mannequin)            │
└──────────────┬────────────────────┬────────────────────┬───────────────┘
               │                    │                    │
               ▼                    ▼                    ▼
┌──────────────────────┐ ┌──────────────────────┐ ┌──────────────────────┐
│   DATABASE & CLOUD   │ │      AI ENGINES      │ │   COMMUNICATIONS     │
│ • Firestore via REST │ │ • Google Vertex AI   │ │ • Meta Cloud /       │
│   (Zero Edge latency)│ │   (virtual-try-on)   │ │   WhatsApp Business  │
│ • Firebase Private   │ │ • Decart Lucy VTON   │ │ • Voice Web Speech & │
│   Storage Buckets    │ │ • AI Stylist Gateway │ │   Audio Playback     │
└──────────────────────┘ └──────────────────────┘ └──────────────────────┘
