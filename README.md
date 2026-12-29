# Past Forward 3D Avatar Builder — Design Orchard (DORS)

An interactive **360° 3D fashion lookbook and avatar builder** created for a Lunar New Year marketing campaign featuring **real Singaporean designer SKUs** from [Design Orchard (DORS)](https://dors.com.sg) — **SABRINAGOH, GRAYE, TOW TOW, EMBRACE JEWELLERY, and PHOTO PHACTORY**.

**Live Demo:** https://past-forward-avatar-builder.vercel.app

## Problem → System → Outcome

- **Problem:** Seasonal retail campaigns often struggle to help shoppers visualize mixing heritage-inspired pieces across multiple independent local brands.
- **System:** A mobile-first, zero-build Three.js web app powered by **custom SDF-sculpted watertight `.glb` mannequins**, procedural PBR garment textures, URL-encoded shareable showcases, and one-click multi-item Shopify cart checkout.
- **Outcome:** Turned a final-year marketing campaign concept into a deployed, shareable 3D shopping experience wired directly to live DORS product SKUs and variant IDs.

## Key Engineering Highlights

- **Custom 3D Mannequin Generator (`scripts/generate_mannequins.mjs`):** Builds anatomically continuous standing & walking female/male mannequins from scratch using polynomial smooth-minimum **Signed Distance Fields (SDFs)**, **Surface Nets** meshing, shrink-free **Taubin smoothing**, and binary **glTF 2.0 (`.glb`)** export—aligned precisely to garment anchor coordinates in `avatar3d.js`.
- **Single Shared WebGL Context (`avatar3d.js`):** Re-parents one Three.js renderer smoothly across Create, Outfit, Final Look, and Shared Showcase screens with Khronos PBR `NeutralToneMapping`, 3-point daylight studio lighting, `OrbitControls`, turntable toggle, and native 2× PNG snapshot export.
- **Procedural PBR Textures (`textures3d.js`):** Synthesizes knife-pleated Peranakan tile skirts, batik satin wrap skirts, shophouse travel pouches, floral prints, pebbled leather bags, and metallic 18k gold jewellery.
- **Live Shopify Multi-Item Cart Integration:** Combines selected SKUs across brands into a single DORS cart permalink (`https://dors.com.sg/cart/{variantId}:1,...`) using verified live variant IDs in `products.json`.
- **Read-Only Shareable Showcase (`&view=1`):** Encodes avatar state in URL query parameters so shared links open a clean showcase view with an itemized look and a **"Build your own avatar →"** CTA.

## Tech Stack

- **3D & Rendering:** Locally vendored Three.js (`assets/vendor/`), `OrbitControls`, `RoomEnvironment`, custom glTF/GLB loader
- **Mesh Generation:** Node.js SDF → Surface Nets → Taubin smoothing script (`scripts/generate_mannequins.mjs`)
- **Frontend:** Vanilla HTML/CSS/JS with design-token CSS, zero build step required
- **Data:** `products.json` (single source of truth for SKUs, pricing, image URLs, and Shopify variant IDs; re-verified against `dors.com.sg` on 2026-07-29)

## Key Files

- `index.html`, `styles.css`, `script.js` — 3-screen builder UI, state management, URL sharing, Shopify cart link builder
- `avatar3d.js`, `textures3d.js` — Three.js scene, lighting, garment geometry, procedural PBR textures
- `scripts/generate_mannequins.mjs` — SDF mannequin `.glb` generator
- `assets/models/*.glb` — Generated standing & walking female/male mannequins
- `products.json` — Verified DORS product catalog & variant IDs
- `serve.ps1` — Zero-dependency local HTTP server for Windows PowerShell

## Run Locally

Because the app fetches `products.json`, serve it over HTTP rather than opening `index.html` via `file://`:

```powershell
powershell -File serve.ps1
```

Then open `http://localhost:8080`.

To regenerate the `.glb` mannequins (optional, requires Node.js):

```bash
node scripts/generate_mannequins.mjs
```

> **Note:** Concept campaign prototype built for educational/portfolio purposes; prices and stock on `dors.com.sg` may change over time.
