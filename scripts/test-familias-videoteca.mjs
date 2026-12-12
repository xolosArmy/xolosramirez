import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const WT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const catalog = JSON.parse(fs.readFileSync(path.join(WT, "data/familias_catalog.json"), "utf8"));
const fixture = JSON.parse(fs.readFileSync(path.join(WT, "data/peertube_familias_fixture.json"), "utf8"));
const esHtml = fs.readFileSync(path.join(WT, "testimonios.html"), "utf8");
const enHtml = fs.readFileSync(path.join(WT, "en/families.html"), "utf8");
const cssText = fs.readFileSync(path.join(WT, "css/familias-videoteca.css"), "utf8");
const genText = fs.readFileSync(path.join(WT, "scripts/generate-familias.py"), "utf8");
const sitemap = fs.readFileSync(path.join(WT, "sitemap.xml"), "utf8");
const videoteca = require(path.join(WT, "js/familias-videoteca.js"));

test("O2.1 — Integridad, unicidad y clasificación quote vs summary de los 33 activos", () => {
  assert.equal(catalog.items.length, 33);
  assert.equal(catalog.counts.total, 33);
  assert.equal(catalog.counts.peertube, 33);
  assert.equal(catalog.counts.youtube, 0);
  assert.equal(catalog.counts.es, 24);
  assert.equal(catalog.counts.en, 9);

  const ids = new Set(catalog.items.map((i) => i.editorial_id));
  const anchors = new Set(catalog.items.map((i) => i.anchor_id));
  const shortUuids = new Set(catalog.items.map((i) => i.provider.peertube.short_uuid));
  const uuids = new Set(catalog.items.map((i) => i.provider.peertube.uuid));
  assert.equal(ids.size, 33);
  assert.equal(anchors.size, 33);
  assert.equal(shortUuids.size, 33);
  assert.equal(uuids.size, 33);

  assert.equal(catalog.items.filter((i) => i.text_type === "quote").length, 17);
  assert.equal(catalog.items.filter((i) => i.text_type === "summary").length, 16);
});

test("O2.2 — Portabilidad: fixture público autocontenido (y cruce opcional XR_TV_PIPELINE_DIR)", () => {
  assert.equal(fixture.total, 33);
  assert.equal(fixture.records.length, 33);
  const byId = new Map(fixture.records.map((r) => [r.editorial_id, r]));

  for (const it of catalog.items) {
    assert.equal(it.provider.active, "peertube");
    assert.equal(it.provider.youtube, null);
    assert.equal(typeof it.location.es, "string");
    assert.equal(typeof it.location.en, "string");

    const ref = byId.get(it.editorial_id);
    assert.ok(ref, `Falta fixture público para ${it.editorial_id}`);
    const pt = it.provider.peertube;
    assert.equal(pt.channel_id, 2);
    assert.equal(pt.uuid, ref.uuid);
    assert.equal(pt.short_uuid, ref.short_uuid);
    assert.equal(pt.watch_url, `https://video.xolosramirez.com/w/${ref.short_uuid}`);
    assert.equal(pt.embed_url, `https://video.xolosramirez.com/videos/embed/${ref.short_uuid}`);
    assert.equal(it.orientation, ref.orientation);
    assert.equal(it.aspect_ratio, ref.aspect_ratio);
  }

  const pipeDir = process.env.XR_TV_PIPELINE_DIR;
  if (pipeDir) {
    const regPath = path.join(pipeDir, "state_individual/registro_ingestas_individuales.json");
    const regInd = JSON.parse(fs.readFileSync(regPath, "utf8"));
    const pepe = regInd.records.find((r) => r.editorial_id === "fam-pepe-ramirez");
    const pepeCat = catalog.items.find((i) => i.editorial_id === "fam-pepe-ramirez");
    assert.ok(pepe && pepeCat);
    assert.equal(pepeCat.provider.peertube.uuid, pepe.uuid);
    assert.equal(pepeCat.provider.peertube.short_uuid, pepe.short_uuid);
  }
});

test("O2.3 — Paridad ES/EN, SEO, etiquetas lingüísticas, proporción 9:16 y generador sin git HEAD", () => {
  assert.equal(/git\s+show\s+HEAD|subprocess/.test(genText), false, "Generador no debe depender de git/HEAD");
  assert.match(cssText, /\.video-stage--vertical\s*\{[^}]*max-width:\s*258\.75px;[^}]*max-height:\s*460px;/s);

  assert.match(esHtml, /<link rel="canonical" href="https:\/\/xolosramirez\.com\/testimonios\.html"/);
  assert.match(esHtml, /hreflang="en" href="https:\/\/xolosramirez\.com\/en\/families\.html"/);
  assert.match(enHtml, /<link rel="canonical" href="https:\/\/xolosramirez\.com\/en\/families\.html"/);
  assert.match(enHtml, /hreflang="es-MX" href="https:\/\/xolosramirez\.com\/testimonios\.html"/);
  assert.match(sitemap, /https:\/\/xolosramirez\.com\/testimonios\.html/);
  assert.match(sitemap, /https:\/\/xolosramirez\.com\/en\/families\.html/);

  assert.equal(/hreflang="es"/.test(enHtml), false, "EN debe usar hreflang='es-MX' consistente");
  assert.equal(/EE\.\s*UU\.|República Dominicana/.test(enHtml), false, "EN no debe contener ubicaciones en español");

  for (const id of ["contenido-principal", "historias-reales", "carmen-ameyalli-sesasi", "pepe-ramirez-venezuela", "delivery-stories-link"]) {
    assert.ok(esHtml.includes(`id="${id}"`), `Falta ancla #${id} en ES`);
  }
  assert.equal((esHtml.match(/class="familias-card"/g) || []).length, 33);
  assert.equal((enHtml.match(/class="familias-card"/g) || []).length, 33);
  assert.equal((esHtml.match(/class="familias-card__quotes"/g) || []).length, 17);
  assert.equal((esHtml.match(/class="familias-card__summary"/g) || []).length, 16);
  assert.equal((enHtml.match(/class="familias-card__quotes"/g) || []).length, 17);
  assert.equal((enHtml.match(/class="familias-card__summary"/g) || []).length, 16);
});

