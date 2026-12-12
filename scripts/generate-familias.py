#!/usr/bin/env python3
"""Generador determinista de testimonios.html y en/families.html desde data/familias_catalog.json."""
import html
import json
import re
from pathlib import Path

WT = Path(__file__).resolve().parent.parent
cat = json.loads((WT / "data/familias_catalog.json").read_text(encoding="utf-8"))
items = cat["items"]

PEERTUBE_EMBED_RE = re.compile(r"^https://video\.xolosramirez\.com/videos/embed/[A-Za-z0-9]{22}$")
PEERTUBE_WATCH_RE = re.compile(r"^https://video\.xolosramirez\.com/w/[A-Za-z0-9]{22}$")


def render_cards(lang: str) -> str:
    out = []
    for it in items:
        assert it["provider"]["active"] == "peertube", f"Proveedor inválido en {it['editorial_id']}"
        pt = it["provider"]["peertube"]
        embed_url = pt["embed_url"]
        watch_url = pt["watch_url"]
        assert PEERTUBE_EMBED_RE.match(embed_url), f"Embed URL PeerTube inválida: {embed_url}"
        assert PEERTUBE_WATCH_RE.match(watch_url), f"Watch URL PeerTube inválida: {watch_url}"

        video_lang = it["language"]
        video_lang_label = (
            ("Video en español" if video_lang == "es" else "Video en inglés")
            if lang == "es"
            else ("Video in Spanish" if video_lang == "es" else "Video in English")
        )
        location_text = it["location"][lang]
        title = it["title"][lang]
        cite = it["citation"][lang]
        quotes = it["quotes"][lang]
        is_quote = it.get("text_type") == "quote"

        stage_cls = (
            "video-stage video-stage--vertical"
            if it["orientation"] == "vertical"
            else "video-stage video-stage--horizontal"
        )
        play_lbl = f"Reproducir video: {title}" if lang == "es" else f"Play video: {title}"
        watch_lbl = "Ver en Xolos Ramírez TV ↗" if lang == "es" else "Watch on Xolos Ramírez TV ↗"
        p = it["poster"]

        q_html = "\n".join(f"            <p>{html.escape(q)}</p>" for q in quotes)
        if is_quote:
            editorial_block = f"""            <blockquote class="familias-card__quotes">
{q_html}
            </blockquote>
            <cite class="familias-card__cite">{html.escape(cite)}</cite>"""
        else:
            editorial_block = f"""            <div class="familias-card__summary">
{q_html}
            </div>
            <p class="familias-card__attribution">{html.escape(cite)}</p>"""

        blog_html = ""
        if it["related_blog"]:
            bl_lbl = it["related_blog"]["label_es"] if lang == "es" else it["related_blog"]["label_en"]
            hl = ' hreflang="es-MX"' if lang == "en" else ""
            blog_html = f'\n            <a class="familias-card__link" href="{html.escape(it["related_blog"]["url"])}"{hl}>{html.escape(bl_lbl)}</a>'

        out.append(f"""        <article class="familias-card" id="{html.escape(it['anchor_id'])}" data-editorial-id="{html.escape(it['editorial_id'])}" data-provider="peertube" data-lang="{video_lang}" data-orientation="{it['orientation']}">
          <div class="{stage_cls}">
            <button type="button" class="video-facade__trigger" data-provider="peertube" data-embed-url="{html.escape(embed_url)}" data-video-title="{html.escape(title)}" aria-label="{html.escape(play_lbl)}">
              <img class="video-facade__poster" src="{html.escape(p['src'])}" alt="{html.escape(title)}" width="{p['width']}" height="{p['height']}" loading="lazy" decoding="async" />
              <span class="video-facade__badge">Xolos Ramírez TV</span>
              <span class="video-facade__play" aria-hidden="true">&#9654;</span>
            </button>
          </div>
          <div class="familias-card__body">
            <p class="familias-card__meta">{html.escape(it['dog_name'])} · {html.escape(location_text)} · {html.escape(video_lang_label)}</p>
            <h3 class="familias-card__title">{html.escape(title)}</h3>
{editorial_block}
            <div class="familias-card__actions">
              <a class="familias-card__link" href="{html.escape(watch_url)}" target="_blank" rel="noopener noreferrer">{watch_lbl}</a>{blog_html}
            </div>
          </div>
        </article>""")
    return "\n".join(out)


GTM_HEAD = """    <!-- Google Tag Manager -->
    <script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-MGTMWN7T');</script>
    <!-- End Google Tag Manager -->"""

