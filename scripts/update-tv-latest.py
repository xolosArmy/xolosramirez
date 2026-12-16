#!/usr/bin/env python3
"""Renderiza de forma determinista el bloque 'Lo último en Xolos Ramírez TV' en ES y EN."""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "data/tv-latest.json"
SHORT_UUID_RE = re.compile(r"^[A-Za-z0-9]{22}$")

COPY = {
    "es": {
        "file": ROOT / "xolos-disponibles.html",
        "section_id": "xolos-tv-recientes",
        "heading_id": "xr-tv-latest-title",
        "strip_region_label": "Estreno reciente en Xolos Ramírez TV",
        "strip_badge": "Nuevo en Xolos Ramírez TV",
        "strip_cta": "Ver estreno ↓",
        "eyebrow": "Xolos Ramírez TV · Estrenos recientes",
        "heading": "Lo último en Xolos Ramírez TV",
        "lead": "Crónicas de cachorros, vida en familia y seguimiento real del criadero desde nuestra plataforma audiovisual independiente.",
        "featured_badge": "Último estreno",
        "rail_label": "Estrenos anteriores",
        "play_prefix": "Reproducir",
        "play_suffix": "en Xolos Ramírez TV",
        "watch_fallback": "Ver en Xolos Ramírez TV ↗",
        "profile_link": "Ver perfil del cachorro ↓",
        "channel_cta": "Explorar todos los programas en Xolos Ramírez TV ↗",
        "reserved_eyebrow": "Continuidad del catálogo",
        "reserved_title": "Ejemplares reservados — parte de nuestra historia",
        "reserved_lead": "Los perfiles reservados permanecen publicados como registro documental de su linaje y proceso.",
    },
    "en": {
        "file": ROOT / "en/available-xolos.html",
        "section_id": "xolos-tv-latest",
        "heading_id": "xr-tv-latest-title",
        "strip_region_label": "Latest release on Xolos Ramírez TV",
        "strip_badge": "New on Xolos Ramírez TV",
        "strip_cta": "Watch now ↓",
        "eyebrow": "Xolos Ramírez TV · Latest releases",
        "heading": "Latest on Xolos Ramírez TV",
        "lead": "Puppy chronicles, family stories, and real kennel updates streamed from our independent video platform.",
        "featured_badge": "Latest release",
        "rail_label": "Previous releases",
        "play_prefix": "Play",
        "play_suffix": "on Xolos Ramírez TV",
        "watch_fallback": "Watch on Xolos Ramírez TV ↗",
        "profile_link": "View puppy profile ↓",
        "channel_cta": "Explore all shows on Xolos Ramírez TV ↗",
        "reserved_eyebrow": "Catalog continuity",
        "reserved_title": "Reserved Xolos — part of our lineage story",
        "reserved_lead": "Reserved profiles remain published as part of their documented lineage and family journey.",
    },
}


