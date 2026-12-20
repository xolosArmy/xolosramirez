/* Módulo aislado para "Lo último en Xolos Ramírez TV" (fachada click-to-load PeerTube, filtros y GA4/GTM). */
(function () {
  "use strict";

  var PEERTUBE_EMBED_RE = /^https:\/\/video\.xolosramirez\.com\/videos\/embed\/(?:[A-Za-z0-9]{22}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\?[^#]*)?$/;
  var SESSION_ENGAGED_KEY = "xr_tv_engaged";
  var SESSION_LAST_VIDEO_KEY = "xr_tv_last_video";
  var VIDEO_ID_RE = /^(?:[A-Za-z0-9]{22}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
  var INTENT_DEDUP_MS = 1500;

  function isValidPeerTubeEmbedUrl(url) {
    return typeof url === "string" && PEERTUBE_EMBED_RE.test(url);
  }

  function getLang(doc) {
    var htmlLang = doc && doc.documentElement && doc.documentElement.lang ? doc.documentElement.lang : "es";
    return String(htmlLang).toLowerCase().indexOf("en") === 0 ? "en" : "es";
  }

  function pushDataLayer(win, payload) {
    if (!win) return;
    try {
      // El reenvío a GA4 corresponde a GTM. No duplicarlo con gtag aunque esté disponible.
      // Limpiar los campos opcionales en el mismo mensaje evita heredar el video anterior en GTM.
      win.dataLayer = win.dataLayer || [];
      win.dataLayer.push(Object.assign({
        video_id: undefined, tv_slot: undefined, tv_program: undefined,
        aspect_ratio: undefined, origin: undefined, last_video_id: undefined,
        target_channel: undefined, tv_cta_location: undefined
      }, payload));
    } catch (_) {
      // Un bloqueo de analítica no debe interrumpir el reproductor ni el enlace.
    }
  }

  function readVideoId(element) {
    var id = element.getAttribute("data-video-id");
    return VIDEO_ID_RE.test(id) ? id : "";
  }

  function markTvEngaged(win, videoId) {
    try {
      var storage = win.sessionStorage;
      if (videoId) {
        storage.setItem(SESSION_LAST_VIDEO_KEY, videoId);
        storage.setItem(SESSION_ENGAGED_KEY, "1");
        return true;
      }
    } catch (_) {
      /* El navegador puede bloquear el acceso o la escritura en sessionStorage. */
    }

    // Si falla el nuevo episodio, evitar atribuir el siguiente contacto al anterior.
    try {
      win.sessionStorage.removeItem(SESSION_ENGAGED_KEY);
      win.sessionStorage.removeItem(SESSION_LAST_VIDEO_KEY);
    } catch (_) {
      /* Sin acceso al almacenamiento, suspender la atribución en este documento. */
    }
    return false;
  }

  function getTvEngagement(win) {
    try {
      var storage = win.sessionStorage;
      if (storage.getItem(SESSION_ENGAGED_KEY) !== "1") return null;
      var videoId = storage.getItem(SESSION_LAST_VIDEO_KEY);
      return VIDEO_ID_RE.test(videoId) ? videoId : null;
    } catch (_) {
      return null;
    }
  }

  function contactChannel(link, baseURI) {
    var url;
    try {
      url = new URL(link.getAttribute("href"), baseURI);
    } catch (_) {
      return null;
    }
    if (url.protocol === "mailto:") return "email";
    if (url.protocol === "whatsapp:" && url.hostname === "send") return "whatsapp";
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(url.hostname)) return "whatsapp";
    if (["calendar.app.google", "meet.google.com"].includes(url.hostname)) return "video_call";
    return link.getAttribute("data-funnel-step") === "contact" ? "contact_form" : null;
  }

  function contactLocation(link) {
    var location = link.getAttribute("data-cta-location");
    if (["floating", "profile_card", "inline", "footer"].includes(location)) return location;
    return link.closest("[data-profile-card]") ? "profile_card" : "inline";
  }

  function buildIframe(btn, doc) {
    var embedUrl = btn.getAttribute("data-embed-url") || "";
    if (!isValidPeerTubeEmbedUrl(embedUrl)) return null;
    var title = btn.getAttribute("data-video-title") || "Xolos Ramírez TV";
    var sep = embedUrl.indexOf("?") === -1 ? "?" : "&";

    var iframe = doc.createElement("iframe");
    iframe.className = "xr-tv-iframe";
    iframe.src = embedUrl + sep + "autoplay=1&title=0&warningTitle=0";
    iframe.title = title;
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("allow", "autoplay; fullscreen");
    iframe.setAttribute("sandbox", "allow-same-origin allow-scripts allow-popups allow-forms");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    return iframe;
  }

  function restoreStage(stage) {
    if (!stage || !stage._xrOriginalButton || !stage._xrActiveIframe) return;
    if (stage._xrActiveIframe.parentNode === stage) {
      stage.replaceChild(stage._xrOriginalButton, stage._xrActiveIframe);
    }
    stage.setAttribute("data-loaded", "false");
    stage._xrActiveIframe = null;
  }

  function activateFacade(btn, doc, win, state) {
    var stage = btn.closest ? btn.closest(".xr-tv-stage") : btn.parentNode;
    if (!stage || stage.getAttribute("data-loaded") === "true") return null;
    var iframe = buildIframe(btn, doc);
    if (!iframe) return null;

    if (state && state.activeStage && state.activeStage !== stage) {
      restoreStage(state.activeStage);
    }

    stage._xrOriginalButton = btn;
    stage._xrActiveIframe = iframe;
    stage.setAttribute("data-loaded", "true");
    stage.replaceChild(iframe, btn);
    if (state) state.activeStage = stage;

    var videoId = readVideoId(btn);
    var recorded = markTvEngaged(win, videoId);
    if (state) state.canAttribute = recorded;
    pushDataLayer(win, {
      event: "xr_tv_facade_play",
      page_lang: getLang(doc),
      video_id: videoId,
      tv_slot: btn.getAttribute("data-tv-slot") || "unknown",
      tv_program: btn.getAttribute("data-tv-program") || "",
      aspect_ratio: btn.getAttribute("data-aspect-ratio") || "16:9"
    });
    return iframe;
  }

  function syncCatalogFilter(doc, filterKey) {
    var flow = doc.querySelector("[data-xr-catalog-flow]");
    if (!flow) return;
    var key = filterKey === "available" || filterKey === "reserved" ? filterKey : "all";
    flow.setAttribute("data-active-filter", key);

    var availGroup = flow.querySelector('[data-xr-group="available"]');
    var resGroup = flow.querySelector('[data-xr-group="reserved"]');
    if (availGroup) availGroup.hidden = key === "reserved";
    if (resGroup) resGroup.hidden = key === "available";
  }

  function detectActiveFilter(doc) {
    var activeBtn = doc.querySelector('[data-profile-filters] [data-filter][aria-pressed="true"]');
    return activeBtn ? activeBtn.getAttribute("data-filter") || "all" : "all";
  }

  function resolveHashTarget(doc, hashValue) {
    if (!doc || typeof hashValue !== "string" || hashValue.charAt(0) !== "#") return null;
    var rawId = hashValue.slice(1);
    if (!rawId) return null;
    var id = rawId;
    try {
      id = decodeURIComponent(rawId);
    } catch (_) {
      id = rawId;
    }
    return typeof doc.getElementById === "function" ? doc.getElementById(id) : null;
  }

  function revealGroupForHash(doc, hashValue, shouldScroll) {
    var target = resolveHashTarget(doc, hashValue);
    var group = target && target.closest ? target.closest("[data-xr-group]") : null;
    var wasGroupHidden = Boolean(group && group.hidden);

    syncCatalogFilter(doc, detectActiveFilter(doc));

    if (group && group.hidden) {
      group.hidden = false;
    }

    if (shouldScroll && wasGroupHidden && target && typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return { target: target, group: group, wasGroupHidden: wasGroupHidden };
  }

  function initXolosTvLatest(doc, win) {
    var d = doc || document;
    var w = win || window;
    if (d._xrTvLatestInitialized) return;
    d._xrTvLatestInitialized = true;
    var state = { activeStage: null, canAttribute: true };
    var recentIntents = new WeakMap();
    var lang = getLang(d);

    var triggers = d.querySelectorAll(".xr-tv-facade");
    for (var i = 0; i < triggers.length; i++) {
      triggers[i].addEventListener("click", function (ev) {
        activateFacade(ev.currentTarget, d, w, state);
      });
    }

    var banner = d.querySelector('[data-gtm="xolos-tv-banner"]');
    if (banner) {
      banner.addEventListener("click", function () {
        pushDataLayer(w, {
          event: "xr_tv_banner_click",
          page_lang: lang,
          video_id: readVideoId(banner),
          origin: banner.getAttribute("data-gtm-origin") || "available-top-strip"
        });
      });
    }

    var watchLinks = d.querySelectorAll('[data-gtm="xolos-tv-watch"]');
    for (var j = 0; j < watchLinks.length; j++) {
      watchLinks[j].addEventListener("click", function (ev) {
        var el = ev.currentTarget;
        var vid = readVideoId(el);
        state.canAttribute = markTvEngaged(w, vid);
        pushDataLayer(w, {
          event: "xr_tv_watch_external",
          page_lang: lang,
          video_id: vid,
          tv_slot: el.getAttribute("data-tv-slot") || "unknown",
          origin: el.getAttribute("data-gtm-origin") || "available-latest-block"
        });
      });
    }

    var channelCta = d.querySelector('[data-gtm="xolos-tv-channel-cta"]');
    if (channelCta) {
      channelCta.addEventListener("click", function () {
        pushDataLayer(w, {
          event: "xr_tv_channel_cta",
          page_lang: lang,
          origin: channelCta.getAttribute("data-gtm-origin") || "available-latest-block"
        });
      });
    }

    /* Revelar el grupo del perfil antes del salto al ancla si el usuario tenía otro filtro activo */
    d.addEventListener("click", function (ev) {
      var anchor = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
      if (anchor) {
        var href = anchor.getAttribute("href") || "";
        var target = resolveHashTarget(d, href);
        var group = target && target.closest ? target.closest("[data-xr-group]") : null;
        if (group && (group.hidden || target.hidden)) {
          var allBtn = d.querySelector('[data-profile-filters] [data-filter="all"]');
          if (allBtn && typeof allBtn.click === "function" && detectActiveFilter(d) !== "all") {
            allBtn.click();
          }
          group.hidden = false;
          if (w && w.location && w.location.hash === href && typeof target.scrollIntoView === "function") {
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      }

      // Un solo enlace, incluso al pulsar el icono o texto del botón flotante.
      var cta = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
      if (!cta || !state.canAttribute) return;
      var channel = contactChannel(cta, d.baseURI);
      if (!channel) return;
      var lastVideo = getTvEngagement(w);
      if (!lastVideo) return;
      // Independiente de main.js. No compartir estado ni enviar URL, destinatario o mensaje.
      var now = Date.now();
      var previous = recentIntents.get(cta);
      if (previous && previous.video === lastVideo && previous.channel === channel &&
          now - previous.at < INTENT_DEDUP_MS) return;
      recentIntents.set(cta, { video: lastVideo, channel: channel, at: now });
      pushDataLayer(w, {
        event: "xr_tv_assisted_intent",
        page_lang: lang,
        last_video_id: lastVideo,
        target_channel: channel,
        tv_cta_location: contactLocation(cta)
      });
    });

    /* Sincronización con los filtros existentes controlados por js/journey.js */
    var toolbar = d.querySelector("[data-profile-filters]");
    if (toolbar) {
      var refresh = function () {
        syncCatalogFilter(d, detectActiveFilter(d));
      };
      var filterBtns = toolbar.querySelectorAll("[data-filter]");
      for (var k = 0; k < filterBtns.length; k++) {
        filterBtns[k].addEventListener("click", function (ev) {
          syncCatalogFilter(d, ev.currentTarget.getAttribute("data-filter") || "all");
        });
      }
      if (typeof w.MutationObserver === "function") {
        var observer = new w.MutationObserver(refresh);
        observer.observe(toolbar, { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });
      }
      w.addEventListener("hashchange", function () {
        revealGroupForHash(d, w.location ? w.location.hash : "", true);
      });
      revealGroupForHash(d, w.location ? w.location.hash : "", false);
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      isValidPeerTubeEmbedUrl: isValidPeerTubeEmbedUrl,
      buildIframe: buildIframe,
      activateFacade: activateFacade,
      restoreStage: restoreStage,
      syncCatalogFilter: syncCatalogFilter,
      revealGroupForHash: revealGroupForHash,
      initXolosTvLatest: initXolosTvLatest
    };
  } else if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () {
        initXolosTvLatest(document, window);
      });
    } else {
      initXolosTvLatest(document, window);
    }
  }
})();
