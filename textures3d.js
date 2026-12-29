/**
 * Procedural PBR Textures & Architectural Surface Generators
 * for Design Orchard (DORS) — Past Forward Editorial Lookbook.
 *
 * Includes:
 * - Atelier Mannequin Finishes: Raw Ecru Linen, Chalk Plaster, Brushed Travertine, Smoked Walnut
 * - Architectural Gallery Surfaces: Honed Travertine Floor, Fluted Concrete Wall
 * - High-Contrast Fabric Bump & Roughness Maps: Silk/Satin, Merino Knit, Pebbled Leather, Hammered 18k Gold
 * - Heritage Prints: Photo Phactory Patchwork Batik, Peranakan Porcelain Tiles, Rowhouse Shophouses, Sabrina Goh Iris Floral
 */

import * as THREE from "./assets/vendor/three.module.min.js";

const textureCache = new Map();

function makeCanvas(w = 512, h = 512) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function cached(key, factory) {
  if (!textureCache.has(key)) {
    textureCache.set(key, factory());
  }
  return textureCache.get(key);
}

function makeRng(seedInit) {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/* ---------- High-Contrast Fabric Bump & Roughness Maps ---------- */

export function getFabricBumpTexture(kind = "cotton", repeatX = 6, repeatY = 6) {
  return cached(`bump_${kind}_${repeatX}_${repeatY}`, () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);

    if (kind === "knit" || kind === "rib") {
      // Clean uniform vertical merino knit ribs + crisp V-stitch courses (zero blotches)
      const c256 = makeCanvas(256, 256);
      const kctx = c256.getContext("2d");
      kctx.fillStyle = "#808080";
      kctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        const g = kctx.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0, "#383838");
        g.addColorStop(0.24, "#bdbdbd");
        g.addColorStop(0.5, "#ececec");
        g.addColorStop(0.76, "#bdbdbd");
        g.addColorStop(1, "#383838");
        kctx.fillStyle = g;
        kctx.fillRect(x, 0, 16, 256);
      }
      // Crisp regular knit V-loop stitches
      kctx.strokeStyle = "rgba(42,42,42,0.34)";
      kctx.lineWidth = 1.6;
      for (let y = 0; y < 256; y += 12) {
        for (let x = 0; x < 256; x += 16) {
          kctx.beginPath();
          kctx.moveTo(x + 2, y);
          kctx.lineTo(x + 8, y + 6);
          kctx.lineTo(x + 14, y);
          kctx.stroke();
        }
      }
      return finalizeTexture(c256, { repeatX, repeatY, srgb: false });
    } else if (kind === "pebbled") {
      // Pronounced TOW TOW pebbled leather grain
      const rand = makeRng(42);
      for (let i = 0; i < 1600; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        const r = 2.2 + rand() * 3.4;
        const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 0.2, x, y, r);
        g.addColorStop(0, "#e2e2e2");
        g.addColorStop(0.65, "#8c8c8c");
        g.addColorStop(1, "#383838");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === "hammered") {
      // EMBRACE Kintsugi hammered 18k gold facets
      const rand = makeRng(1337);
      for (let i = 0; i < 160; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        const r = 10 + rand() * 20;
        const g = ctx.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, "#383838");
        g.addColorStop(0.65, "#9c9c9c");
        g.addColorStop(1, "rgba(128,128,128,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "#181818";
      ctx.lineWidth = 2.6;
      for (let k = 0; k < 5; k++) {
        ctx.beginPath();
        let x = 20 + k * 48;
        ctx.moveTo(x, 0);
        for (let y = 0; y <= 256; y += 32) {
          x += (rand() - 0.5) * 26;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (kind === "pleated") {
      // Crisp knife-pleat specular ridge contrast
      for (let x = 0; x < 256; x += 16) {
        const g = ctx.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0, "#242424");
        g.addColorStop(0.32, "#f0f0f0");
        g.addColorStop(1, "#323232");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 16, 256);
      }
    } else if (kind === "linen") {
      // Clean, spotless interlaced woven cross-hatch bump map (authentic over/under warp & weft threads)
      const c256 = makeCanvas(256, 256);
      const lctx = c256.getContext("2d");
      lctx.fillStyle = "#525252";
      lctx.fillRect(0, 0, 256, 256);

      const cell = 16;
      const cells = 256 / cell;
      for (let row = 0; row < cells; row++) {
        for (let col = 0; col < cells; col++) {
          const x = col * cell;
          const y = row * cell;
          const horizOver = (row + col) % 2 === 0;
          if (horizOver) {
            // Horizontal weft thread arching cleanly over vertical warp
            const g = lctx.createLinearGradient(x, y, x, y + cell);
            g.addColorStop(0.0, "#3a3a3a");
            g.addColorStop(0.18, "#b8b8b8");
            g.addColorStop(0.5, "#efefef");
            g.addColorStop(0.82, "#b8b8b8");
            g.addColorStop(1.0, "#3a3a3a");
            lctx.fillStyle = g;
            lctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            // Subtle shadow where thread dips under neighbors on left & right
            const dip = lctx.createLinearGradient(x, y, x + cell, y);
            dip.addColorStop(0.0, "rgba(20,20,20,0.42)");
            dip.addColorStop(0.22, "rgba(20,20,20,0)");
            dip.addColorStop(0.78, "rgba(20,20,20,0)");
            dip.addColorStop(1.0, "rgba(20,20,20,0.42)");
            lctx.fillStyle = dip;
            lctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          } else {
            // Vertical warp thread arching cleanly over horizontal weft
            const g = lctx.createLinearGradient(x, y, x + cell, y);
            g.addColorStop(0.0, "#3a3a3a");
            g.addColorStop(0.18, "#b8b8b8");
            g.addColorStop(0.5, "#efefef");
            g.addColorStop(0.82, "#b8b8b8");
            g.addColorStop(1.0, "#3a3a3a");
            lctx.fillStyle = g;
            lctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            // Subtle shadow where thread dips under neighbors on top & bottom
            const dip = lctx.createLinearGradient(x, y, x, y + cell);
            dip.addColorStop(0.0, "rgba(20,20,20,0.42)");
            dip.addColorStop(0.22, "rgba(20,20,20,0)");
            dip.addColorStop(0.78, "rgba(20,20,20,0)");
            dip.addColorStop(1.0, "rgba(20,20,20,0.42)");
            lctx.fillStyle = dip;
            lctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          }
        }
      }
      return finalizeTexture(c256, { repeatX, repeatY, srgb: false });
    } else if (kind === "satin") {
      // Crisp uniform diagonal silk-satin twill weave (zero blotches)
      const c256 = makeCanvas(256, 256);
      const sctx = c256.getContext("2d");
      sctx.fillStyle = "#6e6e6e";
      sctx.fillRect(0, 0, 256, 256);
      sctx.strokeStyle = "#dadada";
      sctx.lineWidth = 3.2;
      for (let i = -256; i < 512; i += 8) {
        sctx.beginPath();
        sctx.moveTo(i, 0);
        sctx.lineTo(i + 256, 256);
        sctx.stroke();
      }
      sctx.strokeStyle = "rgba(40,40,40,0.28)";
      sctx.lineWidth = 1.4;
      for (let i = -256; i < 512; i += 16) {
        sctx.beginPath();
        sctx.moveTo(i + 256, 0);
        sctx.lineTo(i, 256);
        sctx.stroke();
      }
      return finalizeTexture(c256, { repeatX, repeatY, srgb: false });
    } else {
      // Fine organic cotton / wool weave
      for (let y = 0; y < 256; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.10)";
        ctx.fillRect(0, y, 256, 1.2);
      }
      for (let x = 0; x < 256; x += 4) {
        ctx.fillStyle = x % 8 === 0 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.09)";
        ctx.fillRect(x, 0, 1.2, 256);
      }
    }
    return finalizeTexture(c, { repeatX, repeatY, srgb: false });
  });
}

