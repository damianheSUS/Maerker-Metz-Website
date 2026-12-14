// Automatische Prüfung aller Seiten.
// Aufruf im Projektordner:  python3 -m http.server 8123 &   dann   QAURL=http://localhost:8123/ node tools/qa.js
// Ergebnis: Zusammenfassung in der Konsole, Details in qa.json (im aktuellen Ordner).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');
const http = require('http');

const BASE = (process.env.QAURL || 'http://localhost:8123/').replace(/\/?$/, '/');
const ROOT = path.resolve(__dirname, '..');
const MAX_SIZES = 4; // erlaubte Schriftgrößen (ohne Icons und Eingabefelder)
const ALL_W = [320, 360, 375, 390, 430, 768, 1024, 1280, 1440];
const FEW_W = [320, 390, 1280];
const MAIN = ['', 'leistungen/', 'innenausbau/', 'kita-welten/', 'projekte/', 'blog/', 'shop/', 'kontakt/', 'impressum/', 'datenschutz/'];

// alle gebauten Seiten finden
const pages = [];
(function walk(dir, rel) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory() && !/^(\.|node_modules|src|tools|assets|vendor|fonts|img)/.test(e.name)) walk(path.join(dir, e.name), rel + e.name + '/');
    else if (e.name === 'index.html') pages.push(rel);
  }
})(ROOT, '');
pages.sort();

const status = url => new Promise(res => http.get(url, r => { r.resume(); res(r.statusCode); }).on('error', () => res(0)));

