/* ---------- state ---------- */

// jewellery is multi-select, so its selection is an array; the rest are single.
function emptySelections() {
  return { top: null, bag: null, jewellery: [], extra: null };
}

const state = {
  sex: "female",
  hairStyle: "long",
  hairColor: "#1b1611",
  skinTone: "#f4d3b3",
  facialHair: "none",
  selections: emptySelections(),
};

let PRODUCTS = null;
let activeCategoryIndex = 0;

// flat list of every currently-selected item across all categories
function selectedItems() {
  const out = [];
  Object.values(state.selections).forEach((v) => {
    if (Array.isArray(v)) out.push(...v);
    else if (v) out.push(v);
  });
  return out;
}

/* ---------- boot ---------- */

fetch("products.json")
  .then((r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  })
  .then((data) => {
    PRODUCTS = data;
    annotateBrand();
    initCategoryTabs();
    const params = new URLSearchParams(location.search);
    if (location.search) {
      applyQueryToState(location.search);
      reflectStateInCreateScreenUI();
      const scr = params.get("screen");
      if (scr !== null) goToScreen(Number(scr));
    }
    renderAll();
    // a shared link (view=1) opens the read-only showcase, not the editor
    if (params.has("view")) enterShowcaseMode();
  })
  .catch((err) => {
    document.body.innerHTML =
      '<div class="load-error" role="alert">' +
      "<h2>Can't load products.json</h2>" +
      "<p>This page needs to be served over http(s), not opened directly as a file — " +
      "browsers block <code>fetch()</code> of local files under the <code>file://</code> origin. " +
      "Run <code>powershell -File serve.ps1</code> in this folder, then open " +
      "<code>http://localhost:8080</code>.</p>" +
      '<p class="err-detail">(' + err.message + ")</p></div>";
  });

/* ---------- SVG avatar rendering ---------- */

function silhouetteKind(item) {
  const s = (item.silhouette || "").toLowerCase();
  if (s.includes("shirt dress") || s.includes("collared")) return "shirtdress";
  if (s.includes("oversized") || s.includes("boxy") || s.includes("relaxed")) return "oversized";
  if (s.includes("tiered") || s.includes("voluminous")) return "tiered";
  if (s.includes("pullover") || s.includes("zip") || s.includes("quarter")) return "pullover";
  if (s.includes("fitted") || s.includes("v-neck") || s.includes("crew") || s.includes("tee")) return "fitted";
  if (s.includes("wrap")) return "wrapskirt";
  if (s.includes("pleated") || s.includes("a-line")) return "pleatedskirt";
  return "fitted";
}

// A garment is dress-length (covers the legs) only if it's actually a dress.
function isDressLength(item) {
  return /dress|bodice|tiered/.test((item.silhouette || "").toLowerCase());
}

function extraKind(item) {
  if (item.kind) return item.kind;
  const s = (item.silhouette || "").toLowerCase();
  if (s.includes("skirt")) return "skirt";
  return "pouch";
}

function bagKind(item) {
  const s = (item.silhouette || "").toLowerCase();
  if (s.includes("flap")) return "flap";
  if (s.includes("tote")) return "tote";
  if (s.includes("bucket")) return "bucket";
  return "bucket";
}

// mirror helper: symmetric x about the cx=160 centreline
const mx = (x) => 320 - x;

function bodyPath(sex) {
  // Female: slightly narrower waist (130) than hip (128) → subtle hourglass
  // Male: broader shoulders (116) tapering to hip (130) → visible V-taper
  return sex === "male"
    ? "M160,168 L116,172 L126,258 L130,296 L116,436 L148,436 L158,330 L162,330 L172,436 L204,436 L190,296 L194,258 L204,172 Z"
    : "M160,168 L122,170 L130,258 L128,296 L116,436 L148,436 L158,330 L162,330 L172,436 L204,436 L192,296 L190,258 L198,170 Z";
}

// Arms + hands in skin tone. Drawn before clothing so sleeves can cover them.
function armLayer(skin) {
  const L = "M128,176 L110,182 L104,296 L120,302 L134,206 Z";
  const R = `M${mx(128)},176 L${mx(110)},182 L${mx(104)},296 L${mx(120)},302 L${mx(134)},206 Z`;
  return `<path d="${L}" fill="${skin}"/><path d="${R}" fill="${skin}"/>
          <circle cx="112" cy="304" r="8" fill="${skin}"/><circle cx="${mx(112)}" cy="304" r="8" fill="${skin}"/>`;
}

// Neutral base trousers for male when only a hip-length top is chosen.
function maleTrousers() {
  return `<path d="M130,294 L116,436 L148,436 L158,332 L162,332 L172,436 L204,436 L190,294 Z" fill="#33313a"/>`;
}