def render_card(item: dict, lang: str, is_featured: bool) -> str:
    c = COPY[lang]
    suuid = item["short_uuid"]
    assert SHORT_UUID_RE.match(suuid), f"short_uuid inválido: {suuid}"
    embed_url = f"https://video.xolosramirez.com/videos/embed/{suuid}"
    watch_url = f"https://video.xolosramirez.com/w/{suuid}"
    aspect = item.get("aspect_ratio", "16:9")
    stage_cls = "xr-tv-stage xr-tv-stage--9x16" if aspect == "9:16" else "xr-tv-stage xr-tv-stage--16x9"
    card_cls = "xr-tv-card xr-tv-card--featured" if is_featured else "xr-tv-card xr-tv-card--compact"

    loc = item[lang]
    title = loc["title"]
    summary = loc["summary"]
    poster_alt = loc["poster_alt"]
    program = item["program"][lang]
    date_label = item["date_label"][lang]
    poster = item["poster"]
    slot = item["slot"]

    play_aria = f"{c['play_prefix']} {title} {c['play_suffix']}"
    primary_badge = (
        f'\n              <span class="xr-tv-badge xr-tv-badge--primary">{html.escape(c["featured_badge"])}</span>'
        if is_featured
        else ""
    )
    profile_anchor = ""
    if item.get("related_profile_id"):
        pid = html.escape(item["related_profile_id"])
        profile_anchor = f'\n              <a class="xr-tv-card__link" href="#{pid}">{html.escape(c["profile_link"])}</a>'

    title_tag = "h3" if is_featured else "h4"
    return f"""          <article class="{card_cls}" data-video-id="{suuid}" data-aspect="{html.escape(aspect)}">
            <div class="xr-tv-stage-wrap">
              <div class="{stage_cls}" data-loaded="false">
                <button
                  type="button"
                  class="xr-tv-facade"
                  aria-label="{html.escape(play_aria)}"
                  data-embed-url="{embed_url}"
                  data-video-id="{suuid}"
                  data-video-title="{html.escape(title)}"
                  data-tv-slot="{html.escape(slot)}"
                  data-tv-program="{html.escape(program)}"
                  data-aspect-ratio="{html.escape(aspect)}"
                >
                  <img
                    class="xr-tv-facade__poster"
                    src="{html.escape(poster['src'])}"
                    alt="{html.escape(poster_alt)}"
                    width="{int(poster['width'])}"
                    height="{int(poster['height'])}"
                    loading="lazy"
                    decoding="async"
                  />
                  <span class="xr-tv-facade__play" aria-hidden="true">&#9654;</span>
                  <span class="xr-tv-facade__duration">{html.escape(item['duration'])}</span>
                </button>
              </div>
            </div>
            <div class="xr-tv-card__body">
              <div class="xr-tv-card__meta">{primary_badge}
                <span class="xr-tv-badge">{html.escape(program)}</span>
                <time datetime="{html.escape(item['published_at'])}">{html.escape(date_label)}</time>
              </div>
              <{title_tag} class="xr-tv-card__title">{html.escape(title)}</{title_tag}>
              <p class="xr-tv-card__summary">{html.escape(summary)}</p>
              <div class="xr-tv-card__links">
                <a
                  class="xr-tv-card__link"
                  href="{watch_url}"
                  target="_blank"
                  rel="noopener noreferrer"
                  data-gtm="xolos-tv-watch"
                  data-gtm-origin="available-{html.escape(slot)}"
                  data-video-id="{suuid}"
                  data-tv-slot="{html.escape(slot)}"
                >{html.escape(c['watch_fallback'])}</a>{profile_anchor}
              </div>
            </div>
          </article>"""


def render_strip(data: dict, lang: str) -> str:
    c = COPY[lang]
    feat = data["items"][0]
    suuid = feat["short_uuid"]
    title = feat[lang]["title"]
    return f"""<!-- XR_TV_STRIP:START -->
      <div class="xr-tv-strip" role="region" aria-label="{html.escape(c['strip_region_label'])}">
        <span class="xr-tv-strip__badge">{html.escape(c['strip_badge'])}</span>
        <a
          class="xr-tv-strip__link"
          href="#{c['section_id']}"
          data-gtm="xolos-tv-banner"
          data-gtm-origin="available-top-strip"
          data-video-id="{suuid}"
        >{html.escape(title)} · {html.escape(c['strip_cta'])}</a>
      </div>
      <!-- XR_TV_STRIP:END -->"""


