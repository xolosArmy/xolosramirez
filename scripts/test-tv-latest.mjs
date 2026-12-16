import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data/tv-latest.json"), "utf8"));
const esHtml = fs.readFileSync(path.join(ROOT, "xolos-disponibles.html"), "utf8");
const enHtml = fs.readFileSync(path.join(ROOT, "en/available-xolos.html"), "utf8");
const cssText = fs.readFileSync(path.join(ROOT, "css/xolos-tv-latest.css"), "utf8");
const tvModule = require(path.join(ROOT, "js/xolos-tv-latest.js"));

function stripComments(html) {
  return html.replace(/<!--[\s\S]*?-->/g, "");
}

test("data/tv-latest.json contiene 3 estrenos válidos con pósters locales WebP", () => {
  assert.equal(data.items.length, 3);
  assert.deepEqual(
    data.items.map((i) => i.slot),
    ["featured", "recent_2", "recent_3"]
  );
  const uuids = new Set(data.items.map((i) => i.short_uuid));
  assert.equal(uuids.size, 3);

  for (const it of data.items) {
    assert.match(it.short_uuid, /^[A-Za-z0-9]{22}$/);
    const posterFile = path.join(ROOT, it.poster.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(posterFile), `Falta póster local: ${it.poster.src}`);
    assert.ok(it.poster.width > 0 && it.poster.height > 0);
    assert.ok(it.es.title && it.en.title);
  }
});

test("ES/EN colocan Disponibles -> Xolos Ramírez TV -> Reservados, sin bloque duplicado y sin iframes en el bloque TV", () => {
  assert.match(cssText, /\.xr-tv-stage--9x16\s*\{[^}]*max-width:\s*258\.75px;[^}]*max-height:\s*460px;/s);

  for (const [label, rawHtml, secId] of [
    ["ES", esHtml, "xolos-tv-recientes"],
    ["EN", enHtml, "xolos-tv-latest"],
  ]) {
    const clean = stripComments(rawHtml);

    // 1. Retiro del bloque antiguo duplicado sin falsos positivos con .live-show__video en historia y propósito
    assert.equal(
      /<section\b[^>]*\bclass="[^"]*\blive-show(?:\s|")/.test(clean),
      false,
      `${label}: aún existe sección <section class="live-show"> antigua`
    );
    assert.equal(/Último The Xolos Ramirez Show|Latest The Xolos Ramirez Show/.test(clean), false, `${label}: persiste título antiguo`);

    // 2. Presencia de franja superior y bloque principal
    assert.ok(clean.includes(`href="#${secId}"`), `${label}: falta ancla en franja superior`);
    const tvMatch = clean.match(new RegExp(`<section id="${secId}"[\\s\\S]*?<\\/section>`));
    assert.ok(tvMatch, `${label}: falta sección #${secId}`);
    const tvBlock = tvMatch[0];

    // 3. 0 iframes iniciales y exactamente 3 fachadas PeerTube en el bloque TV
    assert.equal((tvBlock.match(/<iframe\b/gi) || []).length, 0, `${label}: el bloque TV no debe contener iframes iniciales`);
    assert.equal((tvBlock.match(/class="xr-tv-facade"/g) || []).length, 3, `${label}: deben existir 3 botones facade`);
    assert.equal(/autoplay=1/i.test(tvBlock), false, `${label}: cero autoplay=1 inicial`);

    // 4. Orden estricto: 5 disponibles ANTES del bloque TV y 7 reservados DESPUÉS (Tonatiuh sigue comentado)
    const tvPos = clean.indexOf(`id="${secId}"`);
    const cardRe = /<article\b[^>]*data-profile-card="([^"]+)"[^>]*data-profile-status="([^"]+)"[^>]*>/g;
    const cards = [...clean.matchAll(cardRe)];
    assert.equal(cards.length, 12, `${label}: deben permanecer visibles los 12 perfiles`);
    assert.equal(clean.includes("Tonatiuh Ramírez"), false, `${label}: Tonatiuh debe permanecer comentado`);

    const avail = cards.filter((m) => m[2] !== "reserved");
    const res = cards.filter((m) => m[2] === "reserved");
    assert.equal(avail.length, 5, `${label}: deben existir 5 perfiles disponibles`);
    assert.equal(res.length, 7, `${label}: deben existir 7 perfiles reservados`);

    for (const m of avail) {
      assert.ok(m.index < tvPos, `${label}: disponible '${m[1]}' debe aparecer ANTES del bloque TV`);
    }
    for (const m of res) {
      assert.ok(m.index > tvPos, `${label}: reservado '${m[1]}' debe aparecer DESPUÉS del bloque TV`);
    }
  }
});

