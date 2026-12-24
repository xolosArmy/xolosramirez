import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = (file) => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const tv = read("js/xolos-tv-latest.js");
const main = read("js/main.js");
const eventPattern = /^xr_tv_(banner_click|facade_play|watch_external|channel_cta|assisted_intent)$/;
const languages = { es: "xolos-disponibles.html", en: "en/available-xolos.html" };

// Run both production scripts against the actual CTA attributes, without navigating or sending hits.
class Element {
  constructor(tagName, attrs = {}) {
    this.tagName = tagName.toUpperCase();
    this.attrs = attrs;
    this.dataset = {};
    this.listeners = {};
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith("data-")) this.dataset[key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
    }
  }
  getAttribute(key) { return this.attrs[key] ?? null; }
  setAttribute(key, value) { this.attrs[key] = value; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  closest(selector) {
    if (selector === "a[href]" && this.tagName === "A" && this.attrs.href) return this;
    if (selector === '[data-lead-type="generate_lead"]' && this.dataset.leadType === "generate_lead") return this;
    if (selector === ".xr-tv-stage" && this.stage) return this.stage;
    return this.parentNode?.closest(selector) ?? null;
  }
}

function setup(lang, { withTv = true, blocked = false, storage = new Map() } = {}) {
  const html = read(languages[lang]).replace(/<!--[\s\S]*?-->/g, "");
  const elements = [...html.matchAll(/<(a|button)\b([^>]*)>/g)].map(([, tag, attrs]) =>
    new Element(tag, Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)]
      .map(([, key, value]) => [key, value.replaceAll("&amp;", "&")]))));
  const find = (selector) => elements.filter(el => {
    if (selector === ".xr-tv-facade") return el.attrs.class === "xr-tv-facade";
    return el.dataset.gtm && selector === '[data-gtm="' + el.dataset.gtm + '"]';
  });
  const facade = find(".xr-tv-facade")[0];
  facade.stage = new Element("div");
  facade.stage.replaceChild = (child) => { child.parentNode = facade.stage; };
  const doc = Object.assign(new Element("document"), {
    documentElement: { lang }, readyState: "complete", baseURI: "https://xolosramirez.com/" + languages[lang],
    createElement: (tag) => new Element(tag), getElementById: () => null,
    querySelectorAll: find, querySelector: (selector) => find(selector)[0] ?? null
  });
  let now = 10000;
  const gtag = [];
  const win = {
    location: new URL(doc.baseURI), dataLayer: [{ event: "gtm.js" }],
    gtag: (...args) => gtag.push(args),
    get sessionStorage() {
      if (blocked) throw new Error("Storage disabled");
      return { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) };
    }
  };
  const context = vm.createContext({
    window: win, document: doc, Element, HTMLFormElement: class {}, URL,
    Date: class extends Date { static now() { return now; } }
  });
  const loadTv = () => vm.runInContext(tv, context);
  vm.runInContext(main, context);
  if (withTv) loadTv();
  function click(link, nested = false) {
    const target = nested ? Object.assign(new Element("span"), { parentNode: link }) : link;
    for (const currentTarget of [link, doc]) {
      for (const handler of currentTarget.listeners.click || []) handler({ target, currentTarget });
    }
  }
  return {
    html, elements, win, gtag, storage, click, facade, loadTv, advance(ms) { now += ms; },
    watch: find('[data-gtm="xolos-tv-watch"]'), banner: find('[data-gtm="xolos-tv-banner"]')[0],
    channel: find('[data-gtm="xolos-tv-channel-cta"]')[0],
    byCta: (cta, place) => elements.filter(el => el.dataset.cta === cta && el.dataset.ctaLocation === place),
    tvEvents: () => win.dataLayer.filter(e => e.event?.startsWith("xr_tv_")),
    intents: () => win.dataLayer.filter(e => e.event === "xr_tv_assisted_intent")
  };
}