export function getMaterialRoughnessTexture(kind = "satin", repeatX = 4, repeatY = 4) {
  return cached(`rough_${kind}_${repeatX}_${repeatY}`, () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    const rand = makeRng(kind.length * 919);

    if (kind === "satin") {
      // Silky directional sheen variation (darker = glossier highlight, lighter = matte fold)
      ctx.fillStyle = "#5c5c5c";
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 8) {
        const g = ctx.createLinearGradient(x, 0, x + 8, 0);
        g.addColorStop(0, "#404040");
        g.addColorStop(0.5, "#787878");
        g.addColorStop(1, "#444444");
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 8, 256);
      }
    } else if (kind === "pebbled") {
      // Shiny pebble crests + matte valleys
      ctx.fillStyle = "#a8a8a8";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1200; i++) {
        const x = rand() * 256;
        const y = rand() * 256;
        const r = 2 + rand() * 3;
        ctx.fillStyle = "#525252";
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === "linen" || kind === "knit") {
      // Clean uniform textile roughness aligned with woven cross-hatch or knit ribs (zero spots)
      ctx.fillStyle = "#d2d2d2";
      ctx.fillRect(0, 0, 256, 256);
      if (kind === "knit") {
        for (let x = 0; x < 256; x += 16) {
          const g = ctx.createLinearGradient(x, 0, x + 16, 0);
          g.addColorStop(0, "#e4e4e4");
          g.addColorStop(0.5, "#8a8a8a");
          g.addColorStop(1, "#e4e4e4");
          ctx.fillStyle = g;
          ctx.fillRect(x, 0, 16, 256);
        }
      } else {
        // Interlaced cross-hatch roughness: smoother thread crests, matte weave crevices
        const cell = 16;
        const cells = 256 / cell;
        for (let row = 0; row < cells; row++) {
          for (let col = 0; col < cells; col++) {
            const x = col * cell;
            const y = row * cell;
            const horizOver = (row + col) % 2 === 0;
            const g = horizOver
              ? ctx.createLinearGradient(x, y, x, y + cell)
              : ctx.createLinearGradient(x, y, x + cell, y);
            g.addColorStop(0.0, "#dfdfdf");
            g.addColorStop(0.5, "#929292");
            g.addColorStop(1.0, "#dfdfdf");
            ctx.fillStyle = g;
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          }
        }
      }
    } else {
      // Organic matte textile / stone mineral roughness micro-variation
      ctx.fillStyle = "#b8b8b8";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        const v = 148 + Math.floor(rand() * 75);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 8, 2 + rand() * 6);
      }
    }
    return finalizeTexture(c, { repeatX, repeatY, srgb: false });
  });
}

