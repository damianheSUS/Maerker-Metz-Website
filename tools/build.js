#!/usr/bin/env node
// Baut alle Seiten der Vorschau aus src/ (ohne Abhängigkeiten).
// Aufruf im Projektordner:  node tools/build.js
// Ändern: Texte und Daten in src/, Aussehen in assets/site.css, Verhalten in assets/site.js.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const firma = JSON.parse(read('src/firma.json'));
const { startseite, projekte } = JSON.parse(read('src/projekte.json'));
const posts = require('../src/blog.js');
const dims = JSON.parse(read('tools/images.json'));

const SITE = 'https://maerker-metz.de/';                              // spätere Adresse: canonical, strukturierte Daten
const PREVIEW = 'https://damianhesus.github.io/Maerker-Metz-Website/'; // Vorschau: Bilder für geteilte Links
const YEAR = new Date().getFullYear();
const GENERATED = ['leistungen', 'innenausbau', 'kita-welten', 'projekte', 'blog', 'shop', 'kontakt', 'impressum', 'datenschutz'];

/* ---------- Helfer ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Trennstellen für lange Wörter: brechen auf schmalen Handys sauber mit Bindestrich um
const SHY = { Organisationsmöbel: 'Organisations­möbel', Einbaumöbel: 'Einbau­möbel', Podestlandschaften: 'Podest­landschaften', Podestlandschaft: 'Podest­landschaft', Spielhäusern: 'Spiel­häusern', Spielhäuser: 'Spiel­häuser', Doppelwaschtisch: 'Doppel­waschtisch', Dachschräge: 'Dach­schräge' };
const shy = html => html.replace(new RegExp(Object.keys(SHY).join('|'), 'g'), w => SHY[w].replace('\u00AD', '&shy;'));
const ic = n => `<i class="fi fi-${n}" aria-hidden="true"></i>`;
const GO = '<i class="fi fi-angle-small-right go" aria-hidden="true"></i>';
const bySlug = Object.fromEntries(projekte.map(p => [p.slug, p]));
const ART = {
  kita: { label: 'Kita', chip: 'Kitas', thema: 'kita' },
  zuhause: { label: 'Zuhause', chip: 'Zuhause', thema: 'moebel' },
  gewerbe: { label: 'Gewerbe', chip: 'Gewerbe', thema: 'gewerbe' }
};
const themaFor = pr => pr.art !== 'zuhause' ? ART[pr.art].thema
  : pr.slug.startsWith('kueche') ? 'kueche' : pr.slug.startsWith('bad') ? 'bad'
  : ['dachschraege', 'buecherwand'].includes(pr.slug) ? 'einbau' : 'moebel';

function pic(p, base, v) {
  const key = `img/p/${base}-${v}.webp`;
  if (!dims[key]) throw new Error('Bild fehlt: ' + key);
  return { src: p + key, w: dims[key][0], h: dims[key][1] };
}
// kleines Bild in 4:3 (Kacheln, Listen)
const thumb = (p, base, alt = '') => { const t = pic(p, base, 't'); return `<img src="${t.src}" alt="${esc(alt)}" width="${t.w}" height="${t.h}" loading="lazy" decoding="async">`; };
// großes Bild mit srcset (800 / bis 1400, Barwand zusätzlich 1786)
function bigAttrs(p, base, sizes, gross) {
  const m = pic(p, base, 'm'), l = pic(p, base, 'l');
  let set = `${m.src} ${m.w}w`;
  if (l.w > m.w) set += `, ${l.src} ${l.w}w`;
  if (gross) set += `, ${p}img/${gross} ${gross.match(/(\d+)\.webp$/)[1]}w`;
  return `src="${m.src}" srcset="${set}" sizes="${sizes}" width="${l.w}" height="${l.h}"`;
}
const big = (p, base, alt, sizes, { eager = false, gross } = {}) =>
  `<img ${bigAttrs(p, base, sizes, gross)} alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;

const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const business = () => ({
  '@context': 'https://schema.org',
  '@type': 'HomeAndConstructionBusiness',
  '@id': SITE + '#firma',
  name: firma.name,
  legalName: firma.firma,
  description: 'Schreinerei in Velbert: Möbel nach Maß für Zuhause, Gewerbe und Kitas.',
  url: SITE,
  telephone: '+49 2052 3856',
  email: firma.email,
  image: PREVIEW + 'img/og.jpg',
  logo: PREVIEW + 'img/apple-touch-icon.png',
  address: { '@type': 'PostalAddress', streetAddress: firma.strasse, postalCode: firma.plz, addressLocality: firma.ort, addressCountry: 'DE' },
  founder: firma.inhaber.map(name => ({ '@type': 'Person', name })),
  ...(firma.googleProfil ? { hasMap: firma.googleProfil, sameAs: [firma.googleProfil] } : {})
});

/* ---------- Rahmen: Kopf, Menü, Fußzeile ---------- */
const NAV = [
  { key: 'leistungen', href: 'leistungen/', label: 'Leistungen' },
  { key: 'projekte', href: 'projekte/', label: 'Projekte' },
  { key: 'blog', href: 'blog/', label: 'Blog' },
  { key: 'shop', href: 'shop/', label: 'Shop', soon: true },   // nur im großen Menü
  { key: 'kontakt', href: 'kontakt/', label: 'Kontakt' }
];

