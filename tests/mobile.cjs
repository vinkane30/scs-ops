// Phone checks: Android installability, share sheet for PDF/backup, iPhone + Android screen layouts.
// Run after tests/e2e.cjs (uses its backup file). Server on :8765.
const { chromium, devices } = require('playwright');
const fs = require('fs'); const path = require('path');
const BASE = process.env.BASE || 'http://localhost:8765/'; const OUT = path.join(__dirname, '..', 'example-output');
const BK = path.join(OUT, 'CONTOH-backup.json');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };

(async () => {
  const browser = await chromium.launch();

  // ---- Android (Chrome): installable as an app?
  const actx = await browser.newContext({ ...devices['Pixel 7'] });
  const ap = await actx.newPage(); const errs = []; ap.on('pageerror', (e) => errs.push(e.message));
  await ap.goto(BASE + 'index.html'); await ap.waitForSelector('body.ready');
  await ap.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  const cdp = await actx.newCDPSession(ap);
  const inst = await cdp.send('Page.getInstallabilityErrors');
  ok(inst.installabilityErrors.length === 0, 'Android: Chrome reports the app as installable' + (inst.installabilityErrors.length ? ' — ' + JSON.stringify(inst.installabilityErrors) : ''));
  const man = await cdp.send('Page.getAppManifest');
  ok(man.errors.length === 0 && /SCS Operations/.test(man.data), 'Android: app manifest loads without errors');
  for (const f of ['icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png']) {
    const r = await ap.evaluate(async (u) => { const x = await fetch(u); return { ok: x.ok, type: x.headers.get('content-type') || '' }; }, BASE + f);
    ok(r.ok && r.type.includes('png'), 'Icon available: ' + f);
  }
  // restore the example project and check share sheet use for the PDF
  await ap.goto(BASE + 'index.html#/backup'); ap.on('dialog', (d) => d.accept());
  await ap.setInputFiles('[data-restore]', BK); await ap.waitForTimeout(500);
  await ap.evaluate(() => {
    window.__shared = [];
    navigator.canShare = (d) => !!(d && d.files);
    navigator.share = async (d) => { window.__shared.push({ name: d.files[0].name, type: d.files[0].type, size: d.files[0].size }); };
  });
  await ap.goto(BASE + 'index.html#/'); await ap.waitForSelector('.proj'); await ap.click('.proj');
  await ap.waitForSelector('#pdfbtn:not([disabled])'); await ap.click('#pdfbtn');
  await ap.waitForFunction(() => window.__shared.length === 1);
  const sh = await ap.evaluate(() => window.__shared[0]);
  ok(sh.type === 'application/pdf' && sh.size > 100000 && /CONTOH/.test(sh.name), 'Phone: "Ekspor PDF" opens the share sheet with the PDF (' + sh.name + ', ' + Math.round(sh.size / 1024) + ' KB)');
  const [dl] = await Promise.all([ap.waitForEvent('download'), ap.click('[data-act=pdf-dl]')]);
  ok(/\.pdf$/.test(dl.suggestedFilename()), 'Phone: "Unduh saja" still downloads the PDF directly');
  await ap.goto(BASE + 'index.html#/backup'); await ap.click('[data-act=backup]');
  await ap.waitForFunction(() => window.__shared.length === 2);
  ok((await ap.evaluate(() => window.__shared[1].type)) === 'application/json', 'Phone: backup also goes through the share sheet (save to Drive / WhatsApp)');
  await ap.screenshot({ path: path.join(OUT, 'screens', 'android-backup-install.png'), fullPage: true });
  // installed (standalone) mode look
  await actx.close();
  const sctx = await browser.newContext({ ...devices['Pixel 7'] });
  const sp = await sctx.newPage(); await sp.emulateMedia({ media: 'screen' });
  await sp.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => q.includes('display-mode: standalone') ? { matches: true, addEventListener() {}, removeEventListener() {} } : mm(q); });
  await sp.goto(BASE + 'index.html#/backup'); await sp.waitForSelector('body.ready');
  ok(await sp.locator('text=Aplikasi sudah terpasang').count() === 1, 'Installed mode: app recognises it runs as an installed app');
  await sctx.close();

  // ---- iPhone (screen size + Safari user agent; real Safari engine not available here)
  const ictx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
  const ip = await ictx.newPage(); ip.on('pageerror', (e) => errs.push(e.message)); ip.on('dialog', (d) => d.accept());
  await ip.goto(BASE + 'index.html#/backup'); await ip.waitForSelector('body.ready');
  const meta = await ip.evaluate(() => ({ cap: document.querySelector('meta[name=apple-mobile-web-app-capable]')?.content, icon: document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href') }));
  ok(meta.cap === 'yes' && /\.png$/.test(meta.icon), 'iPhone: home-screen app settings and PNG icon present');
  ok((await ip.locator('ol.steps').first().textContent()).includes('Tambahkan ke Layar Utama'), 'iPhone: install steps shown in the app');
  await ip.screenshot({ path: path.join(OUT, 'screens', 'iphone-install-guide.png'), fullPage: true });
  await ip.setInputFiles('[data-restore]', BK); await ip.waitForTimeout(500);
  await ip.goto(BASE + 'index.html#/'); await ip.waitForSelector('.proj'); await ip.click('.proj');
  await ip.waitForSelector('#pdfbtn');
  const wide = await ip.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok(wide, 'iPhone: no sideways scrolling on the report screen');
  await ip.screenshot({ path: path.join(OUT, 'screens', 'iphone-report.png') });
  // small tap targets check (buttons and inputs at least ~36px tall)
  const small = await ip.evaluate(() => [...document.querySelectorAll('button:not([disabled]), input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 34).map((e) => e.outerHTML.slice(0, 60)));
  ok(small.length === 0, 'iPhone: buttons and fields are big enough to tap' + (small.length ? ' — ' + small.join(' | ') : ''));
  await ictx.close();

  ok(errs.length === 0, 'No script errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await browser.close();
  console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
