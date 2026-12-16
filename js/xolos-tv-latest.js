/* Módulo aislado para "Lo último en Xolos Ramírez TV" (fachada click-to-load PeerTube, filtros y GA4/GTM). */
(function () {
  "use strict";

  var PEERTUBE_EMBED_RE = /^https:\/\/video\.xolosramirez\.com\/videos\/embed\/(?:[A-Za-z0-9]{22}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\?[^#]*)?$/;
  var SESSION_ENGAGED_KEY = "xr_tv_engaged";
  var SESSION_LAST_VIDEO_KEY = "xr_tv_last_video";

  function isValidPeerTubeEmbedUrl(url) {
    return typeof url === "string" && PEERTUBE_EMBED_RE.test(url);
  }

  function getLang(doc) {
    var htmlLang = doc && doc.documentElement && doc.documentElement.lang ? doc.documentElement.lang : "es";
    return String(htmlLang).toLowerCase().indexOf("en") === 0 ? "en" : "es";
  }

  function pushDataLayer(win, payload) {
    if (!win) return;
    win.dataLayer = win.dataLayer || [];
    win.dataLayer.push(payload);
  }

  function markTvEngaged(win, videoId) {
    if (!win || !win.sessionStorage || !videoId) return;
    try {
      win.sessionStorage.setItem(SESSION_ENGAGED_KEY, "1");
      win.sessionStorage.setItem(SESSION_LAST_VIDEO_KEY, String(videoId));
    } catch (_) {
      /* sessionStorage puede estar bloqueado en modos privados estrictos */
    }
  }

  function getTvEngagement(win) {
    if (!win || !win.sessionStorage) return null;
    try {
      if (win.sessionStorage.getItem(SESSION_ENGAGED_KEY) !== "1") return null;
      return win.sessionStorage.getItem(SESSION_LAST_VIDEO_KEY) || "";
    } catch (_) {
      return null;
    }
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

    var videoId = btn.getAttribute("data-video-id") || "";
    markTvEngaged(win, videoId);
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

  function initXolosTvLatest(doc, win) {
    var d = doc || document;
    var w = win || window;
    var state = { activeStage: null };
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
          video_id: banner.getAttribute("data-video-id") || "",
          origin: banner.getAttribute("data-gtm-origin") || "available-top-strip"
        });
      });
    }

    var watchLinks = d.querySelectorAll('[data-gtm="xolos-tv-watch"]');
    for (var j = 0; j < watchLinks.length; j++) {
      watchLinks[j].addEventListener("click", function (ev) {
        var el = ev.currentTarget;
        var vid = el.getAttribute("data-video-id") || "";
        markTvEngaged(w, vid);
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

    /* Atribución asistida hacia el flujo activo de conversión (#consulta / videollamada), sin PII */
    d.addEventListener("click", function (ev) {
      var target = ev.target && ev.target.closest ? ev.target.closest('a[data-funnel-step="contact"], a[href*="calendar.app.google"], a[href*="meet.google.com"]') : null;
      if (!target) return;
      var lastVideo = getTvEngagement(w);
      if (!lastVideo) return;
      var href = target.getAttribute("href") || "";
      var channel = /calendar\.app\.google|meet\.google\.com/i.test(href) ? "video_call" : "contact_form";
      pushDataLayer(w, {
        event: "xr_tv_assisted_intent",
        page_lang: lang,
        last_video_id: lastVideo,
        target_channel: channel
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
        w.setTimeout(refresh, 0);
      });
      refresh();
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      isValidPeerTubeEmbedUrl: isValidPeerTubeEmbedUrl,
      buildIframe: buildIframe,
      activateFacade: activateFacade,
      restoreStage: restoreStage,
      syncCatalogFilter: syncCatalogFilter,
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