function layout(pg) {
  const depth = pg.path.split('/').filter(Boolean).length;
  const p = depth ? '../'.repeat(depth) : './';
  const home = depth === 0;
  const title = pg.title ? `${pg.title} – ${firma.name}` : `${firma.name} – Möbel nach Maß aus Velbert`;
  const url = SITE + pg.path;
  const lds = [].concat(pg.ld || []);
  if (pg.crumbs) lds.push({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: pg.crumbs.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + href }))
  });
  const link = n => `<a href="${p}${n.href}"${pg.nav === n.key ? ' aria-current="page"' : ''}><span>${n.label}</span>${n.soon ? '<em class="soon">bald</em>' : ''}</a>`;
  const body = pg.body(p);
  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#F7F5F1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
<meta name="description" content="${esc(pg.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${pg.ogType || 'website'}">
<meta property="og:locale" content="de_DE">
<meta property="og:site_name" content="${esc(firma.name)}">
<meta property="og:title" content="${esc(pg.title || title)}">
<meta property="og:description" content="${esc(pg.desc)}">
<meta property="og:url" content="${PREVIEW + pg.path}">
<meta property="og:image" content="${PREVIEW}img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Schreinerei Märker &amp; Metz – Möbel nach Maß aus Velbert">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${p}img/logo192.webp">
<link rel="apple-touch-icon" href="${p}img/apple-touch-icon.png">
<link rel="preload" href="${p}fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${p}vendor/uicons/uicons-mm.css">
<link rel="stylesheet" href="${p}assets/site.css">
<script>
(function(d,l,h){d.documentElement.classList.add('js');
  /* Die Seite öffnet immer ganz oben: keine gemerkte Scrollposition, kein Sprung zu einem #Anker */
  if('scrollRestoration' in h)h.scrollRestoration='manual';
  if(l.hash&&h.replaceState)h.replaceState(null,'',l.pathname+l.search);
})(document,location,history);
</script>
${lds.map(ld).join('\n')}
</head>
<body>

<header class="top">
  <div class="wrap bar">
    <a class="brand" href="${home ? '#start' : p}" aria-label="${esc(firma.name)}, ${home ? 'zum Anfang' : 'zur Startseite'}"><img src="${p}img/logo192.webp" alt="" width="28" height="28"><span class="brand-txt"><span class="pre">Schreinerei</span> Märker &amp; Metz</span></a>
    <nav class="nav" aria-label="Hauptmenü">
      ${NAV.map(n => link(n)).join('\n      ')}
    </nav>
    <a class="call" href="tel:${firma.telefonLink}" aria-label="Anrufen: ${firma.telefon}">${ic('phone-call')}<span>${firma.telefon}</span></a>
  </div>
  <nav class="subnav wrap" aria-label="Hauptmenü">
    ${NAV.filter(n => !n.soon).map(n => link(n)).join('\n    ')}
  </nav>
</header>

<main>
${body}
</main>

<footer class="foot">
  <div class="wrap">
    <div class="foot-brand">
      <strong>${esc(firma.name)}</strong>
      <span>${esc(firma.strasse)}, ${firma.plz} ${esc(firma.ort)}</span>
      <span class="scribe" aria-hidden="true"></span>
    </div>
    <nav class="foot-links" aria-label="Seiten">
      ${NAV.map(n => `<a href="${p}${n.href}">${n.label}</a>`).join('\n      ')}
    </nav>
    <div class="foot-meta">
      <span>© ${YEAR} ${esc(firma.firma)}</span>
      <nav aria-label="Rechtliches">
        <a href="${p}impressum/">Impressum</a>
        <a href="${p}datenschutz/">Datenschutz</a>
        <a href="https://www.flaticon.com/uicons" target="_blank" rel="noopener">Icons: Flaticon</a>
      </nav>
    </div>
  </div>
</footer>

