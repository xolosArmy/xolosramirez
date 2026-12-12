(function () {
  "use strict";

  var PEERTUBE_EMBED_RE = /^https:\/\/video\.xolosramirez\.com\/videos\/embed\/(?:[A-Za-z0-9]{22}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\?[^#]*)?$/;

  function isValidPeerTubeEmbedUrl(url) {
    return typeof url === "string" && PEERTUBE_EMBED_RE.test(url);
  }

  function buildIframe(btn, doc) {
    var provider = btn.getAttribute("data-provider");
    var embedUrl = btn.getAttribute("data-embed-url") || "";
    if (provider !== "peertube" || !isValidPeerTubeEmbedUrl(embedUrl)) {
      return null;
    }
    var title = btn.getAttribute("data-video-title") || "Xolos Ramírez TV";
    var sep = embedUrl.indexOf("?") === -1 ? "?" : "&";
    var src = embedUrl + sep + "autoplay=1&title=0&warningTitle=0";

    var iframe = doc.createElement("iframe");
    iframe.className = "video-facade__iframe";
    iframe.src = src;
    iframe.title = title;
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("allow", "autoplay; fullscreen");
    iframe.setAttribute("sandbox", "allow-same-origin allow-scripts allow-popups allow-forms");
    iframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    return iframe;
  }

  function activateFacade(btn, doc) {
    var stage = btn.closest ? btn.closest(".video-stage") : btn.parentNode;
    if (!stage || stage.getAttribute("data-loaded") === "true") return null;
    var iframe = buildIframe(btn, doc || document);
    if (!iframe) return null;
    stage.setAttribute("data-loaded", "true");
    stage.replaceChild(iframe, btn);
    return iframe;
  }

  function applyFilter(filterKey, root) {
    var cards = root.querySelectorAll(".familias-card");
    var visible = 0;
    for (var i = 0; i < cards.length; i++) {
      var lang = cards[i].getAttribute("data-lang");
      var show = filterKey === "all" || lang === filterKey;
      cards[i].hidden = !show;
      if (show) visible++;
    }
    var status = root.querySelector("[data-filter-status]");
    if (status) status.textContent = String(visible);
    return visible;
  }

  function initVideoteca(root) {
    var doc = root || document;
    var triggers = doc.querySelectorAll(".video-facade__trigger");
    for (var i = 0; i < triggers.length; i++) {
      triggers[i].addEventListener("click", function (ev) {
        activateFacade(ev.currentTarget, doc);
      });
    }
    var filters = doc.querySelectorAll(".familias-filter-btn");
    for (var j = 0; j < filters.length; j++) {
      filters[j].addEventListener("click", function (ev) {
        var btn = ev.currentTarget;
        var key = btn.getAttribute("data-filter") || "all";
        for (var k = 0; k < filters.length; k++) {
          filters[k].setAttribute("aria-pressed", filters[k] === btn ? "true" : "false");
        }
        applyFilter(key, doc);
      });
    }
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      isValidPeerTubeEmbedUrl: isValidPeerTubeEmbedUrl,
      buildIframe: buildIframe,
      activateFacade: activateFacade,
      applyFilter: applyFilter,
      initVideoteca: initVideoteca
    };
  } else if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () { initVideoteca(document); });
    } else {
      initVideoteca(document);
    }
  }
})();
