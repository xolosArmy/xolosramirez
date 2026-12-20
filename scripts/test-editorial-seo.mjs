import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const metadata = html => html.split('</head>')[0].replace(/<!--[\s\S]*?-->/g, '');
const jsonLd = html => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(match => JSON.parse(match[1]));
const text = html => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const guides = ['blog/precio-xoloitzcuintle.html', 'en/blog/xoloitzcuintli-price.html'];
const catalogs = ['xolos-disponibles.html', 'en/available-xolos.html'];
const commercialTerms = /\badop(?:ci[oó]n(?:es)?|t\w*)\b/i;

test('Commercial metadata uses reservation language, keeping form values and deep links', () => {
  for (const path of ['index.html', 'en/index.html', 'contacto.html', 'en/contact.html', ...catalogs, ...guides, 'testimonios.html']) {
    const head = metadata(read(path));
    const snippets = [...head.matchAll(/<title>.*?<\/title>|<meta\b[^>]*>/gs)].map(m => m[0]);
    assert.doesNotMatch(snippets.join(' '), commercialTerms, path);
    assert.doesNotMatch(JSON.stringify(jsonLd(head)), commercialTerms, path);
  }
  for (const path of ['index.html', 'en/index.html']) assert.match(read(path), /id="adopciones"/);
  assert.match(read('contacto.html'), /<option value="adopcion">Solicitar reserva<\/option>/);
  assert.match(read('en/contact.html'), /<option value="adopcion">Request a reservation<\/option>/);
});

for (const [i, path] of guides.entries()) {
  test(path + ' gives the price and payment terms up front and keeps its canonical language pair', () => {
    const html = read(path);
    const head = metadata(html);
    const url = 'https://xolosramirez.com/' + path;
    assert.ok(head.includes('rel="canonical" href="' + url + '"'));
    for (const [j, locale] of ['es-MX', 'en'].entries()) {
      assert.ok(head.includes('hreflang="' + locale + '" href="https://xolosramirez.com/' + guides[j] + '"'));
    }
    const article = jsonLd(head).flatMap(data => data['@graph'] ?? [data]).find(node => node['@type'] === 'Article');
    assert.equal(article.mainEntityOfPage, url);
    assert.equal(article.headline, text(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)[1]));
    assert.match(article.headline, /M[eé]xico/);
    const intro = text(html.match(/class="post-body"[^>]*>\s*<p>([\s\S]*?)<\/p>/)[1]);
    for (const copy of [intro, article.description]) {
      assert.deepEqual(copy.match(/\$[\d,]+ MXN/g), ['$42,000 MXN', '$15,000 MXN', '$27,000 MXN']);
      assert.match(copy, i ? /installments before delivery/ : /parcialidades antes de la entrega/);
    }
    for (const name of ['description', 'og:description', 'twitter:description']) {
      assert.ok(head.includes('="' + name + '" content="' + article.description + '"'));
    }
    assert.match(html, /Federación Canófila Mexicana \(FCM\)/);
    assert.doesNotMatch(html, /35[,. ]?000/);
  });
}

test('Family heading, visible breadcrumb and structured breadcrumb agree with the generator', () => {
  for (const path of ['testimonios.html', 'scripts/generate-familias.py']) {
    const html = read(path);
    assert.ok(html.includes('<h1>Familias Xolos Ramírez</h1>'));
    assert.ok(html.includes('aria-current="page">Familias Xolos Ramírez</span>'));
    assert.ok(html.includes('"name":"Familias Xolos Ramírez"'));
  }
});

test('The curated TV selection keeps the featured label in both pages and the rotation template', () => {
  const generator = read('scripts/update-tv-latest.py');
  for (const [i, label] of ['Episodio destacado', 'Featured episode'].entries()) {
    const html = read(catalogs[i]);
    const badges = [...html.matchAll(/class="xr-tv-badge xr-tv-badge--primary">([^<]*)</g)];
    assert.deepEqual(badges.map(m => m[1]), [label]);
    assert.ok(generator.includes('"featured_badge": "' + label + '"'));
    assert.ok(html.includes('class="xr-tv-strip" role="region" aria-label="' + label));
  }
});