<script src="${p}assets/site.js" defer></script>
</body>
</html>
`;
}

/* ---------- Bausteine ---------- */
function pageHead(p, crumbs, h1, lead, extra = '') {
  const trail = crumbs.slice(0, -1).map(([l, href], i) => `${i ? ic('angle-small-right') : ''}<a href="${href ? p + href : p}">${esc(l)}</a>`).join('');
  const cur = crumbs[crumbs.length - 1][0];
  // lange Titel stehen auf dem Handy nur in der Überschrift, nicht noch einmal in der Brotkrumenzeile
  return `  <div class="wrap page-head">
    <nav class="crumbs" aria-label="Sie sind hier">${trail}<span class="cur${cur.length > 18 ? ' long' : ''}">${ic('angle-small-right')}<span aria-current="page">${esc(cur)}</span></span></nav>
    <span class="scribe" aria-hidden="true"></span>
    <h1>${h1}</h1>${lead ? `\n    <p class="muted">${lead}</p>` : ''}${extra ? '\n    ' + extra : ''}
  </div>`;
}
const secHead = (title, more) => `<div class="sec-head"><h2>${title}</h2>${more ? `<a href="${more[0]}">${more[1] || 'Alle'}${ic('angle-small-right')}</a>` : ''}</div>`;

const AREAS = {
  innen: {
    href: 'innenausbau/', title: 'Zuhause &amp; Gewerbe', img: 'world_innen.webp',
    alt: 'Hohe Küchenschränke aus dunklem Holz mit Einbaugeräten',
    feat: [['oven', 'Küchen'], ['drawer', 'Einbaumöbel'], ['shop', 'Ladenbau'], ['utensils', 'Gastronomie']]
  },
  kita: {
    href: 'kita-welten/', title: 'Kitas', img: 'world_kita.webp',
    alt: 'Runde Podestinseln mit blauem Bezug in einem Kindergarten',
    feat: [['stairs', 'Podeste'], ['cubes', 'Spielmöbel'], ['clothes-hanger', 'Garderoben'], ['shelves', 'Regale']]
  }
};
const areaCard = (p, k) => { const a = AREAS[k]; return `<a class="card area fade" href="${p}${a.href}">
        <div class="ph"><img src="${p}img/${a.img}" alt="${a.alt}" width="1400" height="700" loading="lazy" decoding="async"></div>
        <div class="area-body">
          <h3 class="area-title">${a.title}${ic('angle-small-right')}</h3>
          <ul class="feat">
            ${a.feat.map(([i, l]) => `<li><span class="ic">${ic(i)}</span>${l}</li>`).join('\n            ')}
          </ul>
        </div>
      </a>`; };

const STEPS = [
  ['comments', 'Gespräch', 'Sie erzählen uns, was Sie brauchen.', 'Am Telefon, per Nachricht oder bei Ihnen vor Ort. Fotos und Ideen helfen.'],
  ['ruler-combined', 'Aufmaß &amp; Angebot', 'Wir messen vor Ort und planen.', 'Wir messen genau und planen. Dann wissen Sie, womit Sie rechnen können.'],
  ['tools', 'Bau &amp; Montage', 'Gebaut in Velbert, montiert von uns.', 'Gebaut in unserer Werkstatt in Velbert, montiert von uns.']
];
const steps = long => `<ol class="card list steps fade">
      ${STEPS.map(([i, t, s, l]) => `<li class="row"><span class="ic">${ic(i)}</span><div class="txt"><h3>${t}</h3><span class="small muted">${long ? l : s}</span></div></li>`).join('\n      ')}
    </ol>`;

const tile = (p, pr) => `<a class="tile fade" href="${p}projekte/${pr.slug}/" data-art="${pr.art}">
        <div class="ph">${thumb(p, pr.slug + '-1')}</div>
        <h3>${shy(esc(pr.titel))}</h3>
        <span class="small">${esc(pr.ort)}</span>
      </a>`;
const tiles = (p, list, cls = '') => `<div class="tiles${cls ? ' ' + cls : ''}">
      ${list.map(pr => tile(p, pr)).join('\n      ')}
    </div>`;

const refs = () => `<ul class="refs fade" aria-label="Referenzen">
      ${firma.referenzen.map(r => `<li>${esc(r)}</li>`).join('\n      ')}
    </ul>`;
// Bewertung auf Google: Durchschnitt aus src/firma.json, verlinkt auf das Profil; Sterne anteilig gefüllt
const rate = v => `<span class="rate" style="--v:${v}" aria-hidden="true"><span>${ic('star-solid').repeat(5)}</span><span class="on">${ic('star-solid').repeat(5)}</span></span>`;
const googleRow = () => {
  if (!firma.googleSterne || !firma.googleProfil) return '';
  const v = String(firma.googleSterne).replace('.', ',');
  return `<a class="row" href="${esc(firma.googleProfil)}" target="_blank" rel="noopener" aria-label="${v} von 5 Sternen bei Google, Bewertungen ansehen"><span class="ic score">${v}</span><div class="txt"><span class="small muted">Bewertung auf Google</span>${rate(firma.googleSterne)}</div>${GO}</a>`;
};
const refsSection = () => `  <section class="wrap">
    ${secHead('Referenzen')}
    <p class="muted lead">Eine Auswahl unserer Auftraggeber.</p>
    ${refs()}${googleRow() ? `
    <div class="card list rating-card fade">
      ${googleRow()}
    </div>` : ''}
  </section>`;

// Bewertungen: nur mit echten Daten aus src/firma.json
function reviews() {
  if (!firma.bewertungen.length) return '';
  const star = ic('star-solid');
  return `  <section class="wrap">
    ${secHead('Das sagen unsere Kunden', firma.googleProfil ? [firma.googleProfil, 'Google'] : null)}
    <div class="reviews">
      ${firma.bewertungen.map(b => `<figure class="card review fade">
        <div class="stars" aria-label="${b.sterne} von 5 Sternen">${star.repeat(b.sterne)}</div>
        <blockquote class="small"><p>${esc(b.text)}</p></blockquote>
        <figcaption class="small muted">${esc(b.name)} · Google</figcaption>
      </figure>`).join('\n      ')}
    </div>
  </section>`;
}

const contactRows = (p, withRating = false) => `<div class="card list fade">
        <a class="row" href="tel:${firma.telefonLink}"><span class="ic">${ic('phone-call')}</span><div class="txt"><span class="small muted">Telefon</span><h3>${firma.telefon}</h3></div>${GO}</a>
        <a class="row" href="mailto:${firma.email}"><span class="ic">${ic('envelope')}</span><div class="txt"><span class="small muted">E-Mail</span><h3>${firma.email}</h3></div>${GO}</a>
        <a class="row" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(`${firma.strasse}, ${firma.plz} ${firma.ort}`)}" target="_blank" rel="noopener"><span class="ic">${ic('map-marker')}</span><div class="txt"><span class="small muted">Werkstatt</span><h3>${esc(firma.strasse)}, ${esc(firma.ort)}</h3><span class="small muted">${esc(firma.zufahrt)}</span></div>${GO}</a>${withRating && googleRow() ? '\n        ' + googleRow() : ''}
      </div>`;

const cta = (p, thema, h2 = 'Was dürfen wir für Sie bauen?', text = 'Erzählen Sie uns in drei kurzen Schritten von Ihrer Idee. Fotos helfen uns dabei.') =>
  `<div class="cta fade">
      <span class="scribe" aria-hidden="true"></span>
      <h2>${h2}</h2>
      <p>${text}</p>
      <div class="actions">
        <a class="btn btn-white" href="${p}kontakt/${thema ? '?thema=' + thema : ''}">${ic('paper-plane')}Anfrage starten</a>
        <a class="btn btn-glass" href="tel:${firma.telefonLink}">${ic('phone-call')}Anrufen</a>
      </div>
    </div>`;
const ctaSection = (...a) => `  <section class="wrap">
    ${cta(...a)}
  </section>`;

const postRow = (p, b) => `<a class="row" href="${p}blog/${b.slug}/">${thumb(p, b.bild).replace('<img ', '<img class="thumb" ')}<div class="txt"><h3>${esc(b.titel)}</h3><span class="small muted">${esc(b.kategorie)} · ${b.minuten} Min.</span></div>${GO}</a>`;

const SHOP = [
  { name: 'Bücherwagen', bild: 'organisationsmoebel-1', text: 'Aus Holz, auf Rollen.' },
  { name: 'Rollschrank', bild: 'organisationsmoebel-2', text: 'Mit vielen Schubladen.' },
  { name: 'Spielküche', bild: 'spielmoebel-1', text: 'Aus Holz, mit Herd und Spüle.' },
  { name: 'Kaufladen', bild: 'spielmoebel-2', text: 'Aus Holz, mit Regalen.' }
];
const shopRow = p => `<div class="card list fade">
      <a class="row" href="${p}shop/"><span class="ic">${ic('shopping-bag')}</span><div class="txt"><h3>Kita-Möbel im Shop<em class="soon">bald</em></h3><span class="small muted">${SHOP.map(s => s.name).join(', ')}</span></div>${GO}</a>
    </div>`;

/* ---------- Seiten ---------- */
const pages = [];

// Startseite
pages.push({
  path: '', nav: '',
  desc: 'Schreinerei in Velbert: Küchen, Einbaumöbel, Laden- und Gastronomiebau sowie Kita-Einrichtungen. Geplant, gebaut und montiert von Märker & Metz.',
  ld: business(),
  body: p => `  <section id="start" class="wrap hero">
    <div class="hero-img ph"><img src="${p}img/hero-1300.webp" srcset="${p}img/hero-900.webp 900w, ${p}img/hero-1300.webp 1300w, ${p}img/hero-1786.webp 1786w" sizes="(min-width:1100px) 690px, (min-width:760px) 62vw, calc(100vw - 32px)" alt="Barwand mit Weinregal und Schubladenschrank aus Holz in einem Restaurant" width="1786" height="1168" fetchpriority="high"></div>
    <div class="hero-card">
      <span class="scribe" aria-hidden="true"></span>
      <h1>Möbel nach Maß aus Velbert.</h1>
      <p>Wir planen, bauen und montieren Möbel für Zuhause, Gewerbe und Kitas.</p>
      <div class="actions">
        <a class="btn btn-white" href="tel:${firma.telefonLink}">${ic('phone-call')}Anrufen</a>
        <a class="btn btn-glass" href="${p}kontakt/">${ic('comment')}Nachricht</a>
      </div>
    </div>
  </section>

  <section id="leistungen" class="wrap">
    ${secHead('Leistungen', [p + 'leistungen/', 'Mehr'])}
    <div class="two">
      ${areaCard(p, 'innen')}
      ${areaCard(p, 'kita')}
    </div>
  </section>

  <section id="ablauf" class="wrap">
    ${secHead('So läuft es ab')}
    ${steps(false)}
  </section>

  <section id="projekte" class="wrap">
    ${secHead('Projekte', [p + 'projekte/'])}
    ${tiles(p, startseite.map(s => bySlug[s]))}
  </section>