function sleeveLayer(sleeve, fill) {
  if (sleeve === "none") return "";
  if (sleeve === "long") {
    const L = "M128,172 L108,180 L104,296 L120,302 L134,206 Z";
    const R = `M${mx(128)},172 L${mx(108)},180 L${mx(104)},296 L${mx(120)},302 L${mx(134)},206 Z`;
    return `<path d="${L}" fill="${fill}"/><path d="${R}" fill="${fill}"/>` +
      `<path d="${L}" fill="url(#grad-shade)"/><path d="${R}" fill="url(#grad-shade)"/>` +
      `<line x1="120" y1="302" x2="108" y2="190" stroke="#00000012" stroke-width="1" stroke-dasharray="3,4"/>` +
      `<line x1="${mx(120)}" y1="302" x2="${mx(108)}" y2="190" stroke="#00000012" stroke-width="1" stroke-dasharray="3,4"/>`;
  }
  // short cap sleeve
  const L = "M128,172 L108,180 L110,224 L134,218 Z";
  const R = `M${mx(128)},172 L${mx(108)},180 L${mx(110)},224 L${mx(134)},218 Z`;
  return `<path d="${L}" fill="${fill}"/><path d="${R}" fill="${fill}"/>` +
    `<path d="${L}" fill="url(#grad-shade)"/><path d="${R}" fill="url(#grad-shade)"/>`;
}

function hairPath(style, sex) {
  // Face oval is repainted on top of hair so no style can occlude the face.
  const cap = `<ellipse cx="160" cy="106" rx="40" ry="34"/>`;

  if (sex === "male") {
    if (style === "bun") {
      // Buzz: ultra-short cap — crown + thin side ring, bottom tucked inside face oval.
      // cy=108 ry=32 → bottom at y=140, face oval bottom at y=151 → no chin bleed.
      return `<ellipse cx="160" cy="108" rx="36" ry="32"/>`;
    }
    if (style === "bob") {
      // Crop: short even length all over, front fringe pushed slightly forward
      return (
        `<ellipse cx="160" cy="104" rx="39" ry="28"/>` +
        // front fringe — crescent shape at hairline
        `<path d="M140,96 Q151,89 160,92 Q169,89 180,96 Q169,101 160,99 Q151,101 140,96 Z" opacity="0.65"/>`
      );
    }
    // Side Part: wide crown wave from part → left, short temple sideburns
    return (
      `${cap}` +
      // Crown wave — hair swept from part (x≈155) all the way to the left
      `<path d="M124,95 Q140,81 155,90 Q153,98 138,98 Q130,97 124,95 Z" opacity="0.58"/>` +
      // Right side — flat, combed away (low opacity)
      `<path d="M157,90 Q166,86 173,92 L171,97 Q163,95 157,97 Z" opacity="0.2"/>` +
      // Sideburns — temple only (y 108→128)
      `<path d="M121,111 L129,108 L128,128 L120,130 Z"/>` +
      `<path d="M${mx(129)},108 L${mx(121)},111 L${mx(120)},130 L${mx(128)},128 Z"/>` +
      // Part line
      `<line x1="155" y1="88" x2="153" y2="97" stroke="#fff" stroke-width="2" opacity="0.3" stroke-linecap="round"/>`
    );
  }

  if (style === "bob") {
    return `${cap}<path d="M124,105 L138,105 L132,168 L118,168 Z"/><path d="M${mx(138)},105 L${mx(124)},105 L${mx(118)},168 L${mx(132)},168 Z"/>`;
  }
  if (style === "bun") {
    return `${cap}<circle cx="160" cy="76" r="14"/><path d="M128,105 L138,105 L134,138 L124,138 Z"/><path d="M${mx(138)},105 L${mx(128)},105 L${mx(124)},138 L${mx(134)},138 Z"/>`;
  }
  return `${cap}<path d="M120,108 L136,108 L128,250 L112,250 Z"/><path d="M${mx(136)},108 L${mx(120)},108 L${mx(112)},250 L${mx(128)},250 Z"/>`;
}