for (const lang of Object.keys(languages)) {
  test(lang + " | GTM receives one message per TV interaction even with gtag and repeated initialization", () => {
    const f = setup(lang);
    assert.match(f.html, /'dataLayer','GTM-MGTMWN7T'/);
    assert.equal((f.html.match(/src="\/js\/xolos-tv-latest\.js\b/g) || []).length, 1);
    f.loadTv();
    const floating = f.byCta("whatsapp", "floating")[0];
    f.click(floating, true);
    f.click(f.banner);
    f.click(f.channel);
    f.click(floating);
    assert.equal(f.intents().length, 0, "The strip and channel are not evidence of an episode");
    f.click(f.facade);
    f.click(floating, true);
    f.click(f.watch[1]);
    f.click(floating);
    f.click(f.channel);
    const events = f.tvEvents();
    assert.deepEqual(events.map(e => e.event), [
      "xr_tv_banner_click", "xr_tv_channel_cta", "xr_tv_facade_play", "xr_tv_assisted_intent",
      "xr_tv_watch_external", "xr_tv_assisted_intent", "xr_tv_channel_cta"
    ]);
    for (const e of events) {
      assert.match(e.event, eventPattern);
      assert.equal(e.page_lang, lang);
      assert.ok(e.event.length <= 40);
    }
    assert.deepEqual(f.intents().map(e => e.last_video_id), [f.facade.dataset.videoId, f.watch[1].dataset.videoId]);
    const model = {};
    for (const event of events) {
      Object.assign(model, event);
      if (event.event === "xr_tv_assisted_intent") {
        for (const field of ["video_id", "tv_program", "origin", "tv_slot", "aspect_ratio"]) assert.equal(model[field], undefined);
      }
    }
    assert.equal(model.last_video_id, undefined);
    assert.equal(model.target_channel, undefined);
    assert.equal(model.tv_cta_location, undefined);
    assert.deepEqual(f.gtag, []);
  });

  test(lang + " | direct CTAs add one anonymous TV assist while keeping every original lead and reset", () => {
    function exercise(withTv) {
      const f = setup(lang, { withTv });
      if (withTv) f.click(f.watch[0]);
      const expected = [];
      for (const [cta, place, count] of [
        ["whatsapp", "profile_card", 11], ["whatsapp", "floating", 1],
        ["email", "profile_card", 11], ["email", "inline", 1], ["email", "footer", 1],
        ["video_call", "inline", 1]
      ]) {
        const links = f.byCta(cta, place);
        assert.equal(links.length, count);
        for (const el of links) {
          f.click(el, true);
          f.click(el);
          expected.push({
            event: "xr_tv_assisted_intent", page_lang: lang, last_video_id: f.watch[0].dataset.videoId,
            target_channel: cta, tv_cta_location: place
          });
        }
      }
      if (withTv) assert.deepEqual(JSON.parse(JSON.stringify(f.intents())), expected);
      assert.deepEqual(f.gtag, []);
      // Preserve undefined resets and compare the complete messages across VM boundaries.
      return f.win.dataLayer.filter(e => !e.event?.startsWith("xr_tv_")).map(e => ({ ...e }));
    }
    const original = exercise(false);
    assert.equal(original.filter(e => e.event === "xolos_generate_lead").length, 26);
    assert.equal(original.filter(e => e.event === "qualified_contact_intent").length, 25);
    assert.deepEqual(exercise(true), original);
  });
}

test("assists survive a same-tab ES to EN navigation, reject misleading URLs and expire the double-click guard", () => {
  const first = setup("es");
  first.click(first.watch[2]);
  const f = setup("en", { storage: first.storage });
  const form = f.elements.find(el => el.dataset.funnelStep === "contact");
  f.click(form);
  f.advance(1499);
  f.click(form);
  assert.equal(f.intents().length, 1);
  f.advance(1);
  f.click(form);
  for (const href of ["https://meet.google.com/abc", "https://api.whatsapp.com/send?phone=123",
    "https://web.whatsapp.com/send", "whatsapp://send?text=private", "MAILTO:private@example.com?body=meet.google.com"]) {
    f.click(new Element("a", { href, "data-funnel-step": "contact", "data-cta-location": "private@example.com" }));
  }
  for (const href of ["https://wa.me.example.com/", "https://example.org/?next=calendar.app.google", "#foo",
    "https://example.org/wa.me", "tel:123", "https://meet.google.com@example.org/"]) {
    f.click(new Element("a", { href }));
  }
  assert.deepEqual(f.intents().map(e => e.target_channel),
    ["contact_form", "contact_form", "video_call", "whatsapp", "whatsapp", "whatsapp", "email"]);
  assert.doesNotMatch(JSON.stringify(f.intents()), /@|body|https?:|phone|private|mailto|wa\.me/);
});

test("missing, blocked or invalid session storage never invents assisted contacts or prevents TV events", () => {
  const f = setup("es", { blocked: true });
  f.click(f.facade);
  f.click(f.watch[0]);
  f.click(f.byCta("whatsapp", "floating")[0]);
  assert.deepEqual(f.tvEvents().map(e => e.event), ["xr_tv_facade_play", "xr_tv_watch_external"]);
  const g = setup("en");
  g.storage.set("xr_tv_last_video", g.facade.dataset.videoId);
  g.click(g.byCta("email", "inline")[0]);
  g.storage.set("xr_tv_engaged", "1");
  g.storage.set("xr_tv_last_video", "private@example.com");
  g.click(g.byCta("email", "inline")[0]);
  assert.equal(g.intents().length, 0);
});

test("GTM queue starts when missing and a failed push is never replayed via gtag", () => {
  const f = setup("en");
  delete f.win.dataLayer;
  f.click(f.banner);
  assert.equal(f.win.dataLayer[0].event, "xr_tv_banner_click");
  f.win.dataLayer.push = () => { throw new Error("transport blocked"); };
  assert.doesNotThrow(() => f.click(f.facade));
  assert.equal(f.facade.stage.getAttribute("data-loaded"), "true");
  assert.deepEqual(f.gtag, []);
});

test("invalid or unwritable new video never receives credit for the previous episode", () => {
  for (const failure of ["invalid", "read-only"]) {
    const f = setup("en");
    f.click(f.watch[0]);
    if (failure === "invalid") f.watch[1].setAttribute("data-video-id", "private@example.com");
    else f.storage.set = f.storage.delete = () => { throw new Error("read-only"); };
    f.click(f.watch[1]);
    f.click(f.byCta("whatsapp", "floating")[0]);
    assert.equal(f.intents().length, 0);
    assert.doesNotMatch(JSON.stringify(f.tvEvents()), /private@example/);
    if (failure === "invalid") {
      f.click(f.watch[2]);
      f.click(f.byCta("whatsapp", "floating")[0]);
      assert.equal(f.intents()[0].last_video_id, f.watch[2].dataset.videoId);
    }
  }
});