${refsSection()}
${reviews()}
  <section id="ueber-uns" class="wrap">
    ${secHead('Über uns')}
    <p class="muted lead">Zwei Schreiner, eine Werkstatt in Velbert. Sie sprechen immer direkt mit uns.</p>
    <div class="people">
      <!-- PLATZHALTER: Porträtfoto und Zitat von Michael Märker folgen -->
      <figure class="card person fade">
        <div class="portrait" aria-hidden="true"><span>MM</span></div>
        <figcaption>
          <h3>Michael Märker</h3>
          <span class="small muted">Schreiner, Inhaber</span>
          <p class="small quote">„Wir bauen nur, was wir selbst gut finden.“</p>
        </figcaption>
      </figure>
      <!-- PLATZHALTER: Porträtfoto und Zitat von Claudius Metz folgen -->
      <figure class="card person fade">
        <div class="portrait" aria-hidden="true"><span>CM</span></div>
        <figcaption>
          <h3>Claudius Metz</h3>
          <span class="small muted">Schreiner, Inhaber</span>
          <p class="small quote">„Am schönsten ist der Moment, wenn alles passt.“</p>
        </figcaption>
      </figure>
    </div>
  </section>

  <div class="wrap split">
  <section id="neues">
    ${secHead('Neues aus der Werkstatt', [p + 'blog/'])}
    <div class="card list fade">
      ${posts.slice(0, 2).map(b => postRow(p, b)).join('\n      ')}
    </div>
  </section>

  <section id="shop">
    ${secHead('Shop')}
    ${shopRow(p)}
  </section>
  </div>

  <section id="kontakt" class="wrap">
    ${secHead('Kontakt')}
    <div class="contact">
      ${contactRows(p)}
      ${cta(p, '')}
    </div>
  </section>`
});

// Leistungen
const crumbsL = [['Start', ''], ['Leistungen', 'leistungen/']];
pages.push({
  path: 'leistungen/', nav: 'leistungen', title: 'Leistungen',
  desc: 'Möbel nach Maß aus Velbert: Küchen, Einbaumöbel, Bäder, Laden- und Gastronomiebau sowie Podeste, Spielmöbel und Garderoben für Kitas.',
  crumbs: crumbsL,
  body: p => `${pageHead(p, crumbsL, 'Leistungen', 'Wir planen, bauen und montieren Möbel nach Maß. Für Zuhause, für Gewerbe und für Kitas.')}

  <section class="wrap">
    <div class="two">
      ${areaCard(p, 'innen')}
      ${areaCard(p, 'kita')}
    </div>
  </section>

  <section class="wrap">
    ${secHead('So läuft es ab')}
    ${steps(true)}
  </section>

