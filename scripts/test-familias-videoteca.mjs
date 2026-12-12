import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const WT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PIPE = "/home/xolosarmy/xolos-ramirez-tv-pipeline";

const catalog = JSON.parse(fs.readFileSync(path.join(WT, "data/familias_catalog.json"), "utf8"));
const esHtml = fs.readFileSync(path.join(WT, "testimonios.html"), "utf8");
const enHtml = fs.readFileSync(path.join(WT, "en/families.html"), "utf8");
const sitemap = fs.readFileSync(path.join(WT, "sitemap.xml"), "utf8");
const videoteca = require(path.join(WT, "js/familias-videoteca.js"));

test("O2.1 — Integridad y unicidad de 33 activos soberanos (33 PeerTube + 0 YouTube)", () => {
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
});

test("O2.2 — Cadena documental y estructura PeerTube de los 33 activos", () => {
  const regInd = JSON.parse(fs.readFileSync(path.join(PIPE, "state_individual/registro_ingestas_individuales.json"), "utf8"));
  const pepe = regInd.records.find((r) => r.editorial_id === "fam-pepe-ramirez");

  for (const it of catalog.items) {
    assert.equal(it.provider.active, "peertube");
    assert.equal(it.provider.youtube, null);
    const pt = it.provider.peertube;
    assert.equal(pt.channel_id, 2);
    assert.match(pt.uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    assert.match(pt.short_uuid, /^[A-Za-z0-9]{22}$/);
    assert.equal(pt.watch_url, `https://video.xolosramirez.com/w/${pt.short_uuid}`);
    assert.equal(pt.embed_url, `https://video.xolosramirez.com/videos/embed/${pt.short_uuid}`);

    if (it.editorial_id === "fam-pepe-ramirez") {
      assert.equal(pt.uuid, pepe.uuid);
      assert.equal(pt.short_uuid, "mpkPJvSn5NXXQfYtpBW399");
      assert.equal(it.orientation, "vertical");
      assert.equal(it.aspect_ratio, "9:16");
    } else {
      assert.equal(it.orientation, "horizontal");
      assert.equal(it.aspect_ratio, "16:9");
    }
  }
});

test("O2.3 — Paridad ES/EN, SEO, canonical, hreflang, sitemap y anclas históricas", () => {
  assert.match(esHtml, /<link rel="canonical" href="https:\/\/xolosramirez\.com\/testimonios\.html"/);
  assert.match(esHtml, /hreflang="en" href="https:\/\/xolosramirez\.com\/en\/families\.html"/);
  assert.match(enHtml, /<link rel="canonical" href="https:\/\/xolosramirez\.com\/en\/families\.html"/);
  assert.match(enHtml, /hreflang="es-MX" href="https:\/\/xolosramirez\.com\/testimonios\.html"/);
  assert.match(sitemap, /https:\/\/xolosramirez\.com\/testimonios\.html/);
  assert.match(sitemap, /https:\/\/xolosramirez\.com\/en\/families\.html/);

  for (const id of ["contenido-principal", "historias-reales", "carmen-ameyalli-sesasi", "pepe-ramirez-venezuela", "delivery-stories-link"]) {
    assert.ok(esHtml.includes(`id="${id}"`), `Falta ancla #${id} en ES`);
  }
  assert.equal((esHtml.match(/class="familias-card"/g) || []).length, 33);
  assert.equal((enHtml.match(/class="familias-card"/g) || []).length, 33);
});

test("O2.4 — Cero iframes audiovisuales iniciales, cero embeds/videos YouTube residuales y pósters locales", () => {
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

test("O2.5 — Interacción click-to-play (activateFacade), sandbox, idempotencia y filtros por idioma", () => {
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
  assert.equal(iframePt.attrs.allow, "fullscreen");
  assert.equal(videoteca.activateFacade(btnPt, fakeDoc), null, "Segunda activación debe ser idempotente");

  const cards = catalog.items.map((it) => ({
    hidden: false,
    getAttribute: (k) => (k === "data-provider" ? it.provider.active : k === "data-lang" ? it.language : null),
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