/**
 * Clean, spotless multiply-safe woven fabric cross-hatch albedo texture (zero blotches/spots).
 * Renders crisp interlaced over/under warp & weft threads (linen/cotton), clean vertical knit ribs,
 * or fine diagonal silk-twill, scaled by garment lightness so pale tops keep crisp textile structure.
 */
export function getFabricWeaveAlbedoTexture(
  kind = "linen",
  strength = "light",
  repeatX = 10,
  repeatY = 8
) {
  return cached(`weave_albedo_v2_${kind}_${strength}_${repeatX}_${repeatY}`, () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");

    const kMap = {
      subtle: 0.38,
      medium: 0.64,
      light: 0.90,
      pale: 1.12,
    };
    const k = kMap[strength] ?? 0.85;

    // Pure spotless white multiply base — preserves exact garment color evenly everywhere
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 256, 256);

    if (kind === "knit" || kind === "rib") {
      // Clean uniform vertical knit rib channels + crisp V-stitch chevrons (zero random spots)
      const vGroove = Math.round(255 - 42 * k);
      const vSide = Math.round(255 - 14 * k);
      for (let x = 0; x < 256; x += 16) {
        const g = ctx.createLinearGradient(x, 0, x + 16, 0);
        g.addColorStop(0.0, `rgb(${vGroove},${vGroove},${vGroove})`);
        g.addColorStop(0.24, `rgb(${vSide},${vSide},${vSide})`);
        g.addColorStop(0.5, "#ffffff");
        g.addColorStop(0.76, `rgb(${vSide},${vSide},${vSide})`);
        g.addColorStop(1.0, `rgb(${vGroove},${vGroove},${vGroove})`);
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 16, 256);
      }
      ctx.strokeStyle = `rgba(92, 92, 92, ${(0.18 * k).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      for (let y = 0; y < 256; y += 12) {
        for (let x = 0; x < 256; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x + 2, y);
          ctx.lineTo(x + 8, y + 6);
          ctx.lineTo(x + 14, y);
          ctx.stroke();
        }
      }
    } else if (kind === "satin") {
      // Clean fine diagonal silk-twill cross-weave
      ctx.strokeStyle = `rgba(115, 120, 130, ${(0.16 * k).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      for (let i = -256; i < 512; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 256, 256);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(120, 125, 135, ${(0.08 * k).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      for (let i = -256; i < 512; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i + 256, 0);
        ctx.lineTo(i, 256);
        ctx.stroke();
      }
    } else {
      // Crisp, uniform interlaced woven fabric cross-hatching (plain-weave warp & weft)
      const cell = 16;
      const cells = 256 / cell;
      const edgeA = Math.min(0.24, 0.165 * k);
      const dipA = Math.min(0.18, 0.115 * k);
      const gapV = Math.round(255 - 38 * k);

      // Subtle thread-gap base
      ctx.fillStyle = `rgb(${gapV},${gapV},${gapV})`;
      ctx.fillRect(0, 0, 256, 256);

      for (let row = 0; row < cells; row++) {
        for (let col = 0; col < cells; col++) {
          const x = col * cell;
          const y = row * cell;
          const horizOver = (row + col) % 2 === 0;
          if (horizOver) {
            // Horizontal weft thread crossing OVER
            const g = ctx.createLinearGradient(x, y, x, y + cell);
            g.addColorStop(0.0, `rgba(255,255,255,${(1 - edgeA).toFixed(3)})`);
            g.addColorStop(0.24, "#ffffff");
            g.addColorStop(0.76, "#ffffff");
            g.addColorStop(1.0, `rgba(255,255,255,${(1 - edgeA).toFixed(3)})`);
            ctx.fillStyle = g;
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);

            // Clean cross-under shadow at left & right thread edges
            const dip = ctx.createLinearGradient(x, y, x + cell, y);
            dip.addColorStop(0.0, `rgba(80,80,80,${dipA.toFixed(3)})`);
            dip.addColorStop(0.22, "rgba(80,80,80,0)");
            dip.addColorStop(0.78, "rgba(80,80,80,0)");
            dip.addColorStop(1.0, `rgba(80,80,80,${dipA.toFixed(3)})`);
            ctx.fillStyle = dip;
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          } else {
            // Vertical warp thread crossing OVER
            const g = ctx.createLinearGradient(x, y, x + cell, y);
            g.addColorStop(0.0, `rgba(255,255,255,${(1 - edgeA).toFixed(3)})`);
            g.addColorStop(0.24, "#ffffff");
            g.addColorStop(0.76, "#ffffff");
            g.addColorStop(1.0, `rgba(255,255,255,${(1 - edgeA).toFixed(3)})`);
            ctx.fillStyle = g;
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);

            // Clean cross-under shadow at top & bottom thread edges
            const dip = ctx.createLinearGradient(x, y, x, y + cell);
            dip.addColorStop(0.0, `rgba(80,80,80,${dipA.toFixed(3)})`);
            dip.addColorStop(0.22, "rgba(80,80,80,0)");
            dip.addColorStop(0.78, "rgba(80,80,80,0)");
            dip.addColorStop(1.0, `rgba(80,80,80,${dipA.toFixed(3)})`);
            ctx.fillStyle = dip;
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          }
        }
      }
    }

    return finalizeTexture(c, { repeatX, repeatY, srgb: true });
  });
}