${refsSection()}

${ctaSection(p, '')}`
});

// Zuhause & Gewerbe, Kitas
function areaPage(o) {
  const crumbs = [['Start', ''], ['Leistungen', 'leistungen/'], [o.name, o.path]];
  pages.push({
    path: o.path, nav: 'leistungen', title: o.name, desc: o.desc, crumbs,
    body: p => `${pageHead(p, crumbs, esc(o.name), o.lead)}

  <section class="wrap">
    <div class="lead-img ph"><img src="${p}img/${o.img}" alt="${o.alt}" width="1400" height="700" fetchpriority="high"></div>
  </section>

  <section class="wrap">
    ${secHead('Was wir bauen')}
    <ul class="card list fade">
      ${o.rows.map(([i, t, s]) => `<li class="row"><span class="ic">${ic(i)}</span><div class="txt"><h3>${t}</h3><span class="small muted">${s}</span></div></li>`).join('\n      ')}
    </ul>
  </section>

  <section class="wrap">
    ${secHead('Projekte', [p + 'projekte/' + (o.filter ? '?art=' + o.filter : '')])}
    ${tiles(p, o.projekte.map(s => bySlug[s]))}
  </section>
${o.extra ? o.extra(p) + '\n' : ''}
${refsSection()}

${ctaSection(p, o.thema)}`
  });
}
areaPage({
  path: 'innenausbau/', name: 'Zuhause & Gewerbe', img: 'world_innen.webp',
  alt: 'Hohe Küchenschränke aus dunklem Holz mit Einbaugeräten',
  desc: 'Küchen, Einbaumöbel, Bäder und Wohnmöbel nach Maß. Dazu Theken, Regale und Einrichtungen für Läden und Gastronomie. Schreinerei Märker & Metz aus Velbert.',
  lead: 'Küchen, Einbaumöbel und Bäder für Ihr Zuhause. Theken, Regale und Gasträume für Läden und Gastronomie.',
  rows: [
    ['oven', 'Küchen', 'Geplant für Ihren Raum, gebaut in unserer Werkstatt.'],
    ['drawer', 'Einbaumöbel', 'Schränke, Regale und Betten, die genau in Nischen und Schrägen passen.'],
    ['bath', 'Bäder', 'Waschtische und Unterschränke nach Maß.'],
    ['sofa', 'Wohnmöbel', 'Tische, Lowboards und Sideboards, auch aus Massivholz.'],
    ['shop', 'Ladenbau', 'Theken, Regale und Vitrinen.'],
    ['utensils', 'Gastronomie', 'Theken, Barwände und Tische für Gasträume.']
  ],
  projekte: ['kueche-dunkles-holz', 'cafe-theke', 'bad-gelb', 'barwand', 'wohnzimmer-massivholz', 'gastraum'],
  thema: ''
});
areaPage({
  path: 'kita-welten/', name: 'Kitas', img: 'world_kita.webp', filter: 'kita',
  alt: 'Runde Podestinseln mit blauem Bezug in einem Kindergarten',
  desc: 'Podestlandschaften, Spielhäuser, Spielmöbel, Garderoben und Organisationsmöbel für Kitas. Robust gebaut und für Ihre Räume geplant. Schreinerei Märker & Metz aus Velbert.',
  lead: 'Podeste, Spielmöbel und Garderoben für Kitas. Robust gebaut und genau für Ihre Räume geplant.',
  rows: [
    ['stairs', 'Podestlandschaften', 'Ebenen zum Klettern, Spielen und Ausruhen, mit Stauraum darunter.'],
    ['home', 'Spielhäuser und Bühnen', 'Häuser, Treppen, Höhlen und Theaterbühnen.'],
    ['cubes', 'Spielmöbel', 'Spielküche, Kaufladen und Motorikwand.'],
    ['clothes-hanger', 'Garderoben', 'Mit Fächern, Haken und Bank.'],
    ['shelves', 'Organisationsmöbel', 'Bücherwagen, Rollschränke und Regale.']
  ],
  projekte: ['podestlandschaft-rutsche', 'theaterbuehne', 'spielhaus-treppe', 'podest-spielhaeuser', 'garderoben', 'spielmoebel'],
  extra: p => `  <section class="wrap">
    ${secHead('Shop')}
    ${shopRow(p)}
  </section>`,
  thema: 'kita'
});

// Projekte: Übersicht mit Filter (Reihenfolge abwechselnd Kita, Zuhause, Gewerbe)
const mixed = (() => {
  const g = { kita: [], zuhause: [], gewerbe: [] };
  projekte.forEach(pr => g[pr.art].push(pr));
  const out = [];
  while (out.length < projekte.length) ['kita', 'zuhause', 'gewerbe'].forEach(a => { if (g[a].length) out.push(g[a].shift()); });
  return out;
})();
const crumbsP = [['Start', ''], ['Projekte', 'projekte/']];
pages.push({
  path: 'projekte/', nav: 'projekte', title: 'Projekte',
  desc: 'Projekte der Schreinerei Märker & Metz: Podestlandschaften und Spielmöbel für Kitas, Küchen und Möbel für Zuhause, Theken und Gasträume für Gewerbe.',
  crumbs: crumbsP,
  body: p => `${pageHead(p, crumbsP, 'Projekte', 'Eine Auswahl unserer Arbeiten für Kitas, Zuhause und Gewerbe.')}

  <section class="wrap">
    <div class="chips" role="group" aria-label="Projekte filtern">
      <button class="chip" type="button" data-filter="alle" aria-pressed="true">Alle</button>
      ${Object.entries(ART).map(([k, a]) => `<button class="chip" type="button" data-filter="${k}" aria-pressed="false">${a.chip}</button>`).join('\n      ')}
    </div>
    ${tiles(p, mixed)}
  </section>