GTM_BODY = """    <!-- Google Tag Manager (noscript) -->
    <noscript>
      <iframe src="https://www.googletagmanager.com/ns.html?id=GTM-MGTMWN7T" height="0" width="0" style="display: none; visibility: hidden"></iframe>
    </noscript>
    <!-- End Google Tag Manager (noscript) -->"""

FONTS_ASYNC = """    <link rel="preload" as="image" href="/img/familias/hero-familias-mobile.webp" imagesrcset="/img/familias/hero-familias-mobile.webp 768w, /img/familias/hero-familias.webp 1200w" imagesizes="100vw" fetchpriority="high" />
    <link rel="stylesheet" href="/css/journey.css?v=20260906" />
    <link rel="stylesheet" href="/css/familias-videoteca.css" />
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Poppins:wght@400;600&display=swap" media="print" onload="this.media='all'" />
    <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@400;700&family=Poppins:wght@400;600&display=swap" /></noscript>"""

JOURNEY_NEXT_ES = """<section class="journey-next" aria-labelledby="next-step-title"><div><p class="eyebrow">Tu siguiente paso</p><h2 id="next-step-title">Imagina tu vida con un xolo</h2><p>Conoce a los ejemplares disponibles o cuéntanos cómo es tu familia para orientarte.</p></div><div class="journey-actions"><a class="btn" data-funnel-step="view_profiles" href="/xolos-disponibles.html">Ver xolos disponibles</a><a class="btn btn--secondary" data-funnel-step="contact" href="/contacto.html">Conversemos</a></div></section>
<section class="journey-next" id="delivery-stories-link" aria-labelledby="delivery-stories-title"><div><h2 id="delivery-stories-title">Las historias detrás de cada encuentro</h2><p>Conoce entregas documentadas y noticias de nuestras familias en México y el extranjero.</p><a class="text-link" href="/entregas.html">Explorar historias de entregas</a></div></section>"""

es_count = sum(1 for x in items if x["language"] == "es")
en_count = sum(1 for x in items if x["language"] == "en")