/* ---------- Curated Atelier Mannequin Form Finishes ---------- */

export function getAtelierFormTextures(finish = "linen") {
  return cached(`atelier_form_${finish}`, () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const rand = makeRng(finish === "walnut" ? 303 : finish === "travertine" ? 505 : 202);

    if (finish === "plaster") {
      // Sculpted Matte Chalk Gesso Plaster (Jacquemus / gallery white mineral finish)
      ctx.fillStyle = "#efece6";
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 2400; i++) {
        const x = rand() * 512;
        const y = rand() * 512;
        const v = 228 + Math.floor(rand() * 22);
        ctx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.35)`;
        ctx.fillRect(x, y, 2 + rand() * 6, 2 + rand() * 6);
      }
      return {
        map: finalizeTexture(c, { repeatX: 2, repeatY: 2, srgb: true }),
        bumpMap: getFabricBumpTexture("cotton", 4, 4),
        roughnessMap: getMaterialRoughnessTexture("stone", 3, 3),
      };
    }

    if (finish === "travertine") {
      // Honed Architectural Travertine Limestone (layered horizontal sedimentary veining)
      ctx.fillStyle = "#d9d1c5";
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 6) {
        const shade = 202 + Math.floor(Math.sin(y * 0.045) * 10 + rand() * 14);
        ctx.fillStyle = `rgba(${shade},${shade - 7},${shade - 16},0.48)`;
        ctx.fillRect(0, y, 512, 4 + rand() * 5);
      }
      // Natural porous travertine mineral fissures
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = "rgba(148, 136, 120, 0.24)";
        ctx.fillRect(rand() * 512, rand() * 512, 10 + rand() * 34, 1.5 + rand() * 2);
      }
      return {
        map: finalizeTexture(c, { repeatX: 2, repeatY: 2, srgb: true }),
        bumpMap: getFabricBumpTexture("linen", 4, 4),
        roughnessMap: getMaterialRoughnessTexture("stone", 3, 3),
      };
    }

    if (finish === "walnut") {
      // Satin-Oiled Smoked Walnut Timber (Loewe / Maison Margiela sculptural wood form)
      ctx.fillStyle = "#5a4032";
      ctx.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 3) {
        const wave = Math.sin(x * 0.05) * 14 + (rand() - 0.5) * 12;
        const r = Math.max(48, Math.min(120, Math.round(86 + wave)));
        const g = Math.max(32, Math.min(92, Math.round(61 + wave * 0.72)));
        const b = Math.max(24, Math.min(72, Math.round(47 + wave * 0.58)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x, 0, 3, 512);
      }
      // Fine cathedral wood grain pores
      ctx.strokeStyle = "rgba(32, 18, 12, 0.28)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 60; i++) {
        const bx = rand() * 512;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.bezierCurveTo(bx + (rand() - 0.5) * 32, 170, bx + (rand() - 0.5) * 32, 340, bx, 512);
        ctx.stroke();
      }
      return {
        map: finalizeTexture(c, { repeatX: 2, repeatY: 1.5, srgb: true }),
        bumpMap: getFabricBumpTexture("cotton", 3, 8),
        roughnessMap: getMaterialRoughnessTexture("satin", 2, 4),
      };
    }

    // Default: Raw Ecru Atelier Linen (classic couture dressmaker canvas with organic fleck & weave)
    ctx.fillStyle = "#e7dfd1";
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? "rgba(255,252,245,0.34)" : "rgba(155,140,118,0.16)";
      ctx.fillRect(0, y, 512, 1.5);
    }
    for (let x = 0; x < 512; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? "rgba(255,252,245,0.30)" : "rgba(150,135,114,0.15)";
      ctx.fillRect(x, 0, 1.5, 512);
    }
    // Natural raw-flax flecks
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = "rgba(128, 110, 88, 0.22)";
      ctx.fillRect(rand() * 512, rand() * 512, 2 + rand() * 8, 1.5);
    }
    return {
      map: finalizeTexture(c, { repeatX: 4, repeatY: 4, srgb: true }),
      bumpMap: getFabricBumpTexture("linen", 6, 6),
      roughnessMap: getMaterialRoughnessTexture("stone", 4, 4),
    };
  });
}

/* ---------- Architectural Gallery Surfaces (Design Orchard Concrete & Travertine) ---------- */

export function getGalleryLimestoneTexture() {
  return cached("gallery_limestone_floor", () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const rand = makeRng(808);

    ctx.fillStyle = "#eae5dc";
    ctx.fillRect(0, 0, 512, 512);

    // Subtle honed architectural travertine/concrete floor slabs
    const slab = 256;
    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const x = gx * slab;
        const y = gy * slab;
        ctx.fillStyle = (gx + gy) % 2 === 0 ? "#ede9e1" : "#e7e2d9";
        ctx.fillRect(x + 1, y + 1, slab - 2, slab - 2);
        ctx.strokeStyle = "rgba(145, 136, 124, 0.22)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, slab - 2, slab - 2);
      }
    }

    // Subtle limestone mineral speckles & horizontal travertine striations
    for (let i = 0; i < 900; i++) {
      const v = 212 + Math.floor(rand() * 26);
      ctx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.28)`;
      ctx.fillRect(rand() * 512, rand() * 512, 4 + rand() * 18, 1.5 + rand() * 2);
    }

    return finalizeTexture(c, { repeatX: 4.0, repeatY: 4.0, srgb: true });
  });
}