${ctaSection(p, '')}`
});

// Projektseiten
projekte.forEach(pr => {
  const path = `projekte/${pr.slug}/`;
  const crumbs = [...crumbsP, [pr.titel, path]];
  const facts = [...new Set([ART[pr.art].label, pr.ort])];
  const same = projekte.filter(x => x.art === pr.art);
  const k = same.indexOf(pr);
  const similar = [1, 2, 3, 4].map(j => same[(k + j) % same.length]).filter((x, i, a) => x !== pr && a.indexOf(x) === i);
  const sizes = '(min-width:1080px) 1032px, (min-width:760px) calc(100vw - 56px), calc(100vw - 32px)'; // in einer Reihe kann ein Foto die ganze Breite haben
  pages.push({
    path, nav: 'projekte', title: pr.titel, crumbs,
    desc: `${pr.titel}: ${pr.text} Gebaut von der Schreinerei Märker & Metz aus Velbert.`,
    body: p => `${pageHead(p, crumbs, shy(esc(pr.titel)), esc(pr.text), `<div class="facts">${facts.map(f => `<span class="tag">${esc(f)}</span>`).join('')}</div>`)}

  <section class="wrap" aria-label="Fotos">
    <div class="pics">
      ${pr.bilder.map((b, i) => `<figure class="fade" style="--r:${(dims[`img/p/${pr.slug}-${i + 1}-l.webp`][0] / dims[`img/p/${pr.slug}-${i + 1}-l.webp`][1]).toFixed(3)}">${big(p, `${pr.slug}-${i + 1}`, b.alt, sizes, { eager: i === 0, gross: b.gross })}</figure>`).join('\n      ')}
    </div>
  </section>

  <section class="wrap">
    ${secHead('Ähnliche Projekte', [p + 'projekte/?art=' + pr.art])}
    ${tiles(p, similar, 'similar')}
  </section>

${ctaSection(p, themaFor(pr))}`
  });
});

// Blog
const crumbsB = [['Start', ''], ['Blog', 'blog/']];
const fillImgs = (p, html) => html.replace(/<img src="\{\{img:([a-z0-9-]+)\}\}"/g, (_, base) => `<img ${bigAttrs(p, base, '(min-width:760px) 600px, calc(100vw - 32px)')}`);
pages.push({
  path: 'blog/', nav: 'blog', title: 'Neues aus der Werkstatt',
  desc: 'Ideen, Tipps und Einblicke aus der Schreinerei Märker & Metz in Velbert: Stauraum, Küchen und Theken nach Maß, Podeste und Garderoben für Kitas.',
  crumbs: crumbsB,
  body: p => `${pageHead(p, crumbsB, 'Neues aus der Werkstatt', 'Ideen, Tipps und Einblicke aus unserer Schreinerei.')}

  <section class="wrap">
    <div class="tiles wide">
      ${posts.map(b => `<a class="tile fade" href="${p}blog/${b.slug}/">
        <div class="ph">${thumb(p, b.bild)}</div>
        <div class="meta"><span class="tag">${esc(b.kategorie)}</span><span class="small">${b.minuten} Min. Lesezeit</span></div>
        <h3>${esc(b.titel)}</h3>
        <span class="small">${esc(b.teaser)}</span>
      </a>`).join('\n      ')}
    </div>
  </section>

