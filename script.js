import { Avatar3DStage } from "./avatar3d.js";

/* ---------- state ---------- */

// jewellery is multi-select, so its selection is an array; the rest are single.
function emptySelections() {
  return { top: null, bottom: null, bag: null, jewellery: [], extra: null };
}

const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;
const VALID_HAIR_STYLES = ["none", "bun", "bob", "long"];

const state = {
  sex: "female",
  skinTone: "#e1ae82",
  hairStyle: "bun",
  hairColor: "#2d221b",
  selections: emptySelections(),
};

let PRODUCTS = null;
let activeCategoryIndex = 0;
let activeScreen = 0;
let isShowcase = false;

// Single shared 3D WebGL stage that re-parents cleanly across screens
const avatar3D = new Avatar3DStage();

const STAGE_SLOT_IDS = {
  0: "avatarStageCreate",
  1: "avatarStageOutfit",
  2: "avatarStageFinal",
  showcase: "avatarStageShowcase",
};

function mountStageForActiveView() {
  const slotId = isShowcase ? STAGE_SLOT_IDS.showcase : STAGE_SLOT_IDS[activeScreen];
  const el = document.getElementById(slotId);
  if (el) avatar3D.mountTo(el);
}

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

fetch("products.json", { cache: "no-store" })
  .then((r) => {
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  })
  .then((data) => {
    PRODUCTS = data;
    annotateBrand();
    const params = new URLSearchParams(location.search);
    if (location.search) {
      applyQueryToState(location.search);
      reflectStateInCreateScreenUI();
    }
    initCategoryTabs();
    if (location.search) {
      const scr = params.get("screen");
      if (scr !== null) {
        const ci = document.getElementById("campaign-intro");
        if (ci) ci.hidden = true;
        goToScreen(Number(scr));
      }
    }
    if (params.has("view")) {
      enterShowcaseMode();
    } else {
      mountStageForActiveView();
      renderAll();
    }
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

/* ---------- 3D rendering bridge ---------- */

function renderAll() {
  mountStageForActiveView();
  avatar3D.updateAvatar(state);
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
      el.classList.remove("is-disabled");
    } else {
      el.href = "#";
      el.classList.add("is-disabled");
    }
  });
}

/* ---------- silhouette, complexion & hair selection ---------- */

const HAIR_STYLE_LABELS = {
  female: { none: "None", bun: "Sleek Bun", bob: "Soft Bob", long: "Long Waves" },
  male: { none: "None", bun: "Clean Crop", bob: "Short", long: "Medium" },
};

function updateHairStyleLabels(sex) {
  const labels = HAIR_STYLE_LABELS[sex] || HAIR_STYLE_LABELS.female;
  document.querySelectorAll('[data-choice="hairStyle"] button').forEach((b) => {
    b.textContent = labels[b.dataset.value] || b.textContent;
  });
}

function syncSubtleNotes() {
  const skinBtn = document.querySelector(`[data-choice="skinTone"] button[data-value="${state.skinTone}"]`);
  const skinNote = document.getElementById("skinToneNote");
  if (skinNote && skinBtn?.dataset.label) skinNote.textContent = skinBtn.dataset.label;

  const hairBtn = document.querySelector(`[data-choice="hairColor"] button[data-value="${state.hairColor}"]`);
  const hairNote = document.getElementById("hairColorNote");
  if (hairNote && hairBtn?.dataset.label) hairNote.textContent = hairBtn.dataset.label;

  const hairWrap = document.getElementById("hairColorWrap");
  if (hairWrap) hairWrap.hidden = state.hairStyle === "none";
}

const ciCta = document.getElementById("ciCta");
if (ciCta) {
  ciCta.addEventListener("click", () => {
    const appEl = document.getElementById("app");
    if (appEl) appEl.scrollIntoView({ behavior: "smooth" });
  });
}