function topLayer(item) {
  const kind = silhouetteKind(item);
  const sil = (item.silhouette || "").toLowerCase();
  const fill = item.primaryColor || "#333";
  const acc = item.accentColor || fill;
  const isM = state.sex === "male";
  // Align garment top-edge with the body's actual shoulder height to eliminate gaps.
  const y = isM ? 172 : 168;
  let s = sleeveLayer(item.sleeve || "short", fill);
  const pat = needsPattern(item);

  const neck = /v-neck/.test(sil) ? 200 : 186;

  // Shoulder x-coords extend 2 px beyond the body's widest shoulder point so no
  // skin shelf shows at the seam (female shoulder: x≈122, male shoulder: x≈116).
  const fLx = isM ? 114 : 118; // fitted/default shoulder
  const fRx = isM ? 206 : 202;

  // Top edge completely flat at body-shoulder y.
  // Any inner-neckbase value above y exposes the body's shoulder-slope skin
  // (body goes from (160,168)→(122,170) for female; clothing neckline gap
  // at y=169 would sit right over that visible diagonal).
  const shoulders = (lx, rx) =>
    `M${lx},${y} L148,${y} Q160,${neck} 172,${y} L${rx},${y}`;

  if (kind === "tiered") {
    const bodice = `${shoulders(fLx, fRx)} L186,250 L134,250 Z`;
    const t1 = "M134,250 L186,250 L194,306 L126,306 Z";
    const t2 = "M126,306 L194,306 L204,362 L116,362 Z";
    const t3 = "M116,362 L204,362 L214,420 L106,420 Z";
    s += `<path d="${bodice}" fill="${fill}"/>`;
    s += `<path d="${t1}" fill="${fill}" opacity="0.92"/>`;
    s += `<path d="${t2}" fill="${fill}" opacity="0.85"/>`;
    s += `<path d="${t3}" fill="${fill}" opacity="0.78"/>`;
    s += `<path d="${bodice}" fill="url(#grad-shade)"/>`;
    s += `<path d="${t1}" fill="url(#grad-shade)" opacity="0.7"/>`;
    s += `<line x1="128" y1="250" x2="192" y2="250" stroke="#00000015" stroke-width="1"/>`;
    s += `<line x1="120" y1="306" x2="200" y2="306" stroke="#00000015" stroke-width="1"/>`;
    s += `<line x1="110" y1="362" x2="210" y2="362" stroke="#00000015" stroke-width="1"/>`;
    return s;
  }

  const hem = isDressLength(item) ? 420 : 306;
  let mainPath;

  if (kind === "oversized") {
    // Oversized: dropped shoulders even wider than fitted
    const oLx = isM ? 108 : 112;
    const oRx = isM ? 212 : 208;
    const oHemLx = oLx + 8;
    const oHemRx = oRx - 8;
    mainPath = `${shoulders(oLx, oRx)} L${oHemRx},${hem} L${oHemLx},${hem} Z`;
    s += `<path d="${mainPath}" fill="${fill}"/>`;
    s += `<line x1="160" y1="${neck + 2}" x2="160" y2="${hem - 8}" stroke="#00000022" stroke-width="2"/>`;
    s += `<line x1="${oHemLx}" y1="${y + 20}" x2="${oHemLx}" y2="${hem}" stroke="#00000012" stroke-width="1"/>`;
    s += `<line x1="${oHemRx}" y1="${y + 20}" x2="${oHemRx}" y2="${hem}" stroke="#00000012" stroke-width="1"/>`;
  } else {
    mainPath = `${shoulders(fLx, fRx)} L192,${hem} L128,${hem} Z`;
    s += `<path d="${mainPath}" fill="${fill}"/>`;
    s += `<line x1="128" y1="${y + 20}" x2="128" y2="${hem}" stroke="#00000010" stroke-width="1"/>`;
    s += `<line x1="192" y1="${y + 20}" x2="192" y2="${hem}" stroke="#00000010" stroke-width="1"/>`;
  }

  s += `<path d="${mainPath}" fill="url(#grad-shade)"/>`;

  if (pat) {
    s += `<path d="${mainPath}" fill="url(#pat-${pat})" opacity="0.55"/>`;
  }

  if (kind === "shirtdress") {
    s += `<line x1="160" y1="${neck}" x2="160" y2="${hem - 14}" stroke="#00000022" stroke-width="2"/>`;
    s += `<path d="M150,${y + 3} L160,${neck} L170,${y + 3}" fill="none" stroke="#00000022" stroke-width="2"/>`;
  }
  if (kind === "pullover") {
    s += `<path d="M149,${y + 2} L160,${y + 12} L171,${y + 2}" fill="none" stroke="${fill}" stroke-width="8"/>`;
    s += `<line x1="160" y1="${y + 10}" x2="160" y2="226" stroke="${acc}" stroke-width="2.5"/>`;
  }

  s += `<line x1="128" y1="${hem}" x2="192" y2="${hem}" stroke="#00000015" stroke-width="1"/>`;

  return s;
}

function bottomLayer(item) {
  const kind = silhouetteKind(item);
  const fill = item.primaryColor || "#555";
  const acc = item.accentColor || fill;
  const pat = needsPattern(item);
  let s = "";

  if (kind === "wrapskirt") {
    const wrapMain = "M130,300 L190,300 L202,428 L118,428 Z";
    const wrapOverlay = "M160,300 L190,300 L202,428 L172,428 Z";
    s += `<path d="${wrapMain}" fill="${fill}"/>`;
    s += `<path d="${wrapOverlay}" fill="${acc}" opacity="0.35"/>`;
    s += `<path d="${wrapMain}" fill="url(#grad-shade)"/>`;
    if (pat) s += `<path d="${wrapMain}" fill="url(#pat-${pat})" opacity="0.5"/>`;
    s += `<line x1="130" y1="300" x2="190" y2="300" stroke="#00000020" stroke-width="1.5"/>`;
    return s;
  }

  const pleatedMain = "M128,300 L192,300 L208,428 L112,428 Z";
  s += `<path d="${pleatedMain}" fill="${fill}"/>`;
  s += [0, 1, 2, 3, 4].map((i) => {
    const xw = 128 + i * 16;
    const xh = 112 + i * 24;
    return `<line x1="${xw}" y1="304" x2="${xh}" y2="426" stroke="${acc}" stroke-width="2" opacity="0.5"/>`;
  }).join("");
  s += `<path d="${pleatedMain}" fill="url(#grad-shade)"/>`;
  if (pat) s += `<path d="${pleatedMain}" fill="url(#pat-${pat})" opacity="0.45"/>`;
  s += `<line x1="128" y1="300" x2="192" y2="300" stroke="#00000020" stroke-width="1.5"/>`;
  return s;
}