${ctaSection(p, '')}`
});
posts.forEach(b => {
  const path = `blog/${b.slug}/`;
  const crumbs = [...crumbsB, [b.titel, path]];
  pages.push({
    path, nav: 'blog', title: b.titel, desc: b.teaser, crumbs, ogType: 'article',
    ld: {
      '@context': 'https://schema.org', '@type': 'BlogPosting',
      headline: b.titel, description: b.teaser, inLanguage: 'de-DE',
      image: PREVIEW + `img/p/${b.bild}-l.webp`,
      mainEntityOfPage: SITE + path,
      author: { '@type': 'Organization', name: firma.name, url: SITE },
      publisher: { '@id': SITE + '#firma', '@type': 'Organization', name: firma.name, logo: { '@type': 'ImageObject', url: PREVIEW + 'img/apple-touch-icon.png' } }
    },
    body: p => `${pageHead(p, crumbs, shy(esc(b.titel)), esc(b.teaser), `<div class="facts"><span class="tag">${esc(b.kategorie)}</span><span class="tag">${b.minuten} Min. Lesezeit</span></div>`)}

  <section class="wrap post">
    <div class="post-cover ph">${big(p, b.bild, projekte.flatMap(pr => pr.bilder.map((x, i) => [`${pr.slug}-${i + 1}`, x.alt])).find(([k]) => k === b.bild)[1], '(min-width:900px) 832px, calc(100vw - 32px)', { eager: true })}</div>
    <article class="prose">${fillImgs(p, b.html)}
    </article>
  </section>

${ctaSection(p, ({ Kitas: 'kita', Küchen: 'kueche', Gewerbe: 'gewerbe' })[b.kategorie] || 'einbau')}

  <section class="wrap">
    ${secHead('Weitere Beiträge', [p + 'blog/'])}
    <div class="card list fade">
      ${posts.filter(x => x !== b).map(x => postRow(p, x)).join('\n      ')}
    </div>
  </section>`
  });
});

// Shop (bald)
const crumbsS = [['Start', ''], ['Shop', 'shop/']];
pages.push({
  path: 'shop/', nav: 'shop', title: 'Shop für Kita-Möbel',
  desc: 'Bald im Shop: Kita-Möbel aus der Werkstatt von Märker & Metz, wie Bücherwagen, Rollschrank, Spielküche und Kaufladen. Schon jetzt auf Anfrage.',
  crumbs: crumbsS,
  body: p => `${pageHead(p, crumbsS, 'Shop<em class="soon">bald</em>', 'Bald finden Sie hier Kita-Möbel aus unserer Werkstatt. Schon jetzt können Sie jedes Stück bei uns anfragen.')}

  <section class="wrap">
    <div class="tiles">
      ${SHOP.map(s => `<div class="tile fade">
        <div class="ph">${thumb(p, s.bild, s.name)}<em class="soon">bald</em></div>
        <h3>${s.name}</h3>
        <span class="small">${s.text}</span>
        <a class="btn btn-ghost" href="${p}kontakt/?thema=kita&amp;produkt=${encodeURIComponent(s.name)}">Anfragen</a>
      </div>`).join('\n      ')}
    </div>
  </section>