es_html = f"""<!DOCTYPE html>
<html lang="es">
  <head>
{GTM_HEAD}
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="canonical" href="https://xolosramirez.com/testimonios.html" />
    <link rel="alternate" hreflang="es-MX" href="https://xolosramirez.com/testimonios.html" />
    <link rel="alternate" hreflang="en" href="https://xolosramirez.com/en/families.html" />
    <link rel="alternate" hreflang="x-default" href="https://xolosramirez.com/testimonios.html" />
    <title>Xolos Ramírez Opiniones | Testimonios de Familias</title>
    <meta name="description" content="Conoce las opiniones de Xolos Ramírez y los testimonios de familias con xoloitzcuintles. Mira sus experiencias reales, historias y videos en Xolos Ramírez TV." />
    <meta property="og:title" content="Xolos Ramírez Opiniones | Testimonios de Familias" />
    <meta property="og:description" content="Conoce opiniones y experiencias de familias Xolos Ramírez a través de sus historias y testimonios en video." />
    <meta property="og:image" content="https://xolosramirez.com/img/familias/hero-familias.webp" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://xolosramirez.com/testimonios.html" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Xolos Ramírez Opiniones | Testimonios de Familias" />
    <meta name="twitter:description" content="Conoce opiniones y experiencias de familias Xolos Ramírez a través de sus historias y testimonios en video." />
    <meta name="twitter:image" content="https://xolosramirez.com/img/familias/hero-familias.webp" />
{FONTS_ASYNC}
    <link rel="icon" type="image/x-icon" href="/assets/xolosramirez.ico" />
    <script src="/js/journey.js?v=20260906" defer></script>
    <script type="application/ld+json">{{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{{"@type":"ListItem","position":1,"name":"Inicio","item":"https://xolosramirez.com/"}},{{"@type":"ListItem","position":2,"name":"Qué dicen nuestros adoptantes","item":"https://xolosramirez.com/testimonios.html"}}]}}</script>
  </head>
  <body class="journey-page journey-editorial">
{GTM_BODY}
    <a class="skip-link" href="#contenido-principal">Saltar al contenido principal</a>
    <header class="site-header"><div class="container header-row">
      <a class="brand" href="/"><img src="/img/brand/XolosRamirez.jpg" alt="" width="44" height="44" decoding="async" /><span>Xolos Ramírez</span></a>
      <button class="hamburger" type="button" aria-expanded="false" aria-controls="menu" aria-label="Abrir navegación">☰</button>
      <nav id="menu" class="nav-menu" data-visible="false" aria-label="Navegación principal"><ul>
        <li><a href="/xolos-disponibles.html">Xolos disponibles</a></li><li><a href="/xolos-disponibles.html#proceso">El proceso</a></li><li><a href="/testimonios.html" aria-current="page">Familias</a></li><li><a href="/blog/index.html">Blog y guías</a></li>
        <li><details class="nav-universe"><summary>Nuestro universo</summary><ul><li><a href="https://video.xolosramirez.com/" target="_blank" rel="noopener noreferrer" data-gtm="xolos-tv-nav" data-gtm-origin="nav">Xolos Ramírez TV ↗</a></li><li><a href="https://explorer.xolosarmy.xyz/" target="_blank" rel="noopener noreferrer" data-gtm="explorer-nav" data-gtm-origin="nav">Xolos Explorer ↗</a></li><li><a href="https://app.tonalli.cash/" target="_blank" rel="noopener noreferrer" data-gtm="tonalli-wallet-nav" data-gtm-origin="nav">Tonalli Wallet ↗</a></li><li><a href="/xolo-skin-care/" data-gtm="naturals-nav" data-gtm-origin="nav">Xolo Skin Care</a></li></ul></details></li>
        <li><a class="nav-contact" href="/contacto.html">Contacto</a></li>
        <li><a class="lang-switch" href="/en/families.html" lang="en" hreflang="en">English</a></li>
      </ul></nav>
    </div></header>

    <main id="contenido-principal">
      <nav class="journey-breadcrumb" aria-label="Migas de pan"><a href="/">Inicio</a><span aria-hidden="true"> / </span><span aria-current="page">Qué dicen nuestros adoptantes</span></nav>
      <section class="familias-hero journey-intro">
        <div class="familias-hero__media">
          <img src="/img/familias/hero-familias-mobile.webp" srcset="/img/familias/hero-familias-mobile.webp 768w, /img/familias/hero-familias.webp 1200w" sizes="100vw" alt="Familias Xolos Ramírez con sus xoloitzcuintles" width="1280" height="720" loading="eager" fetchpriority="high" decoding="async" />
        </div>
        <div class="container familias-hero__content">
          <p class="familias-hero__eyebrow">Videoteca de Familias · Xolos Ramírez TV</p>
          <h1>Qué dicen nuestros adoptantes</h1>
          <p>Conoce las experiencias reales de las familias que comparten su vida con un xoloitzcuintle Xolos Ramírez. Los videos se reproducen únicamente cuando tú los activas.</p>
        </div>
      </section>

      <section id="historias-reales" class="container">
        <h2>Historias Reales</h2>
        <div class="familias-toolbar">
          <div class="familias-filters" role="group" aria-label="Filtrar testimonios por idioma">
            <button type="button" class="familias-filter-btn" data-filter="all" aria-pressed="true">Todos ({len(items)})</button>
            <button type="button" class="familias-filter-btn" data-filter="es" aria-pressed="false">Español ({es_count})</button>
            <button type="button" class="familias-filter-btn" data-filter="en" aria-pressed="false">Inglés ({en_count})</button>
          </div>
          <p class="familias-card__meta">Mostrando <span data-filter-status>{len(items)}</span> testimonios en Xolos Ramírez TV</p>
        </div>
        <div class="familias-grid">
{render_cards("es")}
        </div>
      </section>

      <section class="container">
        <h2>Comparte tu historia</h2>
        <p>Queremos escuchar cómo el xoloitzcuintle ha marcado tu vida. Envía tu experiencia y ayúdanos a inspirar a más familias a cuidar de esta raza emblemática.</p>
        <a href="/contacto.html">Enviar testimonio</a>
      </section>
      {JOURNEY_NEXT_ES}
    </main>

    <footer>
      <div class="footer-grid">
        <div><h3>Xolos Ramírez</h3><p>Criadero oficial de Xoloitzcuintles — Ciudad de México</p></div>
        <div><h4>Enlaces</h4><ul><li><a href="/xolos-disponibles.html">Xolos disponibles</a></li><li><a href="/blog/index.html">Blog</a></li><li><a href="/contacto.html">Contacto</a></li><li><a href="https://xolosarmy.xyz" target="_blank" rel="noopener noreferrer">xolosArmy Network ↗</a></li></ul></div>
        <div><h4>Redes</h4><a href="https://www.facebook.com/share/1DYZWxYmqp/" target="_blank" rel="noopener noreferrer">Facebook</a><br /><a href="https://www.youtube.com/@xolosramirez" target="_blank" rel="noopener noreferrer">YouTube</a><br /><a href="https://x.com/xolosramirez1" target="_blank" rel="noopener noreferrer">X / Twitter</a><br /><a href="https://www.tiktok.com/@xolosramirezoficial" target="_blank" rel="noopener noreferrer">TikTok</a><br /><a href="https://www.snapchat.com/add/xolos_ramirez?share_id=UFcVV_Fb_l8&amp;locale=es-US" target="_blank" rel="noopener noreferrer">Snapchat</a></div>
      </div>
      <p class="copyright">© 2025 Xolos Ramírez. Todos los derechos reservados.</p>
    </footer>
    <script src="/js/main.js?v=20260906-journey" defer></script>
    <script src="/js/familias-videoteca.js" defer></script>
  </body>
</html>
"""

