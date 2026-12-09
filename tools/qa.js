const { chromium, devices } = require('playwright');
const FILE = process.env.QAURL || ('file://' + require('path').resolve(process.env.QAFILE || 'index.html'));
(async () => {
  const b = await chromium.launch();
  const report = {};
  for (const w of [320, 360, 375, 390, 430, 768, 1024, 1280, 1440]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w < 800 ? 780 : 900 }, deviceScaleFactor: 1, hasTouch: w < 800, isMobile: w < 800 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(FILE); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelectorAll('.reveal').forEach(e => e.classList.add('in')));
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const vw = window.innerWidth, out = { overflowX: document.documentElement.scrollWidth - vw, outside: [], clipped: [], smallTargets: [], smallInputs: [] };
      const isInScroller = el => { for (let a = el.parentElement; a; a = a.parentElement) { const cs = getComputedStyle(a); if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && a.scrollWidth > a.clientWidth) return true; } return false; };
      const visible = el => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const inHidden = el => !!el.closest('.menu:not(.open), .mbar:not(.show), [inert]');
      const name = el => (el.className && typeof el.className === 'string' ? el.tagName.toLowerCase() + '.' + el.className.split(' ')[0] : el.tagName.toLowerCase()) + ' "' + (el.textContent || el.alt || '').trim().slice(0, 40) + '"';
      document.querySelectorAll('body *').forEach(el => {
        if (!visible(el) || inHidden(el) || el.closest('svg')) return;
        const r = el.getBoundingClientRect();
        if ((r.right > vw + 1 || r.left < -1) && !isInScroller(el) && !el.closest('.hero::before')) out.outside.push(name(el) + ' L' + Math.round(r.left) + ' R' + Math.round(r.right));
        const cs = getComputedStyle(el);
        const hasText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        if (hasText && el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'auto' && cs.display !== 'inline') out.clipped.push(name(el) + ' sw' + el.scrollWidth + ' cw' + el.clientWidth);
      });
      document.querySelectorAll('a, button, .chips label, .upload').forEach(el => {
        if (!visible(el) || inHidden(el)) return;
        if (el.closest('p') ) return; // inline text links
        const r = el.getBoundingClientRect();
        if (r.height < 44 || r.width < 44) out.smallTargets.push(name(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      });
      document.querySelectorAll('input:not([type=radio]):not([type=file]), textarea').forEach(el => { const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 16) out.smallInputs.push(el.id + ' ' + fs); });
      return out;
    });
    r.errors = errs;
    report[w] = r;
    if (w === 390 || w === 1440 || w === 320) await p.screenshot({ path: `qa_${w}.png`, fullPage: true });
    await ctx.close();
  }
  // interaction tests on a phone
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage(); await p.goto(FILE); await p.waitForTimeout(300);
  const t = {};
  t.barAtTop = await p.$eval('#mbar', e => e.classList.contains('show'));
  await p.evaluate(() => window.scrollTo({top: document.getElementById('projekte').offsetTop, behavior: 'instant'})); await p.waitForTimeout(500);
  t.barMid = await p.$eval('#mbar', e => e.classList.contains('show'));
  await p.evaluate(() => document.getElementById('kontakt').scrollIntoView({behavior: 'instant'})); await p.waitForTimeout(500);
  t.barAtContact = await p.$eval('#mbar', e => e.classList.contains('show'));
  await p.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'})); await p.waitForTimeout(300);
  await p.tap('#menuOpen'); await p.waitForTimeout(400);
  t.menuOpen = await p.$eval('#menu', e => e.classList.contains('open') && !e.hasAttribute('inert'));
  t.scrollLocked = await p.evaluate(() => getComputedStyle(document.documentElement).overflow === 'hidden');
  t.activeAfterOpen = await p.evaluate(() => document.activeElement && document.activeElement.id);
  await p.screenshot({ path: 'qa_menu.png' });
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  t.menuClosedEsc = await p.$eval('#menu', e => !e.classList.contains('open') && e.hasAttribute('inert'));
  t.unlocked = await p.evaluate(() => getComputedStyle(document.documentElement).overflow !== 'hidden');
  await p.tap('#menuOpen'); await p.waitForTimeout(300);
  await p.tap('.menu-links a[href="#projekte"]'); await p.waitForTimeout(1600);
  t.menuLinkNavigates = await p.evaluate(() => !document.getElementById('menu').classList.contains('open') && Math.abs(document.getElementById('projekte').getBoundingClientRect().top) < 120);
  // filter
  await p.tap('.filters button[data-f="gastro"]'); await p.waitForTimeout(300);
  t.filterGastroVisible = await p.$$eval('#projGrid .proj', els => els.filter(e => getComputedStyle(e).display !== 'none').map(e => e.dataset.c).join(','));
  // keyboard does not auto-open: nothing focused in form on load
  t.focusedOnLoad = await p.evaluate(() => document.activeElement.tagName);
  // form validation + success
  await p.evaluate(() => document.getElementById('kontakt').scrollIntoView());
  await p.fill('#f-name', 'Test'); await p.fill('#f-mail', 'test@example.org'); await p.fill('#f-msg', 'Podest');
  await p.tap('#form button[type=submit]'); await p.waitForTimeout(300);
  t.formSent = await p.$eval('#form', e => e.classList.contains('sent'));
  report.interaction = t;
  await b.close();
  const fs = require('fs'); fs.writeFileSync('qa.json', JSON.stringify(report, null, 1));
  for (const [k, v] of Object.entries(report)) {
    if (k === 'interaction') { console.log('interaction', JSON.stringify(v)); continue; }
    console.log(k, 'overflowX', v.overflowX, 'outside', v.outside.length, 'clipped', v.clipped.length, 'small', v.smallTargets.length, 'smallInputs', v.smallInputs.length, 'errors', v.errors.length);
  }
})();