def render_section(data: dict, lang: str) -> str:
    c = COPY[lang]
    items = data["items"]
    assert len(items) == 3, "Se requieren exactamente 3 estrenos en data/tv-latest.json"
    featured_html = render_card(items[0], lang, is_featured=True)
    rail_html = "\n".join(render_card(it, lang, is_featured=False) for it in items[1:])
    channel_url = html.escape(data["channel_url"])
    return f"""<!-- XR_TV_LATEST:START -->
      <section id="{c['section_id']}" class="xr-tv-latest" aria-labelledby="{c['heading_id']}">
        <div class="xr-tv-latest__inner">
          <header class="xr-tv-latest__header">
            <p class="xr-tv-latest__eyebrow">{html.escape(c['eyebrow'])}</p>
            <h2 id="{c['heading_id']}">{html.escape(c['heading'])}</h2>
            <p class="xr-tv-latest__lead">{html.escape(c['lead'])}</p>
          </header>
          <div class="xr-tv-latest__grid">
{featured_html}
            <div class="xr-tv-latest__rail" role="region" aria-label="{html.escape(c['rail_label'])}">
{rail_html}
            </div>
          </div>
          <div class="xr-tv-latest__footer">
            <a
              class="xr-tv-channel-cta"
              href="{channel_url}"
              target="_blank"
              rel="noopener noreferrer"
              data-gtm="xolos-tv-channel-cta"
              data-gtm-origin="available-latest-block"
            >{html.escape(c['channel_cta'])}</a>
          </div>
        </div>
      </section>
      <!-- XR_TV_LATEST:END -->"""


def find_matching_div(html_text: str, open_tag_pattern: str) -> tuple[int, int, int]:
    """Devuelve (start_idx, content_start_idx, end_idx) del div ignorando comentarios HTML."""
    m = re.search(open_tag_pattern, html_text)
    assert m, f"No se encontró el contenedor esperado: {open_tag_pattern}"
    start = m.start()
    content_start = m.end()
    depth = 1
    pos = content_start
    token_re = re.compile(r"<!--.*?-->|<div\b[^>]*>|</div>", flags=re.S | re.I)
    for tok in token_re.finditer(html_text, pos):
        s = tok.group(0)
        if s.startswith("<!--"):
            continue
        if s.lower().startswith("<div"):
            depth += 1
        else:
            depth -= 1
            if depth == 0:
                return start, content_start, tok.end()
    raise RuntimeError("No se encontró el cierre </div> correspondiente para .puppy-grid")


def extract_cards_and_preserve_comments(inner_html: str) -> tuple[list[str], list[str], list[str]]:
    """Separa comentarios preservados, tarjetas disponibles y tarjetas reservadas sin romper comentarios."""
    comments: list[str] = []

    def _mask(match: re.Match) -> str:
        idx = len(comments)
        comments.append(match.group(0))
        return f"__XR_COMMENT_{idx}__"

    masked = re.sub(r"<!--.*?-->", _mask, inner_html, flags=re.S)

    article_re = re.compile(r'<article\b[^>]*\bdata-profile-status="(?P<status>[^"]+)"[^>]*>.*?</article>', flags=re.S)
    available: list[str] = []
    reserved: list[str] = []
    leading_notes: list[str] = []

    matches = list(article_re.finditer(masked))
    assert len(matches) >= 10, f"Se esperaban perfiles en .puppy-grid, encontrados: {len(matches)}"

    # Preservar comentarios previos al primer perfil real (ej. tarjeta comentada de Tonatiuh)
    prefix = masked[: matches[0].start()]
    for cid in re.findall(r"__XR_COMMENT_(\d+)__", prefix):
        c_raw = comments[int(cid)]
        if "Tonatiuh" in c_raw or "<article" in c_raw:
            leading_notes.append(c_raw)

    for m in matches:
        status = m.group("status")
        block = m.group(0)
        # Restaurar cualquier comentario interno dentro del bloque de la tarjeta
        block = re.sub(r"__XR_COMMENT_(\d+)__", lambda cm: comments[int(cm.group(1))], block)
        if status == "reserved":
            reserved.append(block)
        else:
            available.append(block)

    return leading_notes, available, reserved


def ensure_assets(html_text: str) -> str:
    css_link = '<link rel="stylesheet" href="/css/xolos-tv-latest.css?v=20261216" />'
    js_script = '<script src="/js/xolos-tv-latest.js?v=20261216" defer></script>'

    if "xolos-tv-latest.css" not in html_text:
        html_text, n = re.subn(
            r'(<link\s+rel="stylesheet"\s+href="(?:\.\./)?css/journey\.css[^"]*"\s*/?>)',
            r"\1\n" + css_link,
            html_text,
            count=1,
        )
        assert n == 1, "No se encontró css/journey.css para insertar xolos-tv-latest.css"

    if "xolos-tv-latest.js" not in html_text:
        html_text, n = re.subn(
            r'(<script\s+src="/js/main\.js[^"]*"\s+defer></script>)',
            r"\1\n" + js_script,
            html_text,
            count=1,
        )
        assert n == 1, "No se encontró /js/main.js para insertar xolos-tv-latest.js"

    return html_text