function bagLayer(kind, primary, accent) {
  const fill = primary || "#8a5a3c";
  const acc = accent || "#ffffff";
  if (kind === "flap") {
    return `<g transform="translate(226,250)">
      <path d="M0,20 L52,20 L52,58 L0,58 Z" fill="${fill}" rx="4"/>
      <rect x="18" y="6" width="16" height="10" fill="${acc}" rx="3"/>
      <path d="M6,20 Q26,-24 46,20" fill="none" stroke="${fill}" stroke-width="5"/>
    </g>`;
  }
  if (kind === "tote") {
    return `<g transform="translate(222,236)">
      <path d="M4,26 L56,26 L62,86 L-2,86 Z" fill="${fill}"/>
      <path d="M14,26 Q30,-6 46,26" fill="none" stroke="${fill}" stroke-width="5"/>
      <rect x="18" y="46" width="20" height="18" fill="${acc}" rx="3"/>
    </g>`;
  }
  return `<g transform="translate(224,240)">
    <path d="M2,22 L54,22 L48,78 Q28,86 8,78 Z" fill="${fill}"/>
    <path d="M10,22 Q28,-14 46,22" fill="none" stroke="${fill}" stroke-width="5"/>
    <ellipse cx="28" cy="78" rx="20" ry="6" fill="${acc}" opacity="0.6"/>
  </g>`;
}

function jewelKind(item) {
  return item.jewelKind || "necklace";
}

function jewelleryLayer(item) {
  const g = item.primaryColor || "#c9a24b";
  const a = item.accentColor || g;
  switch (jewelKind(item)) {
    case "cuff":
      return `<path d="M100,286 Q112,281 124,286 L123,300 Q112,306 101,300 Z" fill="${g}" stroke="#00000033" stroke-width="1"/>
              <path d="M100,290 Q112,286 124,290" fill="none" stroke="#ffffff66" stroke-width="1.5"/>`;
    case "ring":
      return `<circle cx="108" cy="306" r="5" fill="${g}"/><circle cx="108" cy="306" r="2" fill="${a}"/>`;
    case "brooch":
      return `<circle cx="144" cy="214" r="6.5" fill="${g}"/><circle cx="144" cy="214" r="2.8" fill="${a}"/>`;
    default:
      return `<path d="M146,196 Q160,214 174,196" fill="none" stroke="${g}" stroke-width="3"/>
              <circle cx="160" cy="212" r="5" fill="${a}"/>`;
  }
}

function earringLayer(item) {
  if (jewelKind(item) !== "earrings") return "";
  const g = item.primaryColor || "#c9a24b";
  return `<circle cx="130" cy="128" r="3.2" fill="${g}"/><path d="M130,131 v6" stroke="${g}" stroke-width="2"/>
          <circle cx="${mx(130)}" cy="128" r="3.2" fill="${g}"/><path d="M${mx(130)},131 v6" stroke="${g}" stroke-width="2"/>`;
}

function pouchLayer(item) {
  const fill = item.primaryColor || "#2fa39a";
  const pat = needsPattern(item);
  const patOverlay = pat ? `<rect x="0" y="0" width="34" height="24" fill="url(#pat-${pat})" opacity="0.5"/>` : "";
  return `<g transform="translate(84,300)">
    <rect x="0" y="0" width="34" height="24" rx="2" fill="${fill}"/>
    ${patOverlay}
    <rect x="0" y="0" width="34" height="24" rx="2" fill="url(#grad-shade)"/>
    <rect x="4" y="4" width="26" height="16" rx="1" fill="${item.accentColor || '#ffffff'}" opacity="0.4"/>
    <rect x="13" y="-3" width="8" height="6" rx="1" fill="${fill}"/>
    <line x1="1" y1="23" x2="33" y2="23" stroke="#00000018" stroke-width="1"/>
  </g>`;
}

/* ---------- avatar: defs, gradients, patterns, face ---------- */

function needsPattern(item) {
  const s = ((item.silhouette || "") + " " + (item.material || "") + " " + (item.name || "")).toLowerCase();
  if (s.includes("batik") || s.includes("motif")) return "batik";
  if (s.includes("tile") || s.includes("print") || s.includes("heritage")) return "tile";
  return null;
}

function buildDefs() {
  return `<defs>
    <linearGradient id="grad-shade" x1="15%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.13"/>
      <stop offset="60%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.18"/>
    </linearGradient>
    <pattern id="pat-batik" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
      <rect width="16" height="16" fill="none"/>
      <path d="M8,1 L15,8 L8,15 L1,8 Z" fill="none" stroke="#00000022" stroke-width="0.8"/>
      <circle cx="8" cy="8" r="1.4" fill="#00000018"/>
      <circle cx="0" cy="0" r="0.9" fill="#0000000f"/>
      <circle cx="16" cy="0" r="0.9" fill="#0000000f"/>
      <circle cx="0" cy="16" r="0.9" fill="#0000000f"/>
      <circle cx="16" cy="16" r="0.9" fill="#0000000f"/>
    </pattern>
    <pattern id="pat-tile" x="0" y="0" width="12" height="12" patternUnits="userSpaceOnUse">
      <rect width="12" height="12" fill="none" stroke="#00000018" stroke-width="0.7"/>
      <line x1="6" y1="0" x2="6" y2="12" stroke="#00000010" stroke-width="0.5"/>
      <line x1="0" y1="6" x2="12" y2="6" stroke="#00000010" stroke-width="0.5"/>
      <circle cx="6" cy="6" r="1.2" fill="#00000012"/>
    </pattern>
  </defs>`;
}