async function layoutCheck(p) {
  return p.evaluate(MAX => {
    const vw = window.innerWidth;
    const out = { overflowX: document.documentElement.scrollWidth - vw, outside: [], clipped: [], smallTargets: [], smallInputs: [], sizes: [], fonts: [] };
    const inScroller = el => { for (let a = el.parentElement; a; a = a.parentElement) { const cs = getComputedStyle(a); if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth) return true; } return false; };
    const visible = el => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const name = el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + ' "' + (el.textContent || el.alt || '').trim().slice(0, 40) + '"';
    const sizes = new Set(), fonts = new Set();
    document.querySelectorAll('body *').forEach(el => {
      if (!visible(el) || el.closest('svg')) return;
      const r = el.getBoundingClientRect();
      if ((r.right > vw + 1 || r.left < -1) && !inScroller(el)) out.outside.push(name(el) + ' L' + Math.round(r.left) + ' R' + Math.round(r.right));
      const cs = getComputedStyle(el);
      const hasText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (hasText && el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'auto' && cs.display !== 'inline') out.clipped.push(name(el) + ' sw' + el.scrollWidth + ' cw' + el.clientWidth);
      if (hasText && !el.closest('.fi')) { sizes.add(cs.fontSize); fonts.add(cs.fontFamily.split(',')[0].replace(/"/g, '').trim()); }
    });
    document.querySelectorAll('a, button, .attach, .choice, .pill').forEach(el => {
      if (!visible(el) || el.closest('p, .prose li')) return; // Links im Fließtext sind ausgenommen (WCAG 2.5.8)
      const r = el.getBoundingClientRect();
      if (r.height < 44 || r.width < 44) out.smallTargets.push(name(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    document.querySelectorAll('input:not([type=file]):not([type=radio]), textarea').forEach(el => { const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 16) out.smallInputs.push(el.id + ' ' + fs); });
    out.sizes = [...sizes].sort((a, b) => parseFloat(a) - parseFloat(b));
    out.fonts = [...fonts];
    out.tooManySizes = out.sizes.length > MAX;
    out.notInter = out.fonts.filter(f => f !== 'Inter');
    return out;
  }, MAX_SIZES);
}
const bad = r => r.overflowX || r.outside.length || r.clipped.length || r.smallTargets.length || r.smallInputs.length || r.errors.length || r.tooManySizes || r.notInter.length;

(async () => {
  const b = await chromium.launch();
  const report = { layout: {}, pages: {}, links: [], interaction: {} };
  let failed = false, views = 0;

  /* 1. Darstellung: Hauptseiten in allen Breiten, Projekt- und Blogseiten in drei Breiten */
  for (const w of ALL_W) {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 800 ? 740 : 900 }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: w < 800 });
    for (const pg of pages.filter(x => MAIN.includes(x) || FEW_W.includes(w))) {
      const p = await ctx.newPage();
      const errs = [];
      p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      p.on('pageerror', e => errs.push(e.message));
      p.on('requestfailed', r => errs.push('Laden fehlgeschlagen: ' + r.url()));
      await p.goto(BASE + pg, { waitUntil: 'networkidle' });
      await p.evaluate(() => document.querySelectorAll('.fade, .sec-head').forEach(e => e.classList.add('in')));
      await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
      await p.waitForTimeout(60);
      const r = await layoutCheck(p);
      r.errors = errs;
      views++;
      if (bad(r)) { failed = true; report.layout[`${pg || '/'} @${w}`] = r; }
      await p.close();
    }
    await ctx.close();
  }

  /* 2. Seiteninhalt: eine Überschrift h1, Titel, Beschreibung, strukturierte Daten, Links und Bilder */
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const urls = new Set();
  for (const pg of pages) {
    const p = await ctx.newPage();
    await p.goto(BASE + pg, { waitUntil: 'domcontentloaded' });
    const info = await p.evaluate(() => {
      const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => { try { return JSON.parse(s.textContent)['@type']; } catch (e) { return 'FEHLER'; } });
      const refs = [...document.querySelectorAll('a[href]')].map(a => a.href)
        .concat([...document.querySelectorAll('img')].flatMap(i => [i.src, ...(i.srcset ? i.srcset.split(',').map(s => new URL(s.trim().split(' ')[0], location.href).href) : [])]))
        .concat([...document.querySelectorAll('link[rel=stylesheet],link[rel=icon],link[rel=apple-touch-icon],script[src]')].map(l => l.href || l.src));
      return { h1: document.querySelectorAll('h1').length, title: document.title, desc: (document.querySelector('meta[name=description]') || {}).content || '', canonical: (document.querySelector('link[rel=canonical]') || {}).href || '', ld, refs };
    });
    info.refs.filter(u => u.startsWith(BASE)).forEach(u => urls.add(u.split('#')[0].split('?')[0]));
    delete info.refs;
    const ok = info.h1 === 1 && info.title && info.desc.length > 50 && info.canonical && !info.ld.includes('FEHLER');
    if (!ok) failed = true;
    report.pages[pg || '/'] = ok ? 'ok' : info;
    await p.close();
  }
  for (const u of urls) { const s = await status(u); if (s !== 200) { report.links.push(s + ' ' + u); failed = true; } }

  /* 3. Bedienung auf dem Handy */
  const t = report.interaction;
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'networkidle' });
  t.focusOnLoad = await p.evaluate(() => document.activeElement.tagName) === 'BODY';
  t.noBottomBar = await p.evaluate(() => ![...document.querySelectorAll('body *')].some(e => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.position === 'fixed' && r.bottom >= window.innerHeight - 1 && r.height > 0 && cs.display !== 'none'; }));
  t.noActiveOnHome = await p.$$eval('.subnav [aria-current]', e => e.length === 0);
  await p.evaluate(() => window.scrollTo({ top: 1800, behavior: 'instant' })); await p.waitForTimeout(300);
  t.menuStaysOnTop = await p.evaluate(() => { const h = document.querySelector('.top').getBoundingClientRect(); const n = document.querySelector('.subnav').getBoundingClientRect(); return Math.abs(h.top) < 1 && n.height >= 44 && n.bottom <= h.bottom + 1; });
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  t.reloadAtTop = await p.evaluate(() => Math.round(scrollY)) === 0;
  const p2 = await ctx.newPage();
  await p2.goto(BASE + '#kontakt', { waitUntil: 'networkidle' }); await p2.waitForTimeout(600);
  t.anchorOpensAtTop = await p2.evaluate(() => Math.round(scrollY) === 0 && !location.hash);
  await p2.close();
  await p.tap('.hero-card a[href*="kontakt"]'); await p.waitForURL('**/kontakt/'); await p.waitForTimeout(300);
  t.heroToKontakt = await p.evaluate(() => Math.round(scrollY) === 0 && document.querySelector('.subnav [aria-current]').textContent.trim() === 'Kontakt');
  await p.tap('.subnav a[href*="projekte"]'); await p.waitForURL('**/projekte/');
  t.menuToProjekte = await p.evaluate(() => document.querySelector('.subnav [aria-current]').textContent.trim() === 'Projekte');
  // Filter
  const visibleArts = () => p.$$eval('[data-art]', ts => ts.filter(x => !x.hidden).map(x => x.dataset.art));
  await p.tap('[data-filter="kita"]'); await p.waitForTimeout(150);
  const kita = await visibleArts();
  t.filterKita = kita.length > 0 && kita.every(a => a === 'kita') && p.url().endsWith('?art=kita');
  await p.tap('[data-filter="alle"]'); await p.waitForTimeout(150);
  t.filterAlle = (await visibleArts()).length === await p.$$eval('[data-art]', x => x.length) && !p.url().includes('?');
  await p.goto(BASE + 'projekte/?art=gewerbe', { waitUntil: 'networkidle' });
  const gew = await visibleArts();
  t.filterFromUrl = gew.length > 0 && gew.every(a => a === 'gewerbe') && await p.$eval('[data-filter="gewerbe"]', c => c.getAttribute('aria-pressed') === 'true');
  // Anfrage in drei Schritten
  const step = () => p.$eval('#anfrage', f => +f.dataset.step);
  await p.goto(BASE + 'kontakt/', { waitUntil: 'networkidle' });
  await p.focus('input[name=thema][value=kueche]'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(500);
  t.wzKeyboardStays = await step() === 1;
  await p.tap('label.choice:has(input[value=kita])'); await p.waitForTimeout(600);
  t.wzTapAdvances = await step() === 2;
  t.wzNoKeyboard = await p.evaluate(() => !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName));
  await p.tap('[data-next]'); await p.waitForTimeout(200);
  t.wzNeedsText = await step() === 2;
  await p.tap('[data-back]'); await p.waitForTimeout(200);
  t.wzBack = await step() === 1;
  await p.tap('[data-next]'); await p.waitForTimeout(300);
  await p.fill('#a-text', 'Garderobe mit Bank'); await p.tap('label.pill:has(input[value=bald])');
  await p.tap('[data-next]'); await p.waitForTimeout(300);
  t.wzStep3 = await step() === 3;
  await p.fill('#a-name', 'Test'); await p.fill('#a-kontakt', 'test@example.org');
  await p.tap('[data-send]'); await p.waitForTimeout(600);
  t.wzSent = await p.$eval('#anfrage', f => f.classList.contains('sent') && f.querySelector('[data-summary]').textContent.includes('Kita'));
  await p.goto(BASE + 'kontakt/?thema=kita&produkt=B%C3%BCcherwagen', { waitUntil: 'networkidle' });
  t.wzPreselect = await step() === 2 && (await p.inputValue('#a-text')).includes('Bücherwagen');
  // Bewegung reduzieren: alles sofort sichtbar, keine Animation
  const rctx = await b.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  const rp = await rctx.newPage();
  for (const pg of ['', 'projekte/']) {
    await rp.goto(BASE + pg, { waitUntil: 'networkidle' });
    t['reducedMotion ' + (pg || '/')] = await rp.evaluate(() => [...document.querySelectorAll('.fade, .hero-card, .page-head > *')].every(e => getComputedStyle(e).opacity === '1' && getComputedStyle(e).animationName === 'none'));
  }
  await rctx.close();
  if (Object.values(t).some(v => v !== true)) failed = true;

  await b.close();
  fs.writeFileSync('qa.json', JSON.stringify(report, null, 1));
  const badViews = Object.keys(report.layout);
  console.log(`Darstellung: ${views - badViews.length} von ${views} Seitenansichten ohne Befund`);
  for (const [k, v] of Object.entries(report.layout)) console.log('  ', k, 'overflowX', v.overflowX, 'outside', v.outside.length, 'clipped', v.clipped.length, 'small', v.smallTargets.length, 'smallInputs', v.smallInputs.length, 'errors', v.errors.length, 'sizes', v.sizes.join('/'), 'fonts', v.fonts.join('/'));
  const badPages = Object.entries(report.pages).filter(([, v]) => v !== 'ok');
  console.log(`Seiteninhalt: ${pages.length - badPages.length} von ${pages.length} Seiten in Ordnung`, badPages.length ? JSON.stringify(badPages) : '');
  console.log(`Links und Bilder: ${urls.size} geprüft, ${report.links.length} fehlerhaft`, report.links.join(' '));
  console.log('Bedienung:', JSON.stringify(t));
  console.log(failed ? 'ERGEBNIS: Fehler gefunden (Details in qa.json)' : 'ERGEBNIS: alles in Ordnung');
  process.exit(failed ? 1 : 0);
})();