test("O2.4 — Cero iframes audiovisuales iniciales, cero YouTube residual y pósters locales", () => {
  for (const [label, doc] of [["ES", esHtml], ["EN", enHtml]]) {
    const iframes = doc.match(/<iframe\b[^>]*>/gi) || [];
    assert.equal(iframes.length, 1, `${label}: solo debe existir el iframe noscript de GTM`);
    assert.match(iframes[0], /googletagmanager\.com\/ns\.html\?id=GTM-MGTMWN7T/);
    assert.equal(/autoplay=1/i.test(doc), false, `${label}: no debe existir autoplay=1 inicial`);
    assert.equal(/youtube(?:-nocookie)?\.com\/(?:embed|watch|shorts)|youtu\.be\//i.test(doc), false, `${label}: cero videos/embeds de YouTube`);
    assert.ok(doc.includes("video-stage--vertical"), `${label}: falta contenedor 9:16 para Pepe`);
    assert.equal((doc.match(/class="video-facade__trigger"/g) || []).length, 33);
    assert.equal((doc.match(/aria-label="(?:Reproducir|Play) video:/g) || []).length, 33);
    assert.ok(doc.includes("GTM-MGTMWN7T") && doc.includes('data-gtm="xolos-tv-nav"'));
  }
  for (const it of catalog.items) {
    const pFile = path.join(WT, it.poster.src.replace(/^\//, ""));
    assert.ok(fs.existsSync(pFile), `Falta póster local ${it.poster.src}`);
    assert.ok(it.poster.width > 0 && it.poster.height > 0);
  }
});

test("O2.5 — Interacción click-to-play, validación estricta de URL PeerTube, sandbox e idempotencia", () => {
  const makeEl = (tag) => {
    const attrs = {};
    return {
      tagName: tag.toUpperCase(),
      attrs,
      children: [],
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      replaceChild(n, o) {
        const i = this.children.indexOf(o);
        if (i >= 0) this.children[i] = n;
      },
    };
  };
  const fakeDoc = { createElement: (t) => makeEl(t) };

  for (const badUrl of [
    "https://www.youtube.com/embed/o3tioapUTg8",
    "http://video.xolosramirez.com/videos/embed/mpkPJvSn5NXXQfYtpBW399",
    "https://evil.example/videos/embed/mpkPJvSn5NXXQfYtpBW399",
    "https://video.xolosramirez.com/videos/embed/../../etc/passwd",
  ]) {
    const badStage = makeEl("div");
    const badBtn = makeEl("button");
    badBtn.setAttribute("data-provider", "peertube");
    badBtn.setAttribute("data-embed-url", badUrl);
    badBtn.parentNode = badStage;
    badStage.children.push(badBtn);
    assert.equal(videoteca.activateFacade(badBtn, fakeDoc), null, `Debe rechazar URL inválida: ${badUrl}`);
    assert.equal(badStage.getAttribute("data-loaded"), null);
  }

  const stagePt = makeEl("div");
  const btnPt = makeEl("button");
  btnPt.setAttribute("data-provider", "peertube");
  btnPt.setAttribute("data-embed-url", "https://video.xolosramirez.com/videos/embed/mpkPJvSn5NXXQfYtpBW399");
  btnPt.setAttribute("data-video-title", "Pepe Ramírez en Venezuela");
  btnPt.parentNode = stagePt;
  stagePt.children.push(btnPt);

  const iframePt = videoteca.activateFacade(btnPt, fakeDoc);
  assert.ok(iframePt);
  assert.equal(iframePt.src, "https://video.xolosramirez.com/videos/embed/mpkPJvSn5NXXQfYtpBW399?autoplay=1&title=0&warningTitle=0");
  assert.equal(iframePt.attrs.sandbox, "allow-same-origin allow-scripts allow-popups allow-forms");
  assert.equal(iframePt.attrs.allow, "autoplay; fullscreen");
  assert.equal(videoteca.activateFacade(btnPt, fakeDoc), null, "Segunda activación debe ser idempotente");

  const cards = catalog.items.map((it) => ({
    hidden: false,
    getAttribute: (k) => (k === "data-lang" ? it.language : null),
  }));
  const statusEl = { textContent: "" };
  const fakeRoot = { querySelectorAll: () => cards, querySelector: () => statusEl };

  assert.equal(videoteca.applyFilter("es", fakeRoot), 24);
  assert.equal(statusEl.textContent, "24");
  assert.equal(videoteca.applyFilter("en", fakeRoot), 9);
  assert.equal(statusEl.textContent, "9");
  assert.equal(videoteca.applyFilter("all", fakeRoot), 33);
  assert.equal(statusEl.textContent, "33");
});