en_html = f"""<!DOCTYPE html>
<html lang="en">
  <head>
{GTM_HEAD}
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="canonical" href="https://xolosramirez.com/en/families.html" />
    <link rel="alternate" hreflang="en" href="https://xolosramirez.com/en/families.html" />
    <link rel="alternate" hreflang="es-MX" href="https://xolosramirez.com/testimonios.html" />
    <link rel="alternate" hreflang="x-default" href="https://xolosramirez.com/testimonios.html" />
    <title>Xolos Ramírez Families | Real Stories &amp; Video Testimonials</title>
    <meta name="description" content="Watch real Xolos Ramírez family stories and Xoloitzcuintli testimonials from Mexico and abroad on Xolos Ramírez TV." />
    <meta property="og:title" content="Xolos Ramírez Families | Real Stories &amp; Video Testimonials" />
    <meta property="og:description" content="Real stories and video testimonials from Xolos Ramírez families around the world." />
    <meta property="og:image" content="https://xolosramirez.com/img/familias/hero-familias.webp" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://xolosramirez.com/en/families.html" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Xolos Ramírez Families | Real Stories &amp; Video Testimonials" />
    <meta name="twitter:description" content="Real stories and video testimonials from Xolos Ramírez families around the world." />
    <meta name="twitter:image" content="https://xolosramirez.com/img/familias/hero-familias.webp" />
{FONTS_ASYNC}
    <link rel="icon" type="image/x-icon" href="/assets/xolosramirez.ico" />
    <script src="/js/journey.js?v=20260906" defer></script>
    <script type="application/ld+json">{{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{{"@type":"ListItem","position":1,"name":"Home","item":"https://xolosramirez.com/en/"}},{{"@type":"ListItem","position":2,"name":"Families","item":"https://xolosramirez.com/en/families.html"}}]}}</script>
  </head>
  <body class="journey-page journey-editorial">
{GTM_BODY}
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <header class="site-header"><div class="container header-row">
      <a class="brand" href="/en/"><img src="/img/brand/XolosRamirez.jpg" alt="" width="44" height="44" decoding="async" /><span>Xolos Ramírez</span></a>
      <button class="hamburger" type="button" aria-expanded="false" aria-controls="menu" aria-label="Open navigation">☰</button>
      <nav id="menu" class="nav-menu" data-visible="false" aria-label="Main navigation"><ul>
        <li><a href="/en/available-xolos.html">Available Xolos</a></li><li><a href="/en/available-xolos.html#proceso">The process</a></li><li><a href="/en/families.html" aria-current="page">Families</a></li><li><a href="/en/blog/index.html">Blog &amp; guides</a></li>
        <li><details class="nav-universe"><summary>xolosArmy Network</summary><ul><li><a href="https://video.xolosramirez.com/" target="_blank" rel="noopener noreferrer" data-gtm="xolos-tv-nav" data-gtm-origin="nav">Xolos Ramírez TV ↗</a></li><li><a href="https://explorer.xolosarmy.xyz/" target="_blank" rel="noopener noreferrer" data-gtm="explorer-nav" data-gtm-origin="nav">Xolos Explorer ↗</a></li><li><a href="https://app.tonalli.cash/" target="_blank" rel="noopener noreferrer" data-gtm="tonalli-wallet-nav" data-gtm-origin="nav">Tonalli Wallet ↗</a></li><li><a href="/xolo-skin-care/" data-gtm="naturals-nav" data-gtm-origin="nav">Xolo Skin Care</a></li></ul></details></li>
        <li><a class="nav-contact" href="/en/contact.html">Contact</a></li>
        <li><a class="lang-switch" href="/testimonios.html" lang="es" hreflang="es-MX">Español</a></li>
      </ul></nav>
    </div></header>

    <main id="main-content">
      <nav class="journey-breadcrumb" aria-label="Breadcrumb"><a href="/en/">Home</a><span aria-hidden="true"> / </span><span aria-current="page">Xolos Ramírez Families</span></nav>
      <section class="familias-hero journey-intro">
        <div class="familias-hero__media">
          <img src="/img/familias/hero-familias-mobile.webp" srcset="/img/familias/hero-familias-mobile.webp 768w, /img/familias/hero-familias.webp 1200w" sizes="100vw" alt="Xolos Ramírez families with their Xoloitzcuintles" width="1280" height="720" loading="eager" fetchpriority="high" decoding="async" />
        </div>
        <div class="container familias-hero__content">
          <p class="familias-hero__eyebrow">Family Video Library · Xolos Ramírez TV</p>
          <h1>What Xolos Ramírez Families Say</h1>
          <p>Explore real experiences from families living with a Xoloitzcuintli from Mexico City to around the world. Videos load only when you choose to play them.</p>
        </div>
      </section>

      <section id="real-stories" class="container">
        <h2>Real Stories</h2>
        <div class="familias-toolbar">
          <div class="familias-filters" role="group" aria-label="Filter testimonials by language">
            <button type="button" class="familias-filter-btn" data-filter="all" aria-pressed="true">All ({len(items)})</button>
            <button type="button" class="familias-filter-btn" data-filter="es" aria-pressed="false">Spanish ({es_count})</button>
            <button type="button" class="familias-filter-btn" data-filter="en" aria-pressed="false">English ({en_count})</button>
          </div>
          <p class="familias-card__meta">Showing <span data-filter-status>{len(items)}</span> testimonials on Xolos Ramírez TV</p>
        </div>
        <div class="familias-grid">
{render_cards("en")}
        </div>
      </section>

      <section class="container">
        <h2>Share Your Story</h2>
        <p>We would love to hear how your Xoloitzcuintli has shaped your life. Send your story and help inspire future families.</p>
        <a href="/en/contact.html">Send your testimonial</a>
      </section>

      <section class="journey-next" aria-labelledby="next-step-title"><div><p class="eyebrow">Your next step</p><h2 id="next-step-title">Imagine your life with a Xolo</h2><p>Explore available Xoloitzcuintles or speak directly with our family kennel in Mexico City.</p><p><a class="cta-btn" href="/en/available-xolos.html">See available Xolos</a> <a class="cta-btn" href="/en/contact.html">Contact Xolos Ramírez</a></p></div></section>
      <section class="journey-next" id="delivery-stories-link" aria-labelledby="delivery-stories-title"><div><h2 id="delivery-stories-title">The stories behind each journey</h2><p>Read documented handoffs in Mexico and abroad.</p><p><a href="/en/deliveries.html">Explore delivery stories →</a></p></div></section>
    </main>

    <footer>
      <div class="footer-grid">
        <div><h3>Xolos Ramírez</h3><p>Official Xoloitzcuintli Kennel — Mexico City</p></div>
        <div><h4>Links</h4><ul><li><a href="/en/available-xolos.html">Available Xolos</a></li><li><a href="/en/blog/index.html">Blog</a></li><li><a href="/en/contact.html">Contact</a></li><li><a href="https://xolosarmy.xyz" target="_blank" rel="noopener noreferrer">xolosArmy Network ↗</a></li></ul></div>
        <div><h4>Social</h4><a href="https://www.facebook.com/share/1DYZWxYmqp/" target="_blank" rel="noopener noreferrer">Facebook</a><br /><a href="https://www.youtube.com/@xolosramirez" target="_blank" rel="noopener noreferrer">YouTube</a><br /><a href="https://x.com/xolosramirez1" target="_blank" rel="noopener noreferrer">X / Twitter</a><br /><a href="https://www.tiktok.com/@xolosramirezoficial" target="_blank" rel="noopener noreferrer">TikTok</a><br /><a href="https://www.snapchat.com/add/xolos_ramirez?share_id=UFcVV_Fb_l8&amp;locale=es-US" target="_blank" rel="noopener noreferrer">Snapchat</a></div>
      </div>
      <p class="copyright">© 2025 Xolos Ramírez. All rights reserved.</p>
    </footer>
    <script src="/js/main.js?v=20260906-journey" defer></script>
    <script src="/js/familias-videoteca.js" defer></script>
  </body>
</html>
"""

(WT / "testimonios.html").write_text(es_html, encoding="utf-8")
(WT / "en/families.html").write_text(en_html, encoding="utf-8")
print("GENERATE_FAMILIAS_OK")