export function getArchitecturalConcreteTexture() {
  return cached("arch_concrete_wall", () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const rand = makeRng(909);

    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#f2eee7");
    g.addColorStop(0.55, "#ece7df");
    g.addColorStop(1, "#e4ded4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle Design Orchard board-formed travertine/concrete architectural seams
    ctx.strokeStyle = "rgba(130, 122, 110, 0.14)";
    ctx.lineWidth = 1.5;
    for (let y = 128; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    for (let i = 0; i < 1600; i++) {
      const v = 205 + Math.floor(rand() * 34);
      ctx.fillStyle = `rgba(${v},${v - 3},${v - 8},0.22)`;
      ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 14, 2 + rand() * 4);
    }

    return finalizeTexture(c, { repeatX: 2.5, repeatY: 1.5, srgb: true });
  });
}

/* ---------- Design Orchard Flagship Boutique Terrazzo Floor ---------- */

export function getBoutiqueTerrazzoTexture() {
  return cached("dors_boutique_terrazzo", () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const rand = makeRng(2508);

    // Crisp bright architectural white-stone terrazzo base (never beige!)
    ctx.fillStyle = "#f4f5f6";
    ctx.fillRect(0, 0, 512, 512);

    // Subtle matte tile grid lines
    ctx.strokeStyle = "rgba(35, 31, 32, 0.055)";
    ctx.lineWidth = 1.5;
    for (let p = 0; p <= 512; p += 256) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }

    // Modern Singapore retail terrazzo speckles: neutral stone + subtle DORS Jade, CNY Red & warm gold flecks
    const chips = [
      { color: "rgba(182, 188, 194, 0.42)", count: 240, maxR: 7 },
      { color: "rgba(218, 212, 202, 0.45)", count: 220, maxR: 8 },
      { color: "rgba(0, 169, 143, 0.34)", count: 55, maxR: 6.5 },
      { color: "rgba(205, 32, 40, 0.28)", count: 42, maxR: 5.5 },
      { color: "rgba(216, 168, 72, 0.36)", count: 48, maxR: 5.5 },
      { color: "rgba(50, 52, 56, 0.22)", count: 70, maxR: 4.5 },
    ];
    chips.forEach(({ color, count, maxR }) => {
      ctx.fillStyle = color;
      for (let i = 0; i < count; i++) {
        const cx = rand() * 512;
        const cy = rand() * 512;
        const r = 1.8 + rand() * maxR;
        ctx.beginPath();
        const sides = 4 + Math.floor(rand() * 3);
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * Math.PI * 2 + rand() * 0.5;
          const rad = r * (0.65 + rand() * 0.45);
          const x = cx + Math.cos(ang) * rad;
          const y = cy + Math.sin(ang) * rad;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      }
    });

    return finalizeTexture(c, { repeatX: 5, repeatY: 5, srgb: true });
  });
}

/* ---------- Soft Hair Strand Bump Map ---------- */