def update_page(data: dict, lang: str) -> None:
    c = COPY[lang]
    path = c["file"]
    txt = path.read_text(encoding="utf-8")

    strip_html = render_strip(data, lang)
    section_html = render_section(data, lang)

    if "<!-- XR_TV_STRIP:START -->" in txt and "<!-- XR_TV_LATEST:START -->" in txt:
        txt = re.sub(
            r"<!-- XR_TV_STRIP:START -->.*?<!-- XR_TV_STRIP:END -->",
            strip_html,
            txt,
            count=1,
            flags=re.S,
        )
        txt = re.sub(
            r"<!-- XR_TV_LATEST:START -->.*?<!-- XR_TV_LATEST:END -->",
            section_html,
            txt,
            count=1,
            flags=re.S,
        )
    else:
        # Primera migración estructural: franja superior + separación disponibles / TV / reservados + retiro del bloque antiguo
        txt = ensure_assets(txt)

        # 1. Insertar franja compacta justo antes de la barra de filtros del catálogo
        txt, n_strip = re.subn(
            r'(<div\s+class="profile-toolbar"\s+data-profile-filters[^>]*>)',
            strip_html + "\n\n      " + r"\1",
            txt,
            count=1,
        )
        assert n_strip == 1, f"No se encontró .profile-toolbar en {path}"

        # 2. Dividir .puppy-grid en Disponibles -> Bloque TV -> Reservados
        g_start, g_inner_start, g_end = find_matching_div(txt, r'<div\s+class="puppy-grid"[^>]*>')
        inner_html = txt[g_inner_start : g_end - len("</div>")]
        leading_notes, avail_cards, res_cards = extract_cards_and_preserve_comments(inner_html)
        assert len(avail_cards) > 0 and len(res_cards) > 0, f"Partición inesperada en {path}"

        leading_block = ("\n".join(leading_notes) + "\n") if leading_notes else ""
        avail_joined = "\n\n".join(avail_cards)
        res_joined = "\n\n".join(res_cards)

        catalog_flow = f"""<div class="xr-catalog-flow" data-xr-catalog-flow data-active-filter="all">
        <div class="xr-catalog-group xr-catalog-group--available" data-xr-group="available">
          <div class="puppy-grid">
{leading_block}{avail_joined}
          </div>
        </div>

        {section_html}

        <div class="xr-catalog-group xr-catalog-group--reserved" data-xr-group="reserved">
          <div class="xr-catalog-group__header">
            <p class="xr-catalog-group__eyebrow">{html.escape(c['reserved_eyebrow'])}</p>
            <h3 class="xr-catalog-group__title">{html.escape(c['reserved_title'])}</h3>
            <p class="xr-catalog-group__lead">{html.escape(c['reserved_lead'])}</p>
          </div>
          <div class="puppy-grid">
{res_joined}
          </div>
        </div>
      </div>"""

        txt = txt[:g_start] + catalog_flow + txt[g_end:]

        # 3. Retirar la sección duplicada antigua al final de la página ("Último The Xolos Ramirez Show")
        old_show_re = re.compile(
            r'\n*<section\s+class="live-show[^"]*">.*?The Xolos Ramirez Show.*?</section>\n*',
            flags=re.S,
        )
        txt, n_removed = old_show_re.subn("\n\n", txt, count=1)
        assert n_removed == 1, f"No se encontró la sección anterior .live-show en {path}"

    path.write_text(txt, encoding="utf-8")
    print(f"UPDATED: {path.relative_to(ROOT)}")


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    for lang in ("es", "en"):
        update_page(data, lang)


if __name__ == "__main__":
    main()