function groundShadow() {
  return `<ellipse cx="160" cy="442" rx="52" ry="7" fill="#00000010"/>`;
}

// Sex-specific facial features: male has straight brows, angular jaw cues, thinner lips.
function faceFeatures(skin, sex) {
  const dark = "#1e0f08";
  const lip = skin === "#f4d3b3" ? "#b8614e"
            : skin === "#ebbf98" ? "#ac5844"
            : skin === "#d9a878" ? "#a04535"
            : "#7a2d22";

  if (sex === "male") {
    const maleLip = skin === "#f4d3b3" ? "#9a4a3a"
                  : skin === "#ebbf98" ? "#8e3e2e"
                  : skin === "#d9a878" ? "#7a3828"
                  : "#5a2018";
    return (
      // Flat, heavier brows — masculine
      `<path d="M143,113 Q150,111 158,112" fill="none" stroke="${dark}" stroke-width="2.3" stroke-linecap="round"/>` +
      `<path d="M162,112 Q170,111 177,113" fill="none" stroke="${dark}" stroke-width="2.3" stroke-linecap="round"/>` +
      // Slightly narrower eyes — hooded masculine look
      `<ellipse cx="151" cy="119" rx="4.5" ry="2.6" fill="${dark}"/>` +
      `<ellipse cx="152.5" cy="118.5" rx="1.3" ry="1.0" fill="#ffffff" opacity="0.45"/>` +
      `<ellipse cx="169" cy="119" rx="4.5" ry="2.6" fill="${dark}"/>` +
      `<ellipse cx="170.5" cy="118.5" rx="1.3" ry="1.0" fill="#ffffff" opacity="0.45"/>` +
      // Subtle, contained smile
      `<path d="M154,134 Q160,132 166,134" fill="none" stroke="${maleLip}" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M154,134 Q160,137 166,134" fill="none" stroke="${maleLip}" stroke-width="1.6" stroke-linecap="round"/>`
    );
  }

  // Female: arched brows, fuller lips
  return (
    `<path d="M146,112 Q152,109 157,111" fill="none" stroke="${dark}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<path d="M163,111 Q168,109 174,112" fill="none" stroke="${dark}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<ellipse cx="151" cy="119" rx="4.5" ry="2.8" fill="${dark}"/>` +
    `<ellipse cx="152.5" cy="118" rx="1.4" ry="1.1" fill="#ffffff" opacity="0.45"/>` +
    `<ellipse cx="169" cy="119" rx="4.5" ry="2.8" fill="${dark}"/>` +
    `<ellipse cx="170.5" cy="118" rx="1.4" ry="1.1" fill="#ffffff" opacity="0.45"/>` +
    `<path d="M154,135 Q160,131 166,135" fill="none" stroke="${lip}" stroke-width="1.2" stroke-linecap="round"/>` +
    `<path d="M154,135 Q160,139 166,135" fill="none" stroke="${lip}" stroke-width="1.8" stroke-linecap="round"/>`
  );
}

// Facial hair for male avatars — colour derived from hair colour.
function facialHairLayer(facialHair, skin) {
  if (!facialHair || facialHair === "none") return "";
  // Hair-matched stubble/beard colour
  const c = state.hairColor === "#1b1611" ? "#1b1611"
          : state.hairColor === "#4a2e1e" ? "#3a200e"
          : state.hairColor === "#8a5a2b" ? "#6b4020"
          : "#9a7830";

  if (facialHair === "mustache") {
    // Classic full moustache sitting above the upper lip
    return (
      `<path d="M149,131 Q153,127 157,129 Q159,131 160,130 Q161,131 163,129 Q167,127 171,131 Q166,135 160,134 Q154,135 149,131 Z" fill="${c}" opacity="0.90"/>`
    );
  }

  if (facialHair === "beard") {
    return (
      // Moustache
      `<path d="M151,132 Q160,128 169,132" fill="${c}" opacity="0.85" stroke="none"/>` +
      // Beard body — follows the face oval edge (rx≈24 at jaw height)
      `<path d="M140,124 Q138,148 150,155 Q160,160 170,155 Q182,148 180,124 Q170,138 160,141 Q150,138 140,124 Z" fill="${c}" opacity="0.75"/>` +
      // Cheek side strokes blending into beard
      `<path d="M139,120 Q138,128 139,138" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>` +
      `<path d="M181,120 Q182,128 181,138" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>`
    );
  }

  return "";
}