${ctaSection(p, 'kita', 'Etwas anderes für Ihre Kita?', 'Wir bauen auch Podeste, Garderoben und Spielhäuser nach Maß. Erzählen Sie uns, was Sie brauchen.')}`
});

// Kontakt mit Anfrage in drei Schritten
const crumbsK = [['Start', ''], ['Kontakt', 'kontakt/']];
const THEMEN = [['kueche', 'oven', 'Küche'], ['einbau', 'drawer', 'Einbaumöbel'], ['bad', 'bath', 'Bad'], ['moebel', 'sofa', 'Möbel'],
  ['kita', 'child-head', 'Kita'], ['gewerbe', 'shop', 'Laden &amp; Gastro'], ['anderes', 'sparkles', 'Etwas anderes']];
const ZEIT = [['bald', 'So bald wie möglich'], ['monate', 'In den nächsten Monaten'], ['offen', 'Noch offen']];
pages.push({
  path: 'kontakt/', nav: 'kontakt', title: 'Kontakt und Anfrage',
  desc: 'Anfrage an die Schreinerei Märker & Metz in Velbert: in drei kurzen Schritten, per Telefon 02052 3856 oder per E-Mail.',
  crumbs: crumbsK, ld: business(),
  body: p => `${pageHead(p, crumbsK, 'Kontakt', 'Rufen Sie an oder schreiben Sie uns. Wir melden uns bei Ihnen.')}

  <section class="wrap">
    <div class="contact contact-page">
      <form class="card wizard" id="anfrage" data-step="1" novalidate>
        <div class="wz-top">
          <span class="small muted" data-count aria-live="polite">Schritt 1 von 3</span>
          <div class="wz-bar" aria-hidden="true"><span></span></div>
        </div>

        <fieldset class="wz-step on" data-step="1">
          <legend><h2 tabindex="-1">Worum geht es?</h2></legend>
          <div class="choices">
            ${THEMEN.map(([v, i, l]) => `<label class="choice"><input type="radio" name="thema" value="${v}" required><span class="ic">${ic(i)}</span>${shy(l)}</label>`).join('\n            ')}
          </div>
        </fieldset>

        <fieldset class="wz-step" data-step="2">
          <legend><h2 tabindex="-1">Was soll entstehen?</h2></legend>
          <div class="field"><label for="a-text">Ihre Idee in ein paar Sätzen</label><textarea id="a-text" name="nachricht" required placeholder="Zum Beispiel: Schrank für die Nische im Flur, etwa 2 Meter breit"></textarea></div>
          <label class="attach">${ic('camera')}<span data-files>Fotos hinzufügen</span><span class="opt">optional</span><input type="file" name="fotos" accept="image/*" multiple></label>
          <div class="field"><label for="a-ort">Ort <span class="opt">optional</span></label><input id="a-ort" name="ort" type="text" autocomplete="address-level2"></div>
          <div class="field" role="radiogroup" aria-labelledby="a-zeit">
            <span class="lbl" id="a-zeit">Wann soll es losgehen? <span class="opt">optional</span></span>
            <div class="pills">
              ${ZEIT.map(([v, l]) => `<label class="pill"><input type="radio" name="zeitraum" value="${v}">${l}</label>`).join('\n              ')}
            </div>
          </div>
        </fieldset>

        <fieldset class="wz-step" data-step="3">
          <legend><h2 tabindex="-1">Wie erreichen wir Sie?</h2></legend>
          <div class="field"><label for="a-name">Name</label><input id="a-name" name="name" type="text" autocomplete="name" required></div>
          <div class="field"><label for="a-kontakt">E-Mail oder Telefon</label><input id="a-kontakt" name="kontakt" type="text" autocomplete="email" required></div>
          <p class="small muted note">Wir nutzen Ihre Angaben nur für Ihre Anfrage. <a href="${p}datenschutz/">Datenschutz</a></p>
        </fieldset>

        <div class="wz-nav">
          <button class="btn btn-ghost" type="button" data-back hidden>${ic('arrow-small-left')}Zurück</button>
          <button class="btn btn-blue" type="button" data-next>Weiter${ic('arrow-small-right')}</button>
          <button class="btn btn-blue" type="submit" data-send hidden>${ic('paper-plane')}Senden</button>
        </div>
        <p class="small" data-error role="alert" hidden>Das hat leider nicht geklappt. Bitte versuchen Sie es noch einmal oder rufen Sie uns an: ${firma.telefon}</p>

        <div class="done" role="status">
          <span class="ic">${ic('check')}</span>
          <h3>Danke, wir melden uns.</h3>
          <div class="summary" data-summary></div>
          <p class="small muted">Vorschau: Es wurde nichts gesendet.</p>
        </div>
      </form>

      ${contactRows(p, true)}
    </div>
  </section>`
});

// Impressum, Datenschutz
function legal(slug, name, file, notice, desc) {
  const crumbs = [['Start', ''], [name, slug + '/']];
  const html = read(file);
  pages.push({
    path: slug + '/', nav: '', title: name, desc, crumbs,
    body: p => `${pageHead(p, crumbs, name, '')}

  <section class="wrap">
    <div class="prose legal">${notice ? `
      <div class="notice">${ic('document')}<p>${notice}</p></div>` : ''}
      ${html}
    </div>
  </section>`
  });
}
legal('impressum', 'Impressum', 'src/rechtliches/impressum.html', '',
  'Impressum der Märker & Metz GbR, Kohlenstraße 25, 42555 Velbert: Kontakt, Umsatzsteuer-ID und Angaben zum Handwerk.');
// Hinweis nur in der Vorschau: Sie liegt bis zum Start bei GitHub Pages, die Erklärung gilt für maerker-metz.de
legal('datenschutz', 'Datenschutz', 'src/rechtliches/datenschutz.html',
  'Vorschau: Bis zum Start liegt diese Vorschau bei GitHub Pages (GitHub, Inc., USA) und dient nur der Abstimmung. Die Erklärung unten gilt für die Website maerker-metz.de.',
  'Datenschutzerklärung der Märker & Metz GbR in Velbert: welche Daten wir erheben, wofür wir sie nutzen und welche Rechte Sie haben.');

/* ---------- Schreiben ---------- */
for (const d of GENERATED) fs.rmSync(path.join(ROOT, d), { recursive: true, force: true });
let bytes = 0;
for (const pg of pages) {
  const out = path.join(ROOT, pg.path, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const html = layout(pg);
  fs.writeFileSync(out, html);
  bytes += html.length;
}
console.log(`${pages.length} Seiten gebaut (${Math.round(bytes / 1024)} KB HTML).`);