export function getHairStrandBumpTexture() {
  return cached("hair_strand_bump", () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    const rand = makeRng(4412);
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 2) {
      const v = 96 + Math.floor(rand() * 68);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, 0, 1.5, 256);
    }
    return finalizeTexture(c, { repeatX: 4, repeatY: 2, srgb: false });
  });
}

/* ---------- Option B: Muted Singapore Shophouse Limewash Wall & Warm Oak Floor ---------- */

export function getShophouseWallTexture() {
  return cached("shophouse_blush_limewash", () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const rand = makeRng(6180);

    // Soft, muted dusty blush-rose plaster (warm, calm, flattering on every skin tone!)
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#efe3e6");
    g.addColorStop(0.6, "#e9d9dd");
    g.addColorStop(1, "#e0cfd4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Gentle organic limewash trowel texture
    for (let i = 0; i < 900; i++) {
      const a = 0.018 + rand() * 0.025;
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,250,251,${a})` : `rgba(182,154,162,${a})`;
      ctx.beginPath();
      ctx.ellipse(rand() * 512, rand() * 512, 16 + rand() * 44, 8 + rand() * 24, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    return finalizeTexture(c, { repeatX: 2.2, repeatY: 1.4, srgb: true });
  });
}

export function getWarmOakFloorTexture() {
  return cached("shophouse_warm_oak_floor", () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");
    const rand = makeRng(7210);

    ctx.fillStyle = "#dfd2c2";
    ctx.fillRect(0, 0, 512, 512);

    const plankH = 64;
    for (let row = 0; row < 8; row++) {
      const y = row * plankH;
      const shade = (rand() - 0.5) * 14;
      const r = Math.round(220 + shade);
      const g = Math.round(205 + shade * 0.9);
      const b = Math.round(188 + shade * 0.85);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, 512, plankH - 1.5);

      // Soft wood grain lines
      ctx.strokeStyle = "rgba(150, 128, 106, 0.14)";
      ctx.lineWidth = 1;
      for (let l = 0; l < 10; l++) {
        const ly = y + 4 + rand() * (plankH - 8);
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.bezierCurveTo(170, ly + (rand() - 0.5) * 5, 340, ly + (rand() - 0.5) * 5, 512, ly);
        ctx.stroke();
      }

      // Subtle plank seam
      ctx.fillStyle = "rgba(130, 112, 96, 0.24)";
      ctx.fillRect(0, y + plankH - 1.5, 512, 1.5);
      const jointX = ((row * 190 + 80) % 440) + 32;
      ctx.fillRect(jointX, y, 1.5, plankH);
    }

    return finalizeTexture(c, { repeatX: 4, repeatY: 4, srgb: true });
  });
}

export function getShophouseCalligraphyTexture() {
  return cached("shophouse_calligraphy_art", () => {
    const c = makeCanvas(384, 480);
    const ctx = c.getContext("2d");

    // Warm archival cotton rag paper
    ctx.fillStyle = "#f7f2ea";
    ctx.fillRect(0, 0, 384, 480);

    // Subtle inner hairline border
    ctx.strokeStyle = "rgba(140, 112, 92, 0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, 332, 428);

    // Muted terracotta-crimson brushed circle (ensō-inspired modern CNY artwork)
    ctx.strokeStyle = "rgba(176, 62, 64, 0.22)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(192, 224, 102, 0.2, Math.PI * 1.92);
    ctx.stroke();

    // Tasteful brush-style "春" character in muted warm ink-crimson
    ctx.fillStyle = "#9e3336";
    ctx.font = "600 132px 'KaiTi', 'STKaiti', 'Songti SC', Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("春", 192, 232);

    // Tiny understated red artist chop seal in lower right
    ctx.fillStyle = "#b03d40";
    ctx.fillRect(272, 356, 26, 26);
    ctx.fillStyle = "#f7f2ea";
    ctx.font = "700 13px sans-serif";
    ctx.fillText("福", 285, 370);

    return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
  });
}

/* ---------- GRAYE Asymmetrical Wrap Shirt: Slate-Blue Pinstripe Linen ---------- */

export function getPinstripeLinenTexture() {
  return cached("graye_pinstripe_linen_blue_v2", () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#6e7c8b";
    ctx.fillRect(0, 0, 256, 256);

    // Clean, spotless interlaced cross-hatch linen weave underneath pinstripes
    const cell = 8;
    const cells = 256 / cell;
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const x = col * cell;
        const y = row * cell;
        const horizOver = (row + col) % 2 === 0;
        ctx.fillStyle = horizOver ? "rgba(255,255,255,0.06)" : "rgba(30,38,48,0.08)";
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
    ctx.fillStyle = "rgba(32, 40, 50, 0.14)";
    for (let y = 0; y < 256; y += cell) ctx.fillRect(0, y, 256, 1);
    for (let x = 0; x < 256; x += cell) ctx.fillRect(x, 0, 1, 256);

    // Crisp fine ivory-white vertical pinstripes matching the solo male GRAYE Asymmetrical Wrap Shirt photo
    ctx.fillStyle = "rgba(236, 240, 244, 0.78)";
    for (let x = 0; x < 256; x += 16) {
      ctx.fillRect(x, 0, 2.2, 256);
    }

    return finalizeTexture(c, { repeatX: 6, repeatY: 5, srgb: true });
  });
}

/* ---------- PHOTO PHACTORY: Peranakan Ceramic Tile Pattern ---------- */

export function getPeranakanTileTexture(variant = "tuscany") {
  return cached(`peranakan_${variant}`, () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");

    const palettes = {
      tuscany: {
        bg: "#c95b2a",
        tile: "#f6ebda",
        accent1: "#2a5ec4",
        accent2: "#d89c3a",
        accent3: "#2d7c63",
        border: "#8c3314",
      },
      emerald: {
        bg: "#17674d",
        tile: "#eef4ea",
        accent1: "#d6a43e",
        accent2: "#d86b4a",
        accent3: "#1d4c7a",
        border: "#0e4332",
      },
      "royal-blue": {
        bg: "#213f8f",
        tile: "#f2efe6",
        accent1: "#d6a43e",
        accent2: "#c94c4c",
        accent3: "#3aa197",
        border: "#14275c",
      },
    };
    const pal = palettes[variant] || palettes.tuscany;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, 512, 512);

    const cells = 4;
    const step = 512 / cells;

    for (let gy = 0; gy < cells; gy++) {
      for (let gx = 0; gx < cells; gx++) {
        const cx = gx * step + step / 2;
        const cy = gy * step + step / 2;

        ctx.fillStyle = pal.tile;
        ctx.fillRect(gx * step + 5, gy * step + 5, step - 10, step - 10);
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 3;
        ctx.strokeRect(gx * step + 9, gy * step + 9, step - 18, step - 18);

        ctx.fillStyle = pal.accent3;
        [
          [gx * step + 14, gy * step + 14],
          [(gx + 1) * step - 14, gy * step + 14],
          [gx * step + 14, (gy + 1) * step - 14],
          [(gx + 1) * step - 14, (gy + 1) * step - 14],
        ].forEach(([dx, dy]) => {
          ctx.beginPath();
          ctx.arc(dx, dy, 6, 0, Math.PI * 2);
          ctx.fill();
        });

        for (let p = 0; p < 8; p++) {
          const ang = (p * Math.PI) / 4;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.fillStyle = p % 2 === 0 ? pal.accent1 : pal.bg;
          ctx.beginPath();
          ctx.ellipse(0, -24, 11, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = pal.accent2;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.restore();
        }

        ctx.fillStyle = pal.accent2;
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.tile;
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return finalizeTexture(c, { repeatX: 3.4, repeatY: 1.85, srgb: true });
  });
}

/* ---------- PHOTO PHACTORY: Authentic Singapore Girl Patchwork Batik Print ---------- */

export function getBatikTexture(variant = "blue") {
  return cached(`batik_${variant}`, () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");

    const pal =
      variant === "green"
        ? {
            bg: "#165c42",
            bg2: "#0e3e2d",
            patch1: "#c87a28",
            patch2: "#217a5e",
            patch3: "#1d4e6e",
            gold: "#e6c36a",
            ivory: "#f4efe2",
            coral: "#d45b44",
          }
        : {
            bg: "#1d4499",
            bg2: "#132e6e",
            patch1: "#cf6a2c",
            patch2: "#1d7a72",
            patch3: "#2b5cc7",
            gold: "#e8be5a",
            ivory: "#f6f2e8",
            coral: "#d44d3e",
          };

    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, pal.bg);
    grad.addColorStop(1, pal.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = "rgba(246, 242, 232, 0.28)";
    ctx.lineWidth = 1.5;
    for (let i = -512; i < 1024; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 512, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 512, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
    }

    const diamonds = [
      [128, 128, 76, pal.patch1],
      [384, 128, 72, pal.patch2],
      [256, 256, 82, pal.patch3],
      [128, 384, 72, pal.patch2],
      [384, 384, 76, pal.patch1],
    ];
    diamonds.forEach(([cx, cy, r, fill], idx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = fill;
      ctx.fillRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
      ctx.strokeStyle = pal.ivory;
      ctx.lineWidth = 3;
      ctx.strokeRect(-r * 0.66, -r * 0.66, r * 1.32, r * 1.32);
      ctx.strokeStyle = pal.gold;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-r * 0.56, -r * 0.56, r * 1.12, r * 1.12);
      ctx.restore();

      for (let p = 0; p < 8; p++) {
        const a = (p * Math.PI) / 4;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.fillStyle = p % 2 === 0 ? pal.ivory : idx % 2 === 0 ? pal.gold : pal.coral;
        ctx.beginPath();
        ctx.ellipse(0, -22, 6.5, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = pal.ivory;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.bg;
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    const fillers = [
      [256, 64],
      [64, 256],
      [448, 256],
      [256, 448],
      [48, 48],
      [464, 48],
      [48, 464],
      [464, 464],
    ];
    fillers.forEach(([fx, fy]) => {
      ctx.fillStyle = pal.ivory;
      for (let d = 0; d < 8; d++) {
        const a = (d * Math.PI) / 4;
        ctx.beginPath();
        ctx.arc(fx + Math.cos(a) * 18, fy + Math.sin(a) * 18, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = pal.gold;
      ctx.beginPath();
      ctx.arc(fx, fy, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    return finalizeTexture(c, { repeatX: 3.2, repeatY: 1.9, srgb: true });
  });
}

/* ---------- PHOTO PHACTORY: Colorful Shophouse Rowhouse Print ---------- */

export function getRowhouseTexture() {
  return cached("rowhouse_pouch", () => {
    const c = makeCanvas(512, 320);
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#2b9b92";
    ctx.fillRect(0, 0, 512, 320);

    const houses = [
      { bg: "#f2c56d", trim: "#c94e34", shutter: "#2b6c80" },
      { bg: "#f3e2c7", trim: "#2a7b66", shutter: "#c96a3a" },
      { bg: "#e5989b", trim: "#582f4e", shutter: "#2f6f7e" },
      { bg: "#a8d5ba", trim: "#c75d2c", shutter: "#2a4c7d" },
      { bg: "#f7d488", trim: "#2f5f9e", shutter: "#b84040" },
    ];
    const w = 512 / houses.length;
    houses.forEach((h, i) => {
      const x = i * w;
      ctx.fillStyle = "#b5492c";
      ctx.fillRect(x, 42, w, 34);
      ctx.fillStyle = h.bg;
      ctx.fillRect(x + 2, 76, w - 4, 210);
      ctx.fillStyle = h.trim;
      ctx.fillRect(x + 2, 76, w - 4, 14);
      ctx.fillRect(x + 2, 180, w - 4, 10);
      for (const wx of [x + 16, x + w - 40]) {
        ctx.fillStyle = h.shutter;
        ctx.fillRect(wx, 104, 24, 58);
        ctx.strokeStyle = "#ffffffaa";
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, 104, 24, 58);
      }
      ctx.fillStyle = h.trim;
      ctx.beginPath();
      ctx.arc(x + w / 2, 232, 24, Math.PI, 0);
      ctx.lineTo(x + w / 2 + 24, 286);
      ctx.lineTo(x + w / 2 - 24, 286);
      ctx.closePath();
      ctx.fill();
    });
    ctx.fillStyle = "#e8dcc8";
    ctx.fillRect(0, 286, 512, 34);

    return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
  });
}

/* ---------- SABRINAGOH: Albie Oversize Shirt Iris Floral Print ---------- */

export function getIrisFloralTexture() {
  return cached("sabrina_iris_floral", () => {
    const c = makeCanvas(512, 512);
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#13151d";
    ctx.fillRect(0, 0, 512, 512);

    const blossoms = [
      [110, 120, 1.15, 0.2],
      [350, 95, 0.95, -0.4],
      [255, 265, 1.25, 0.5],
      [95, 385, 1.0, -0.3],
      [410, 365, 1.1, 0.35],
    ];
    blossoms.forEach(([cx, cy, s, rot]) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 74 * s);
      aura.addColorStop(0, "rgba(75, 140, 245, 0.38)");
      aura.addColorStop(1, "rgba(25, 55, 130, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 74 * s, 0, Math.PI * 2);
      ctx.fill();

      const angles = [-0.9, -0.3, 0.35, 0.95, 2.1, 2.8, -2.2];
      angles.forEach((a, idx) => {
        ctx.save();
        ctx.rotate(a);
        const g = ctx.createLinearGradient(0, 0, 0, -56 * s);
        g.addColorStop(0, idx % 2 === 0 ? "#8db8ff" : "#3a78eb");
        g.addColorStop(0.55, "#2354bd");
        g.addColorStop(1, "rgba(22, 42, 102, 0.15)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, -28 * s, 14 * s, 28 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.fillStyle = "#c8dcff";
      ctx.beginPath();
      ctx.arc(0, 0, 5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    return finalizeTexture(c, { repeatX: 2.0, repeatY: 1.6, srgb: true });
  });
}

/* ---------- Studio Pedestal Radial Soft Shadow Texture ---------- */

export function getSoftShadowTexture() {
  return cached("soft_shadow_disc", () => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
    g.addColorStop(0, "rgba(28, 25, 22, 0.32)");
    g.addColorStop(0.52, "rgba(28, 25, 22, 0.14)");
    g.addColorStop(1, "rgba(28, 25, 22, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return finalizeTexture(c, { repeatX: 1, repeatY: 1, srgb: true });
  });
}