function buildAvatarSvg() {
  const sel = state.selections;
  const skin = state.skinTone;
  const isM = state.sex === "male";
  let layers = buildDefs();

  layers += groundShadow();

  // 1. body + neck + arms
  layers += `<path d="${bodyPath(state.sex)}" fill="${skin}"/>`;
  // Neck: slightly wider for male
  if (isM) {
    layers += `<path d="M148,148 L172,148 L174,178 L146,178 Z" fill="${skin}"/>`;
  } else {
    layers += `<path d="M150,148 L170,148 L172,178 L148,178 Z" fill="${skin}"/>`;
  }
  layers += armLayer(skin);

  // 2. base bottoms
  if (state.sex === "male") layers += maleTrousers();
  if (sel.extra && extraKind(sel.extra) === "skirt") layers += bottomLayer(sel.extra);

  // 3. top
  if (sel.top) layers += topLayer(sel.top);

  // 4. jewellery (body-level pieces)
  const jewels = Array.isArray(sel.jewellery) ? sel.jewellery : sel.jewellery ? [sel.jewellery] : [];
  jewels.filter((j) => jewelKind(j) !== "earrings").forEach((j) => (layers += jewelleryLayer(j)));

  // 5. bag + pouch
  if (sel.bag) layers += bagLayer(bagKind(sel.bag), sel.bag.primaryColor, sel.bag.accentColor);
  if (sel.extra && extraKind(sel.extra) === "pouch") layers += pouchLayer(sel.extra);

  // 6. head → hair → face oval (repainted so no hairstyle occludes the face)
  layers += `<circle cx="160" cy="120" r="32" fill="${skin}"/>`;
  layers += `<g fill="${state.hairColor}">${hairPath(state.hairStyle, state.sex)}</g>`;
  // Male face narrower/longer; female softer oval
  if (isM) {
    layers += `<ellipse cx="160" cy="122" rx="24" ry="29" fill="${skin}"/>`;
  } else {
    layers += `<ellipse cx="160" cy="124" rx="26" ry="29" fill="${skin}"/>`;
  }

  // 7. facial features (sex-specific)
  layers += faceFeatures(skin, state.sex);

  // 8. facial hair (male only)
  if (isM) layers += facialHairLayer(state.facialHair, skin);

  // 9. earrings on top of hair
  jewels.forEach((j) => (layers += earringLayer(j)));

  return layers;
}

function renderAvatar(svgId) {
  const svg = document.getElementById(svgId);
  if (!svg) return;
  svg.innerHTML = buildAvatarSvg();
}

function renderAll() {
  renderAvatar("avatarSvg");
  renderAvatar("avatarSvgOutfit");
  renderAvatar("avatarSvgFinal");
  renderAvatar("avatarSvgShowcase");
  updateRunningTotal();
  updateCartLinks();
}

/* ---------- DORS cart permalink ---------- */

function cartUrl() {
  const parts = selectedItems()
    .filter((i) => i.variantId)
    .map((i) => `${i.variantId}:1`);
  return parts.length ? `https://dors.com.sg/cart/${parts.join(",")}` : null;
}

function updateCartLinks() {
  const url = cartUrl();
  ["cartBtn", "showcaseCartBtn"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (url) {
      el.href = url;
      el.removeAttribute("aria-disabled");
      el.classList.remove("is-disabled");
    } else {
      el.href = "#";
      el.setAttribute("aria-disabled", "true");
      el.classList.add("is-disabled");
    }
  });
}

/* ---------- avatar creation screen ---------- */

const HAIR_STYLE_LABELS = {
  female: { long: "Long", bob: "Bob", bun: "Bun / Short" },
  male: { long: "Side Part", bob: "Crop", bun: "Buzz" },
};

function updateHairStyleLabels(sex) {
  const labels = HAIR_STYLE_LABELS[sex] || HAIR_STYLE_LABELS.female;
  document.querySelectorAll('[data-choice="hairStyle"] button').forEach((b) => {
    b.textContent = labels[b.dataset.value] || b.textContent;
  });
}

