// Automatische Prüfung der Startseite.
// Aufruf: python3 -m http.server 8123 &  dann  QAURL=http://localhost:8123/ node tools/qa.js
const { chromium, devices } = require('playwright');
const FILE = process.env.QAURL || ('file://' + require('path').resolve(process.env.QAFILE || 'index.html'));
const MAX_SIZES = 4; // erlaubte Schriftgrößen (ohne Icons und Eingabefelder)

(async () => {
  const b = await chromium.launch();
  const report = {};
  let failed = false;
  for (const w of [320, 360, 375, 390, 430, 768, 1024, 1280, 1440]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 800 ? 740 : 900 }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: w < 800 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push(e.message));
    p.on('requestfailed', r => errs.push('Laden fehlgeschlagen: ' + r.url()));
    await p.goto(FILE, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.querySelectorAll('.fade, .sec-head').forEach(e => e.classList.add('in')));
    await p.waitForTimeout(1500);
    const r = await p.evaluate((MAX) => {
      const vw = window.innerWidth;
      const out = { overflowX: document.documentElement.scrollWidth - vw, outside: [], clipped: [], smallTargets: [], smallInputs: [], fonts: [], sizes: [] };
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
      document.querySelectorAll('a, button, .attach').forEach(el => {
        if (!visible(el) || el.closest('p')) return;
        const r = el.getBoundingClientRect();
        if (r.height < 44 || r.width < 44) out.smallTargets.push(name(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      });
      document.querySelectorAll('input:not([type=file]), textarea').forEach(el => { const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 16) out.smallInputs.push(el.id + ' ' + fs); });
      out.sizes = [...sizes].sort((a, b) => parseFloat(a) - parseFloat(b));
      out.fonts = [...fonts];
      out.tooManySizes = out.sizes.length > MAX;
      out.notInter = out.fonts.filter(f => f !== 'Inter');
      return out;
    }, MAX_SIZES);
    r.errors = errs;
    report[w] = r;
    if (r.overflowX || r.outside.length || r.clipped.length || r.smallTargets.length || r.smallInputs.length || r.errors.length || r.tooManySizes || r.notInter.length) failed = true;
    if (w === 390 || w === 1440) await p.screenshot({ path: `qa_${w}.png`, fullPage: true });
    await ctx.close();
  }

  // Bedienung auf dem Handy
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  await p.goto(FILE, { waitUntil: 'networkidle' });
  const t = {};
  const active = () => p.$eval('.subnav [aria-current="true"]', e => e.dataset.tab).catch(() => null);
  t.focusOnLoad = await p.evaluate(() => document.activeElement.tagName);
  t.noBottomBar = await p.evaluate(() => ![...document.querySelectorAll('body *')].some(e => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.position === 'fixed' && r.bottom >= window.innerHeight - 1 && r.height > 0 && cs.display !== 'none'; }));
  t.activeAtTop = await active();
  await p.evaluate(() => window.scrollTo({ top: document.getElementById('projekte').offsetTop - 80, behavior: 'instant' })); await p.waitForTimeout(300);
  t.menuStaysOnTop = await p.evaluate(() => { const h = document.querySelector('.top').getBoundingClientRect(); const n = document.querySelector('.subnav').getBoundingClientRect(); return Math.abs(h.top) < 1 && n.height >= 44 && n.bottom <= h.bottom + 1; });
  t.activeAtProjects = await active();
  await p.tap('.subnav a[data-tab="kontakt"]'); await p.waitForTimeout(1400);
  t.tapKontaktScrolls = await p.evaluate(() => { const top = document.querySelector('.top').getBoundingClientRect().bottom; const k = document.getElementById('kontakt').getBoundingClientRect().top; return k >= top - 2 && k < top + 60; });
  t.activeAfterTap = await active();
  t.noHashAfterTap = !new URL(p.url()).hash;
  // Neu öffnen: immer ganz oben, auch nach Scrollen und mit #Anker in der Adresse
  await p.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' })); await p.waitForTimeout(200);
  await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  t.reloadAtTop = await p.evaluate(() => Math.round(scrollY)) === 0;
  const p2 = await ctx.newPage(); // neuer Tab mit #Anker in der Adresse
  await p2.goto(FILE.split('#')[0] + '#kontakt', { waitUntil: 'networkidle' }); await p2.waitForTimeout(600);
  t.anchorOpensAtTop = await p2.evaluate(() => Math.round(scrollY) === 0 && !location.hash);
  await p2.close();
  await p.fill('#f-name', 'Test'); await p.fill('#f-contact', 'test@example.org'); await p.fill('#f-msg', 'Podest');
  await p.tap('#form button[type=submit]'); await p.waitForTimeout(300);
  t.formSent = await p.$eval('#form', e => e.classList.contains('sent'));
  // Bewegung reduzieren: alles sofort sichtbar, keine Animation
  const rctx = await b.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  const rp = await rctx.newPage();
  await rp.goto(FILE, { waitUntil: 'networkidle' });
  t.reducedMotionVisible = await rp.evaluate(() => [...document.querySelectorAll('.fade, .hero-card')].every(e => getComputedStyle(e).opacity === '1' && getComputedStyle(e).animationName === 'none'));
  await rctx.close();
  report.interaction = t;
  const okI = t.focusOnLoad === 'BODY' && t.noBottomBar && t.activeAtTop === null && t.menuStaysOnTop && t.activeAtProjects === 'projekte' && t.tapKontaktScrolls && t.activeAfterTap === 'kontakt' && t.formSent && t.reducedMotionVisible && t.noHashAfterTap && t.reloadAtTop && t.anchorOpensAtTop;
  if (!okI) failed = true;

  await b.close();
  require('fs').writeFileSync('qa.json', JSON.stringify(report, null, 1));
  for (const [k, v] of Object.entries(report)) {
    if (k === 'interaction') { console.log('Bedienung', JSON.stringify(v)); continue; }
    console.log(String(k).padStart(4), 'overflowX', v.overflowX, 'outside', v.outside.length, 'clipped', v.clipped.length, 'small', v.smallTargets.length, 'smallInputs', v.smallInputs.length, 'errors', v.errors.length, 'sizes', v.sizes.join('/'), 'fonts', v.fonts.join('/'));
  }
  console.log(failed ? 'ERGEBNIS: Fehler gefunden (Details in qa.json)' : 'ERGEBNIS: alles in Ordnung');
  process.exit(failed ? 1 : 0);
})();
