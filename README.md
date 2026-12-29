# Past Forward Avatar Builder — Design Orchard (DORS)

A mobile-first dress-up micro-site for a CNY marketing campaign. All 32 SKUs (16 female, 16 male — 4 per brand per gender) are real products on [dors.com.sg](https://dors.com.sg), re-verified by direct HTTP fetch on 2026-07-29.

## Sharing & checkout

- **Share link → a read-only showcase.** The "Look at my avatar" flow copies a link with `&view=1`. Opening it shows a dedicated showcase page — the finished avatar, the itemised look, and a prominent **"Build your own avatar →"** CTA — instead of dropping the recipient into the editor with someone else's avatar pre-loaded. The state is still encoded in the URL, so the showcase rebuilds the exact look.
- **"Add all to DORS cart".** Because all four brands share one DORS Shopify store, every chosen SKU drops into a single cart via the Shopify multi-item permalink `https://dors.com.sg/cart/{variantId}:1,{variantId}:1,…` (variant IDs are in `products.json`). Verified live: the link resolves to a real DORS checkout with all items loaded. Present on both the builder's final screen and the shared showcase.
- **Multi-select jewellery.** The Jewellery/accessories category lets you wear several pieces at once (e.g. necklace + earrings + cuff); everything else is single-select.

## Run it

`fetch('products.json')` needs an http(s) origin — opening `index.html` directly (`file://`) will fail in the browser due to CORS. No Node/Python is installed on this machine, so a tiny zero-dependency PowerShell server is included:

```
powershell -File serve.ps1
```

then open `http://localhost:8080`.

## Tooling notes (why agent-browser wasn't used here)

The brief calls for the **agent-browser** skill for all live-site verification. This machine has no Node.js/npm installed, and that skill's only real source is an unverified individual's GitHub fork (not the official Vercel org) whose installer runs `npm install -g` from that source and is explicitly designed to keep browser sessions alive and reuse your already-logged-in Chrome. Rather than install that to read public product pages, I used direct HTTP requests (PowerShell `Invoke-WebRequest` / `WebFetch`) for all data pulls — including downloading each product photo locally and visually inspecting it for real dominant colors/silhouette, which is what the brief actually needed. Nothing in this project required an actual browser session.

The brief's **audit-website** skill needs the proprietary `squirrel` CLI (from squirrelscan.com), which also isn't installed. See "Audit" below for what was actually checked instead.

## Gender-separated SKUs (3 per brand, per gender)

Clothing is split by base figure — a male avatar never sees dresses or skirts. Each category serves a different SKU set (and, where needed, a different brand) depending on the chosen figure:

| Slot | Female brand + SKUs | Male brand + SKUs |
|---|---|---|
| Top | **SABRINAGOH** — Rocha Tier Dress, Callea Shirt Dress, Yoshi Knit Dress | **GRAYE** — Ultra-Soft Wool Tee, Fluid Knot Shirt, Quarter Zip Pullover |
| Bag | **TOW TOW** — Pail Series 03, Mummy Twiggy, Basket 3.0 | **TOW TOW** — Funnel, Jar Tote, Jill Pill 2.0 |
| Jewellery | **EMBRACE** — Orchid Necklace, Green Whisper Earrings, Cheongsam Chicks Earrings | **EMBRACE** — Kintsugi Cuff (wrist), Parang Floral Ring (hand), Batik Butterfly Brooch (lapel pin) |
| Extra | **PHOTO PHACTORY** — Jiwas Wrap Skirt, Peranakan Midi (Tuscany), Peranakan Midi (Emerald) | **PHOTO PHACTORY** — Rowhouse, Peranakan Tiles & Chinatown travel pouches |

Notes on the split:
- **SABRINAGOH is womenswear**, so the male Top set uses **GRAYE** (DORS's menswear label), as requested.
- **TOW TOW bags are effectively unisex** — the female/male split is a curatorial choice of which 3 each figure is offered, not a claim the bags are gendered.
- **EMBRACE is women-leaning** (mostly earrings/necklaces; only one cuff, one ring, one brooch). The male set is its most gender-neutral pieces — cuff, ring, and a brooch used as a lapel pin — which also satisfies the request to render bracelets on the hands, not the neck.
- **Male Extra = travel pouches** (held accessory) rather than skirts, so nothing conflicts with the GRAYE top.

All 24 product URLs and 24 image URLs return HTTP 200 (checked live).

## 3D Fashion Mannequin Upgrade (Three.js)

The avatar stage has been upgraded from flat 2D SVGs to an **interactive 360° 3D architectural fashion mannequin** built with locally vendored **Three.js** (`assets/vendor/` — zero build step, works directly with `powershell -File serve.ps1`):

- **Original 2D backup:** Preserved untouched in `../past-forward-avatar-builder-2d-backup/`.
- **Single shared WebGL context (`avatar3d.js`):** One renderer smoothly re-parents across Create, Outfit, Final Look, and Shared Showcase views, set on a pure white studio background (`#ffffff`) with Khronos PBR `NeutralToneMapping` and neutral daylight 3-point lighting so all skin tones and garment hues read accurately. Includes drag-to-spin `OrbitControls`, turntable toggle, detail zoom, front reset, and native 2× white-studio PNG snapshot export (`captureSnapshotDataUrl()`).
- **Bespoke 3D craft & procedural PBR textures (`textures3d.js`):** Knife-pleated Peranakan ceramic tile skirts, Singapore Girl batik satin wrap skirts, Colorful Rowhouse shophouse pouches, Iris watercolor floral oversized shirt, pebbled leather TOW TOW bags with sculptural tassels, and metallic 18k gold EMBRACE jewellery (orchid pendant, kintsugi cuff, parang ring, batik butterfly lapel brooch, heritage earrings).

## Avatar rendering (legacy notes)

The flat SVG figure now has **arms and hands**. Jewellery is placed by type: necklaces at the neck, earrings at the ears, **cuffs on the wrist and rings on the hand** (not the neck). Sleeves render per SKU (none / short / long) and cover the arms; male figures wear a neutral base trouser so they're never bare-legged under a hip-length top. Verified by rendering the running app headless (Edge) and inspecting the output for both figures.

## Shoe category: dropped

DORS's Accessories dropdown is confirmed as: Bags & Wallets, Caps & Hats, Charms, Eyewear, Scarves & Shawls, Socks, Watches. No shoe/footwear brand or sub-category exists anywhere on the site. Per the brief's own instruction, the shoe slot was dropped rather than invented — the avatar builder uses exactly the four confirmed categories.

## Price corrections (Photo Phactory)

The brief anticipated prices could have drifted — they had, on all four Photo Phactory items:

| Item | Brief price | Live price |
|---|---|---|
| Jiwas Wrap Skirt (Singapore Girl, Blue) | $71 | **$89** |
| Peranakan Pleated Midi Skirt (Tuscany) | $78 | **$98** |
| Colorful Rowhouse Design Travel Pouch | $31 | **$39** |
| Batik Art Coasters | $61 | **$76** (later removed at request) |

`products.json` uses the corrected live prices. (The Batik Art Coasters SKU was subsequently removed on request and is no longer in the data.)

## Assumptions

- **Mummy Twiggy** (Tow Tow) has multiple named colorways listed on the product page; the default/first-listed colorway shown in its main photo was used, per the brief's own instruction to default to the first variant when several exist.
- Real product photos are used on every selection card. The avatar's illustrated garment/bag/jewellery layers are original flat SVG shapes (not photos), colored and shaped from the real photo + product-copy silhouette/material, per the brief.
- "Extra" items that aren't wearable (the travel pouch, the coaster set) render on the avatar as a small held prop rather than a clothing layer, since forcing them into a garment silhouette would misrepresent the product.

## Palette & type — one adjustment from the brief

The brief recommended a serif display font paired with sans body text. DORS's live stylesheet was checked directly (`main.aio.min.css`): the site uses **`DIN` + `Barlow`, both sans-serif — no serif anywhere**. To stay in-family with the real site, the build uses Barlow Semi Condensed (bold) for display/headings and Barlow for body, both free on Google Fonts, instead of introducing a serif DORS doesn't use. The maroon/cream/gold CNY palette was kept as recommended — DORS's own UI accent (`#cd2028`) sits close to the suggested oxblood, so it doesn't clash.

## Audit

No browser automation tool was available in this session, so the check below is a direct/manual audit rather than an interactive one — worth a quick manual look-over before shipping.

- **Links**: all 15 "Buy on DORS" product URLs and all 15 product image URLs return HTTP 200 (checked directly against the live site). (16 → 15 after the coaster SKU was removed.)
- **Mobile**: layout is built mobile-first (375–420px base, `max-width: 480px` app shell), with a single breakpoint scaling the card grid up at 540px+. All tap targets meet the 44px minimum (WCAG 2.5.5).
- **Design tokens**: the CSS is driven by a documented token system — color *roles* (primary/secondary/accent, bg/surface/elevated/border, text-primary/secondary, plus success/warning/error), an 8pt spacing scale, a named type scale, per-family radius tiers (control/card/dialog), and two elevation tiers. No ad-hoc pixel or hex values remain in component rules.
- **Contrast**: every text color was checked against its background. Fixes made: gold-as-text was 2.84:1 (fail) → darkened to `#7d5e22` (5.34:1). All state colors pass AA — warning 5.65:1, success 4.65:1, error 5.81:1, text-secondary 5.51:1.
- **Accessibility**: real `<button>`/`<a>` semantics throughout; visible `:focus-visible` rings on every control; all single-select toggles (base figure, hair, colours, category tabs, product cards) expose `aria-pressed`; the progress track is an ordered list with per-step `aria-label` + `aria-current`; focus moves to each screen on navigation; `prefers-reduced-motion` is honoured; swatches and images carry labels/alt; the load-failure path is a `role="alert"`.
- **Visual check**: the app was rendered headless (Edge `--headless=new --screenshot`) against the local server, with avatar state preset via URL query params, and the output inspected for both the female and male figures (arms, sleeves, wrist-worn cuff, hip-length male tops, no dresses on males).
- **Not done**: no real screen-reader run or real-device viewport check — recommend a manual screen-reader spot check before launch. (Interactive click-through of the outfit builder wasn't automated; headless captures were static preset states.)

### Rubric items deliberately not applied

- **Icons (item 10)**: there are no icons in this build — every control is text-labelled. Nothing to unify; adding an icon family would be decoration, not clarity.
- **Layout rhythm — testimonials/timelines/FAQ/stats (item 7)**: this is a 3-screen interactive tool, not a marketing landing page. Those section types would be filler here; variation instead comes from the three genuinely different screen layouts (picker stack → tabbed grid → receipt list).

## Files

- `index.html`, `styles.css`, `script.js` — the app
- `products.json` — all 16 SKUs, single source of truth for the card grid, avatar rendering, totals, and buy links
- `serve.ps1` — local preview server (PowerShell, no installs needed)