function setActiveInGroup(group, active) {
  group.querySelectorAll("button").forEach((b) => {
    const on = b === active || b.dataset.value === active;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function updateFacialHairVisibility(sex) {
  const grp = document.getElementById("facialHairGroup");
  if (grp) grp.hidden = sex !== "male";
}

document.querySelectorAll('[data-choice]').forEach((group) => {
  const key = group.dataset.choice;
  group.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const changed = state[key] !== btn.dataset.value;
    state[key] = btn.dataset.value;
    setActiveInGroup(group, btn);
    if (key === "sex" && changed) {
      updateHairStyleLabels(state.sex);
      updateFacialHairVisibility(state.sex);
      // Reset facial hair when switching to female
      if (state.sex === "female") state.facialHair = "none";
      // Female/male offer different SKUs — clear outfit when base figure flips.
      state.selections = emptySelections();
      activeCategoryIndex = 0;
      if (PRODUCTS) initCategoryTabs();
    }
    renderAll();
  });
});

document.addEventListener("DOMContentLoaded", () => {
  updateHairStyleLabels(state.sex);
  updateFacialHairVisibility(state.sex);
  document.querySelectorAll('[data-choice]').forEach((group) => {
    setActiveInGroup(group, String(state[group.dataset.choice]));
  });
});

/* ---------- screen navigation ---------- */

const SCREEN_NAMES = ["Create avatar", "Choose outfit", "Your look"];

function goToScreen(n) {
  document.querySelectorAll(".screen").forEach((s) => {
    s.hidden = Number(s.dataset.screen) !== n;
  });
  document.querySelectorAll(".step-dot").forEach((d) => {
    const on = Number(d.dataset.step) === n;
    d.classList.toggle("active", on);
    if (on) d.setAttribute("aria-current", "step");
    else d.removeAttribute("aria-current");
  });
  if (n === 2) renderFinalScreen();
  const active = document.querySelector(`.screen[data-screen="${n}"]`);
  if (active) {
    active.setAttribute("tabindex", "-1");
    active.focus({ preventScroll: false });
  }
}

document.getElementById("ciCta").addEventListener("click", () => {
  document.getElementById("app").scrollIntoView({ behavior: "smooth" });
});

document.getElementById("toOutfit").addEventListener("click", () => {
  goToScreen(1);
  if (!PRODUCTS) renderCardGrid(); // show skeletons if products still loading
});
document.getElementById("backToCreate").addEventListener("click", () => goToScreen(0));
document.getElementById("toFinal").addEventListener("click", () => goToScreen(2));
document.getElementById("editBtn").addEventListener("click", () => goToScreen(1));

/* ---------- category tabs + product cards ---------- */

function catItems(cat) {
  return cat.items[state.sex] || cat.items.female;
}
function catBrand(cat) {
  return (cat.brands && cat.brands[state.sex]) || cat.brand || "";
}

function initCategoryTabs() {
  const wrap = document.getElementById("categoryTabs");
  wrap.innerHTML = PRODUCTS.categories
    .map(
      (cat, i) =>
        `<button class="category-tab${i === activeCategoryIndex ? " active" : ""}" data-index="${i}" aria-pressed="${i === activeCategoryIndex}">
          ${cat.label}<span class="brand-tag">${catBrand(cat)}</span>
        </button>`
    )
    .join("");
  wrap.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategoryIndex = Number(btn.dataset.index);
      wrap.querySelectorAll("button").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      renderCardGrid();
    });
  });
  renderCardGrid();
}

function isSelected(cat, item) {
  const sel = state.selections[cat.id];
  return cat.multi ? sel.some((s) => s.id === item.id) : sel?.id === item.id;
}

function renderCardGrid() {
  if (!PRODUCTS) {
    document.getElementById("cardGrid").innerHTML =
      Array(4).fill('<div class="skeleton-card" aria-hidden="true"></div>').join('');
    return;
  }
  const cat = PRODUCTS.categories[activeCategoryIndex];
  const grid = document.getElementById("cardGrid");
  const items = catItems(cat);

  const hint = document.getElementById("catHint");
  if (cat.multi) {
    hint.textContent = "Pick as many as you like — they layer on together.";
    hint.hidden = false;
  } else {
    hint.hidden = true;
  }

  grid.innerHTML = items
    .map((item) => {
      const on = isSelected(cat, item);
      return `
      <button class="product-card${on ? " selected" : ""}" data-id="${item.id}"
              aria-pressed="${on}"
              aria-label="${item.name}, SGD $${item.price}${on ? ", selected" : ""}">
        <img src="${item.image}" alt="" loading="lazy">
        <div class="p-name">${item.name}</div>
        <div class="p-price">SGD $${formatPrice(item.price)}</div>
        ${item.priceNote ? `<div class="p-note" title="${item.priceNote}">price updated</div>` : ""}
      </button>`;
    })
    .join("");

  grid.querySelectorAll(".product-card").forEach((card) => {
    card.addEventListener("click", () => {
      const item = items.find((i) => i.id === card.dataset.id);
      if (cat.multi) {
        const arr = state.selections[cat.id];
        const idx = arr.findIndex((s) => s.id === item.id);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(item);
      } else {
        state.selections[cat.id] = state.selections[cat.id]?.id === item.id ? null : item;
      }
      renderCardGrid();
      renderAll();
    });
  });
}

function updateRunningTotal() {
  const total = selectedItems().reduce((sum, i) => sum + i.price, 0);
  const el = document.getElementById("runningTotal");
  if (el) el.textContent = "SGD $" + formatPrice(total);
}

function formatPrice(n) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}

/* ---------- final screen ---------- */

function skuListHtml(items) {
  if (!items.length) {
    return `<li class="sku-item is-empty">Nothing picked yet — go back and choose a few pieces.</li>`;
  }
  return items
    .map(
      (item) => `
        <li class="sku-item">
          <img src="${item.image}" alt="${item.name}">
          <div class="sku-info">
            <div class="sku-brand">${item.brand || ""}</div>
            <div class="sku-name">${item.name}</div>
            <div class="sku-price">SGD $${formatPrice(item.price)}</div>
          </div>
          <a class="buy-btn" href="${item.productUrl}" target="_blank" rel="noopener"
             aria-label="Buy ${item.name} on DORS (opens in a new tab)">Buy on DORS</a>
        </li>`
    )
    .join("");
}

function renderFinalScreen() {
  const chosen = selectedItems();
  document.getElementById("skuList").innerHTML = skuListHtml(chosen);
  const total = chosen.reduce((sum, i) => sum + i.price, 0);
  document.getElementById("finalTotal").textContent = "SGD $" + formatPrice(total);
  document.getElementById("shareBtn").disabled = chosen.length === 0;
  document.getElementById("cartBtn").hidden = chosen.length === 0;
  updateCartLinks();
}