function setActiveInGroup(group, active) {
  group.querySelectorAll("button").forEach((b) => {
    const on = b === active || b.dataset.value === active;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

document.querySelectorAll("[data-choice]").forEach((group) => {
  const key = group.dataset.choice;
  group.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const changed = state[key] !== btn.dataset.value;
    state[key] = btn.dataset.value;
    setActiveInGroup(group, btn);
    if (key === "sex" && changed) {
      updateHairStyleLabels(state.sex);
      state.selections = emptySelections();
      activeCategoryIndex = 0;
      if (PRODUCTS) initCategoryTabs();
    }
    syncSubtleNotes();
    renderAll();
  });
});

// initialize active states cleanly (module scripts are deferred, so DOM is ready)
updateHairStyleLabels(state.sex);
document.querySelectorAll("[data-choice]").forEach((group) => {
  setActiveInGroup(group, String(state[group.dataset.choice]));
});
syncSubtleNotes();

/* ---------- screen navigation ---------- */

function goToScreen(n) {
  activeScreen = n;
  document.querySelectorAll(".screen").forEach((s) => {
    s.hidden = Number(s.dataset.screen) !== n;
  });
  document.querySelectorAll(".step-dot").forEach((d) => {
    const on = Number(d.dataset.step) === n;
    d.classList.toggle("active", on);
    if (on) d.setAttribute("aria-current", "step");
    else d.removeAttribute("aria-current");
  });
  mountStageForActiveView();
  if (n === 2) renderFinalScreen();
  const active = document.querySelector(`.screen[data-screen="${n}"]`);
  if (active) {
    active.setAttribute("tabindex", "-1");
    active.focus({ preventScroll: true });
    const appEl = document.getElementById("app");
    if (appEl) appEl.scrollIntoView({ behavior: "instant" });
  }
}

document.getElementById("toOutfit").addEventListener("click", () => goToScreen(1));
document.getElementById("backToCreate").addEventListener("click", () => goToScreen(0));
document.getElementById("toFinal").addEventListener("click", () => goToScreen(2));
document.getElementById("editBtn").addEventListener("click", () => goToScreen(1));

/* ---------- category tabs + product cards ---------- */

const CATEGORY_ORDER = {
  female: ["top", "top-3eighth", "extra", "bag", "jewellery"],
  male: ["top", "bottom", "bag", "jewellery", "extra"],
};

function visibleCategories() {
  const order = CATEGORY_ORDER[state.sex] || [];
  return PRODUCTS.categories
    .filter((cat) => (cat.items[state.sex] || []).length > 0)
    .sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
}

function catItems(cat) {
  return cat.items[state.sex] || [];
}
function catBrand(cat) {
  return (cat.brands && cat.brands[state.sex]) || cat.brand || "";
}
function catLabel(cat) {
  return (cat.labels && cat.labels[state.sex]) || cat.label;
}

function initCategoryTabs() {
  const wrap = document.getElementById("categoryTabs");
  const cats = visibleCategories();
  if (activeCategoryIndex >= cats.length) activeCategoryIndex = 0;
  wrap.innerHTML = cats
    .map(
      (cat, i) =>
        `<button class="category-tab${i === activeCategoryIndex ? " active" : ""}" data-index="${i}" aria-pressed="${i === activeCategoryIndex}">
          ${catLabel(cat)}<span class="brand-tag">${catBrand(cat)}</span>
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

function catSlot(cat) {
  return cat.slot || cat.id;
}

function isSelected(cat, item) {
  const sel = state.selections[catSlot(cat)];
  return cat.multi ? sel.some((s) => s.id === item.id) : sel?.id === item.id;
}

function renderCardGrid() {
  const cats = visibleCategories();
  const cat = cats[activeCategoryIndex] || cats[0];
  const grid = document.getElementById("cardGrid");
  const items = catItems(cat);

  const hint = document.getElementById("catHint");
  if (cat.multi) {
    hint.textContent = "Select multiple pieces — earrings, necklaces, cuffs & brooches layer together in 3D.";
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
      const slot = catSlot(cat);
      if (cat.multi) {
        const arr = state.selections[slot];
        const idx = arr.findIndex((s) => s.id === item.id);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(item);
      } else {
        state.selections[slot] = state.selections[slot]?.id === item.id ? null : item;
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

/* ---------- final lookbook spec sheet ---------- */

function skuListHtml(items) {
  if (!items.length) {
    return `<li class="sku-item is-empty">No pieces selected yet — return to the Fitting Room to curate your edit.</li>`;
  }
  return items
    .map(
      (item) => `
        <li class="sku-item">
          <img src="${item.image}" alt="${item.name}">
          <div class="sku-info">
            <div class="sku-brand">${item.brand || ""}${item.material ? ` · ${item.material}` : ""}</div>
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

/* ---------- showcase (what a shared lookbook link opens on) ---------- */

function renderShowcase() {
  mountStageForActiveView();
  avatar3D.updateAvatar(state);
  const chosen = selectedItems();
  document.getElementById("showcaseSkuList").innerHTML = skuListHtml(chosen);
  const total = chosen.reduce((sum, i) => sum + i.price, 0);
  document.getElementById("showcaseTotal").textContent = "SGD $" + formatPrice(total);
  document.getElementById("showcaseCartBtn").hidden = chosen.length === 0;
  updateCartLinks();
}

function enterShowcaseMode() {
  isShowcase = true;
  const ci = document.getElementById("campaign-intro");
  if (ci) ci.hidden = true;
  document.getElementById("app").hidden = true;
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

/* ---------- share flow (DORS × LNY editorial tear-sheet PNG) ---------- */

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
  p.set("sk", state.skinTone);
  p.set("hs", state.hairStyle);
  p.set("hc", state.hairColor);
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
  if (p.has("sex")) {
    const s = p.get("sex");
    if (s === "female" || s === "male") state.sex = s;
  }
  if (p.has("sk")) {
    const sk = p.get("sk");
    if (VALID_HEX_RE.test(sk)) state.skinTone = sk.toLowerCase();
  }
  if (p.has("hs")) {
    const hs = p.get("hs");
    if (VALID_HAIR_STYLES.includes(hs)) state.hairStyle = hs;
  }
  if (p.has("hc")) {
    const hc = p.get("hc");
    if (VALID_HEX_RE.test(hc)) state.hairColor = hc.toLowerCase();
  }
  if (!PRODUCTS) return;
  PRODUCTS.categories.forEach((cat) => {
    const slot = catSlot(cat);
    const pool = (cat.items[state.sex] || []).concat(cat.items.female, cat.items.male);
    const lookup = (id) => pool.find((i) => i.id === id);
    if (cat.multi) {
      const items = p.getAll(slot).map(lookup).filter(Boolean);
      if (items.length) state.selections[slot] = items;
      return;
    }
    const id = p.get(slot);
    if (id) {
      const found = lookup(id);
      if (found) state.selections[slot] = found;
    }
  });
}

let currentShareImgUrl = null;

function openShareSheet() {
  sheetBackdrop.hidden = false;
  shareStatus.classList.remove("is-success");
  shareStatus.textContent = "Composing lookbook tear-sheet…";
  try {
    currentShareImgUrl = avatar3D.captureSnapshotDataUrl(state);
    document.getElementById("sharePreviewImg").src = currentShareImgUrl;
    shareStatus.textContent = "";
    if (navigator.share) {
      document.getElementById("nativeShareBtn").hidden = false;
    }
  } catch (err) {
    shareStatus.textContent = "Couldn't render a lookbook tear-sheet on this device.";
    console.error(err);
  }
}

document.getElementById("copyLinkBtn").addEventListener("click", async () => {
  const url = shareUrl();
  try {
    await navigator.clipboard.writeText(url);
    shareStatus.textContent = "Lookbook link copied!";
    shareStatus.classList.add("is-success");
  } catch {
    shareStatus.classList.remove("is-success");
    shareStatus.textContent = url;
  }
});

document.getElementById("downloadImgBtn").addEventListener("click", async () => {
  if (!currentShareImgUrl) return;
  const filename = "dors-past-forward-lny-lookbook.png";
  try {
    // Convert the PNG data URL into a real Blob so every browser saves it as a proper .png file
    const blob = await (await fetch(currentShareImgUrl)).blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    shareStatus.textContent = "Lookbook PNG saved.";
    shareStatus.classList.add("is-success");
  } catch {
    // Fallback: open the PNG in a new tab so it can be long-pressed / right-clicked to save
    window.open(currentShareImgUrl, "_blank", "noopener");
  }
});

document.getElementById("nativeShareBtn").addEventListener("click", async () => {
  try {
    await navigator.share({
      title: "Past Forward LNY Lookbook — Design Orchard",
      text: "Explore my Lunar New Year edit from Design Orchard (DORS).",
      url: shareUrl(),
    });
  } catch {
    /* user cancelled share sheet */
  }
});

function reflectStateInCreateScreenUI() {
  updateHairStyleLabels(state.sex);
  document.querySelectorAll("[data-choice]").forEach((group) => {
    setActiveInGroup(group, String(state[group.dataset.choice]));
  });
  syncSubtleNotes();
}