test("js/xolos-tv-latest.js valida URLs PeerTube, inyecta iframe seguro, mantiene reproducción exclusiva y emite dataLayer limpio", () => {
  const makeEl = (tag) => {
    const attrs = {};
    return {
      tagName: tag.toUpperCase(),
      attrs,
      children: [],
      parentNode: null,
      hidden: false,
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      replaceChild(n, o) {
        const i = this.children.indexOf(o);
        if (i >= 0) {
          this.children[i] = n;
          n.parentNode = this;
          o.parentNode = null;
        }
      },
    };
  };

  const fakeDoc = {
    documentElement: { lang: "es" },
    createElement: (t) => makeEl(t),
  };
  const storage = new Map();
  const fakeWin = {
    dataLayer: [],
    sessionStorage: {
      setItem: (k, v) => storage.set(k, v),
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    },
  };

  // Rechazo estricto de URLs no autorizadas
  for (const bad of [
    "https://www.youtube.com/embed/abc12345678",
    "http://video.xolosramirez.com/videos/embed/bmNqXNMST3iLXz1KxP2Uey",
    "https://evil.example/videos/embed/bmNqXNMST3iLXz1KxP2Uey",
    "https://video.xolosramirez.com/videos/embed/../../secret",
  ]) {
    const st = makeEl("div");
    const bt = makeEl("button");
    bt.setAttribute("data-embed-url", bad);
    bt.parentNode = st;
    st.children.push(bt);
    assert.equal(tvModule.activateFacade(bt, fakeDoc, fakeWin, { activeStage: null }), null);
  }

  // Activación válida + reproducción exclusiva entre dos tarjetas
  const state = { activeStage: null };
  const st1 = makeEl("div");
  const bt1 = makeEl("button");
  bt1.setAttribute("data-embed-url", "https://video.xolosramirez.com/videos/embed/bmNqXNMST3iLXz1KxP2Uey");
  bt1.setAttribute("data-video-id", "bmNqXNMST3iLXz1KxP2Uey");
  bt1.setAttribute("data-video-title", "Iztak Ramírez");
  bt1.setAttribute("data-tv-slot", "featured");
  bt1.setAttribute("data-tv-program", "Café con Xolos Ramírez");
  bt1.setAttribute("data-aspect-ratio", "16:9");
  bt1.parentNode = st1;
  st1.children.push(bt1);

  const iframe1 = tvModule.activateFacade(bt1, fakeDoc, fakeWin, state);
  assert.ok(iframe1);
  assert.equal(iframe1.src, "https://video.xolosramirez.com/videos/embed/bmNqXNMST3iLXz1KxP2Uey?autoplay=1&title=0&warningTitle=0");
  assert.equal(iframe1.attrs.allow, "autoplay; fullscreen");
  assert.equal(iframe1.attrs.sandbox, "allow-same-origin allow-scripts allow-popups allow-forms");
  assert.equal(iframe1.attrs.referrerpolicy, "strict-origin-when-cross-origin");
  assert.equal(storage.get("xr_tv_engaged"), "1");
  assert.equal(storage.get("xr_tv_last_video"), "bmNqXNMST3iLXz1KxP2Uey");

  const st2 = makeEl("div");
  const bt2 = makeEl("button");
  bt2.setAttribute("data-embed-url", "https://video.xolosramirez.com/videos/embed/uKWL9YFFJnsbd3nT8PLcod");
  bt2.setAttribute("data-video-id", "uKWL9YFFJnsbd3nT8PLcod");
  bt2.setAttribute("data-video-title", "Atlixco Ramírez");
  bt2.setAttribute("data-tv-slot", "recent_2");
  bt2.setAttribute("data-tv-program", "Tacto Ancestral");
  bt2.parentNode = st2;
  st2.children.push(bt2);

  const iframe2 = tvModule.activateFacade(bt2, fakeDoc, fakeWin, state);
  assert.ok(iframe2);
  assert.equal(st1.getAttribute("data-loaded"), "false", "Activar un segundo video debe restaurar la fachada del primero");
  assert.equal(st1.children[0], bt1);
  assert.equal(fakeWin.dataLayer.length, 2);
  assert.equal(fakeWin.dataLayer[0].event, "xr_tv_facade_play");
  assert.equal(fakeWin.dataLayer[1].video_id, "uKWL9YFFJnsbd3nT8PLcod");
});

test("navegación a #perfil desde filtro Reservados revela el grupo padre y ejecuta scrollIntoView", () => {
  const makeEl = (tag) => {
    const attrs = {};
    return {
      tagName: tag.toUpperCase(),
      attrs,
      hidden: false,
      scrolled: 0,
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      scrollIntoView() { this.scrolled += 1; },
    };
  };

  const availGroup = makeEl("div");
  const resGroup = makeEl("div");
  const flow = makeEl("div");
  flow.querySelector = (sel) => (sel.includes("available") ? availGroup : sel.includes("reserved") ? resGroup : null);

  const iztacCard = makeEl("article");
  iztacCard.closest = (sel) => (sel === "[data-xr-group]" ? availGroup : null);

  let activeFilter = "reserved";
  const fakeBtn = { getAttribute: () => activeFilter };
  const doc = {
    querySelector: (sel) => {
      if (sel === "[data-xr-catalog-flow]") return flow;
      if (sel.includes("aria-pressed")) return fakeBtn;
      return null;
    },
    getElementById: (id) => (id === "iztac" ? iztacCard : null),
  };

  // 1. Usuario selecciona Reservados -> grupo disponible queda oculto
  tvModule.syncCatalogFilter(doc, "reserved");
  assert.equal(availGroup.hidden, true);
  assert.equal(resGroup.hidden, false);

  // 2. Usuario navega a #iztac (aun si journey.js dejó aria-pressed="reserved" o lo cambió a "all")
  const res1 = tvModule.revealGroupForHash(doc, "#iztac", true);
  assert.equal(res1.wasGroupHidden, true);
  assert.equal(availGroup.hidden, false, "Debe revelar el grupo padre oculto");
  assert.equal(iztacCard.scrolled, 1, "Debe reintentar scrollIntoView después de revelar el grupo");

  // 3. Caso cuando journey.js ya actualizó aria-pressed a "all" durante hashchange
  tvModule.syncCatalogFilter(doc, "reserved");
  assert.equal(availGroup.hidden, true);
  activeFilter = "all";
  const res2 = tvModule.revealGroupForHash(doc, "#iztac", true);
  assert.equal(res2.wasGroupHidden, true);
  assert.equal(availGroup.hidden, false);
  assert.equal(flow.getAttribute("data-active-filter"), "all");
  assert.equal(iztacCard.scrolled, 2);
});