/* ---------- showcase ---------- */

function renderShowcase() {
  renderAvatar("avatarSvgShowcase");
  const chosen = selectedItems();
  document.getElementById("showcaseSkuList").innerHTML = skuListHtml(chosen);
  const total = chosen.reduce((sum, i) => sum + i.price, 0);
  document.getElementById("showcaseTotal").textContent = "SGD $" + formatPrice(total);
  document.getElementById("showcaseCartBtn").hidden = chosen.length === 0;
  updateCartLinks();
}

function enterShowcaseMode() {
  document.getElementById("app").hidden = true;
  const ci = document.getElementById("campaign-intro");
  if (ci) ci.hidden = true;
  document.getElementById("screen-showcase").hidden = false;
  renderShowcase();
}

function annotateBrand() {
  PRODUCTS.categories.forEach((cat) => {
    ["female", "male"].forEach((g) => {
      (cat.items[g] || []).forEach((item) => {
        item.brand = (cat.brands && cat.brands[g]) || cat.brand || "";
      });
    });
  });
}

/* ---------- share flow ---------- */

const sheetBackdrop = document.getElementById("sheetBackdrop");
const shareStatus = document.getElementById("sheetStatus");

document.getElementById("shareBtn").addEventListener("click", openShareSheet);
document.getElementById("closeSheetBtn").addEventListener("click", closeShareSheet);

function closeShareSheet() {
  sheetBackdrop.hidden = true;
}

function encodeStateToQuery() {
  const p = new URLSearchParams();
  p.set("sex", state.sex);
  p.set("hs", state.hairStyle);
  p.set("hc", state.hairColor);
  p.set("sk", state.skinTone);
  p.set("fh", state.facialHair);
  Object.entries(state.selections).forEach(([slot, val]) => {
    if (Array.isArray(val)) val.forEach((it) => p.append(slot, it.id));
    else if (val) p.set(slot, val.id);
  });
  return p.toString();
}

function shareUrl() {
  return `${location.origin}${location.pathname}?${encodeStateToQuery()}&view=1`;
}

function applyQueryToState(query) {
  const p = new URLSearchParams(query);
  if (p.has("sex")) state.sex = p.get("sex");
  if (p.has("hs")) state.hairStyle = p.get("hs");
  if (p.has("hc")) state.hairColor = p.get("hc");
  if (p.has("sk")) state.skinTone = p.get("sk");
  if (p.has("fh")) state.facialHair = p.get("fh");
  if (!PRODUCTS) return;
  PRODUCTS.categories.forEach((cat) => {
    const pool = (cat.items[state.sex] || []).concat(cat.items.female, cat.items.male);
    const lookup = (id) => pool.find((i) => i.id === id);
    if (cat.multi) {
      const items = p.getAll(cat.id).map(lookup).filter(Boolean);
      if (items.length) state.selections[cat.id] = items;
      return;
    }
    const id = p.get(cat.id);
    if (id) {
      const found = lookup(id);
      if (found) state.selections[cat.id] = found;
    }
  });
}

let currentShareImgUrl = null;

function openShareSheet() {
  sheetBackdrop.hidden = false;
  shareStatus.classList.remove("is-success");
  shareStatus.textContent = "Rendering snapshot…";
  const stage = document.getElementById("captureStage");
  html2canvas(stage, { backgroundColor: "#ffffff", scale: 2 })
    .then((canvas) => {
      currentShareImgUrl = canvas.toDataURL("image/png");
      document.getElementById("sharePreviewImg").src = currentShareImgUrl;
      shareStatus.textContent = "";
      if (navigator.share) {
        document.getElementById("nativeShareBtn").hidden = false;
      }
    })
    .catch(() => {
      shareStatus.textContent = "Couldn't render a snapshot on this device.";
    });
}

document.getElementById("copyLinkBtn").addEventListener("click", async () => {
  const url = shareUrl();
  try {
    await navigator.clipboard.writeText(url);
    shareStatus.textContent = "Link copied!";
    shareStatus.classList.add("is-success");
  } catch {
    shareStatus.classList.remove("is-success");
    shareStatus.textContent = url;
  }
});

document.getElementById("downloadImgBtn").addEventListener("click", () => {
  if (!currentShareImgUrl) return;
  const a = document.createElement("a");
  a.href = currentShareImgUrl;
  a.download = "past-forward-avatar.png";
  a.click();
});

document.getElementById("nativeShareBtn").addEventListener("click", async () => {
  try {
    await navigator.share({ title: "Past Forward Avatar", text: "Look at my avatar!", url: shareUrl() });
  } catch {
    /* user cancelled */
  }
});

/* ---------- rehydrate create-screen UI from a shared link ---------- */

function reflectStateInCreateScreenUI() {
  updateHairStyleLabels(state.sex);
  updateFacialHairVisibility(state.sex);
  document.querySelectorAll('[data-choice]').forEach((group) => {
    setActiveInGroup(group, String(state[group.dataset.choice]));
  });
}
