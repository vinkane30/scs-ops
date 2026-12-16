// End-to-end run of one labelled EXAMPLE project through all five steps, on a phone-sized screen.
// Usage: (serve the app folder on :8765) node tests/e2e.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE || 'http://localhost:8765/';
const OUT = path.join(__dirname, '..', 'example-output');
fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failures++; };

async function makePhoto(page, kind, label) {
  const b64 = await page.evaluate(([kind, label]) => {
    const c = document.createElement('canvas'); c.width = 960; c.height = 720; const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 720); sky.addColorStop(0, '#9fd0f0'); sky.addColorStop(1, '#e8f3fb'); g.fillStyle = sky; g.fillRect(0, 0, 960, 720);
    if (kind === 'site') { g.fillStyle = '#9aa4ae'; g.fillRect(80, 300, 800, 380); g.fillStyle = '#6b7780'; g.fillRect(80, 260, 800, 50); g.fillStyle = '#c9d1d8'; for (let i = 0; i < 6; i++) g.fillRect(130 + i * 125, 380, 80, 110); }
    else {
      for (let r = 0; r < 4; r++) for (let col = 0; col < 6; col++) {
        const x = 60 + col * 145, y = 140 + r * 130; g.fillStyle = kind === 'after' ? '#1d3f8f' : '#2a3f6a'; g.fillRect(x, y, 135, 120);
        g.strokeStyle = '#c0c8d0'; g.lineWidth = 3; g.strokeRect(x, y, 135, 120); g.lineWidth = 1; g.strokeStyle = 'rgba(200,210,230,.5)';
        for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 34, y); g.lineTo(x + k * 34, y + 120); g.stroke(); }
        if (kind === 'after') { g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60, y); g.lineTo(x, y + 60); g.fill(); }
      }
      if (kind === 'before') { let s = 7; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
        for (let i = 0; i < 260; i++) { g.fillStyle = 'rgba(' + (120 + rnd() * 40 | 0) + ',' + (95 + rnd() * 30 | 0) + ',60,' + (0.25 + rnd() * 0.4) + ')'; g.beginPath(); g.arc(60 + rnd() * 860, 140 + rnd() * 510, 6 + rnd() * 26, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(250,250,240,.9)'; for (let i = 0; i < 30; i++) { g.beginPath(); g.arc(60 + rnd() * 860, 140 + rnd() * 510, 3 + rnd() * 4, 0, 7); g.fill(); } }
    }
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, 0, 960, 70); g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.fillText(label, 24, 46);
    g.fillStyle = '#f4b942'; g.font = 'bold 26px sans-serif'; g.fillText('FOTO CONTOH / EXAMPLE PHOTO', 24, 705);
    return c.toDataURL('image/jpeg', 0.85).split(',')[1];
  }, [kind, label]);
  return { name: label.replace(/\W+/g, '_') + '.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'id-ID' });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const dialogAnswers = []; const dialogsSeen = [];
  page.on('dialog', async (d) => { dialogsSeen.push(d.message()); const a = dialogAnswers.shift(); if (a === false) await d.dismiss(); else await d.accept(a == null ? undefined : a); });
  const shot = (n) => page.screenshot({ path: path.join(OUT, 'screens', n + '.png'), fullPage: true });
  fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true });
  const fill = async (b, v) => { const el = page.locator(`[data-b="${b}"]`); await el.fill(String(v)); await el.blur(); };
  const sel = async (b, v) => page.locator(`[data-b="${b}"]`).selectOption(v);
  const missing = async () => { await page.waitForTimeout(80); return page.locator('#gate .missing li').allTextContents(); };
  const completeBtn = () => page.locator('#gate [data-act=complete]');

  await page.goto(BASE + 'index.html'); await page.waitForSelector('body.ready');
  ok((await page.locator('nav.tabs a').first().textContent()) === 'Proyek', 'Opens in Bahasa Indonesia by default');

  // ---- create the labelled example project
  await page.click('[data-act=toggle-new]');
  await page.fill('#np_name', '[CONTOH] PLTS Atap Gudang Cikarang');
  await page.selectOption('#np_svc', 'solar');
  await page.check('input[name=example]');
  await page.click('#newform button[type=submit]');
  await page.waitForURL(/#\/p\/.+\/1$/);
  const pid = page.url().split('/p/')[1].split('/')[0];
  ok(await page.locator('.exbanner').isVisible(), 'Example project is labelled CONTOH');

  // ---- step 1 gating
  ok(await completeBtn().isDisabled(), 'Step 1: complete button disabled while items are missing');
  const m1 = await missing(); ok(m1.some((x) => x.includes('Nama klien')) && m1.some((x) => x.includes('foto')), 'Step 1: missing list names client and photos (' + m1.length + ' items)');
  await shot('01-survey-empty');
  await page.goto(BASE + 'index.html#/p/' + pid + '/3');
  ok(await page.locator('.locked').isVisible(), 'Step 3 is locked before earlier steps are done');
  await page.goto(BASE + 'index.html#/p/' + pid + '/1');

  // ---- step 1: site survey
  await fill('survey.client', 'PT Contoh Logistik Nusantara (fiktif)');
  await fill('survey.contact', 'Bapak Andi (contoh) - 0812-0000-0000');
  await fill('survey.address', 'Jl. Contoh Industri No. 1, Kawasan Industri, Cikarang, Bekasi, Jawa Barat');
  await sel('survey.buildingType', 'factory');
  await fill('survey.area', 1200);
  await fill('survey.panels', 480);
  await fill('survey.access', 'Tangga besi permanen ke atap di sisi timur; akses pukul 07.00-17.00; truk parkir di loading dock B.');
  await sel('survey.water', 'yes'); await fill('survey.waterNote', 'Kran di atap dekat tangga, tekanan cukup');
  await sel('survey.power', 'limited'); await fill('survey.powerNote', '1 stop kontak 220V di ruang panel; bawa genset untuk charger');
  await fill('survey.hazards', 'Atap metal licin saat basah; tepi atap sisi utara tanpa pagar; kabel DC di jalur kabel; skylight rapuh.');
  await fill('survey.chemicals', 'Hanya air demineral, tanpa deterjen (syarat garansi panel).');
  await page.setInputFiles('[data-photo-add="survey.photos"]', [await makePhoto(page, 'site', 'Survei: tampak gudang'), await makePhoto(page, 'before', 'Survei: panel blok A')]);
  await page.waitForSelector('.photos figure:nth-child(2)');
  await fill('survey.photos.0.cap', 'Tampak gudang dari loading dock');
  await fill('survey.photos.1.cap', 'Panel blok A, kotor debu & kotoran burung');
  await fill('survey.surveyor', 'Rina (contoh)');
  ok((await missing()).length === 0 && !(await completeBtn().isDisabled()), 'Step 1: all required items done');
  await shot('02-survey-filled');
  await completeBtn().click(); await page.waitForURL(/\/2$/);

  // ---- step 2: schedule
  await fill('schedule.startDate', '2027-01-12'); await fill('schedule.endDate', '2027-01-12');
  await fill('schedule.startTime', '07:30'); await fill('schedule.backupDate', '2027-01-10');
  ok((await missing()).some((x) => x.includes('cadangan harus setelah')), 'Step 2: backup date before end date is rejected');
  await fill('schedule.backupDate', '2027-01-14');
  for (const [i, n, r] of [[0, 'Dimas (contoh)', 'supervisor'], [1, 'Sari (contoh)', 'pilot'], [2, 'Yoga (contoh)', 'spotter']]) {
    await page.click('[data-act=crew-add]'); await fill(`schedule.crew.${i}.name`, n); await sel(`schedule.crew.${i}.role`, r); await fill(`schedule.crew.${i}.phone`, '0813-0000-000' + i);
  }
  await page.click('[data-act=task-add]'); await fill('schedule.tasks.0.text', 'Pimpin briefing, pasang pembatas, serah terima'); await sel('schedule.tasks.0.who', 'Dimas (contoh)');
  await page.click('[data-act=task-add]'); await fill('schedule.tasks.1.text', 'Terbangkan drone dan bersihkan blok A-D'); await sel('schedule.tasks.1.who', 'Sari (contoh)');
  await page.click('[data-act=task-add]'); await fill('schedule.tasks.2.text', 'Spotter, ganti baterai, foto sebelum/sesudah'); await sel('schedule.tasks.2.who', 'Yoga (contoh)');
  ok((await missing()).length === 0, 'Step 2: all required items done');
  await shot('03-schedule');
  await completeBtn().click(); await page.waitForURL(/\/3$/);

  // ---- step 3: equipment
  await page.waitForSelector('.stepbody .verify'); ok(await page.locator('.verify').count() > 0, 'Step 3: draft items are marked [VERIFY]');
  await fill('equip.batteriesPlanned', 8); await fill('equip.batteriesCharged', 6);
  ok((await missing()).some((x) => x.includes('Baterai')), 'Step 3: too few charged batteries is flagged');
  await fill('equip.batteriesCharged', 8);
  const boxes = page.locator('.stepbody input[type=checkbox][data-b^="equip.checked"]');
  const nb = await boxes.count(); for (let i = 0; i < nb; i++) { await boxes.nth(i).check(); }
  const notes = page.locator('.stepbody input.note');
  const noteTexts = { 0: '' };
  for (let i = 0; i < await notes.count(); i++) {
    const label = await notes.nth(i).locator('xpath=..').textContent();
    if (/Izin \/ persetujuan terbang/.test(label)) await notes.nth(i).fill('No. CONTOH-001/DRONE, berlaku s/d 30-06-2027');
    else if (/Izin kerja/.test(label)) await notes.nth(i).fill('Surat izin pengelola No. CONTOH-17');
    else if (/Asuransi/.test(label)) await notes.nth(i).fill('Polis CONTOH-TPL-2026, berlaku s/d 31-12-2027');
  }
  await fill('equip.checkedBy', 'Dimas (contoh)');
  ok((await missing()).length === 0, 'Step 3: all required equipment, permits and insurance ticked');
  await page.locator('input[data-b^="equip.checked"]').first().uncheck();
  ok((await missing()).some((x) => x.includes('Helm')), 'Step 3: unticking a required item blocks progress');
  await page.locator('input[data-b^="equip.checked"]').first().check();
  await shot('04-equipment');
  await completeBtn().click(); await page.waitForURL(/\/4$/);

  // ---- step 4: job day, with a stop-work event
  await fill('job.checkTime', '07:10'); await fill('job.wind', 12); await sel('job.weather', 'cloudy');
  const firstStop = page.locator('input[data-stop][value=present]').first();
  await firstStop.check();
  await page.waitForSelector('.stopbanner');
  ok(await page.locator('.stopbanner').first().isVisible(), 'Stop-work: STOP banner appears when a condition is present');
  ok((await missing()).some((x) => x.includes('kondisi stop-work aktif')), 'Stop-work: active condition blocks the step');
  await shot('05-stop-work');
  dialogAnswers.push('Gerimis reda pukul 07.40, dicek ulang oleh supervisor Dimas');
  await page.locator('input[data-stop][value=clear]').first().check();
  await page.waitForFunction(() => !document.querySelector('.stopbanner'));
  const clears = page.locator('input[data-stop][value=clear]');
  for (let i = 0; i < await clears.count(); i++) await clears.nth(i).check();
  ok((await page.locator('.log li').count()) === 2, 'Stop-work: stop and resume are logged');
  await fill('job.briefTime', '07:45'); await fill('job.briefedBy', 'Dimas (contoh)');
  for (const sel_ of ['input[data-b^="job.briefDone"]', 'input[data-b^="job.att"]', 'input[data-b^="job.sopDone"]']) {
    const l = page.locator(sel_); for (let i = 0; i < await l.count(); i++) await l.nth(i).check();
  }
  await fill('job.notes', 'Blok A-D selesai 11.30. 8 baterai dipakai, 2 siklus. Satu panel blok C retak kecil di sudut, difoto dan dilaporkan ke klien.');
  await page.click('[data-act=inc-add]');
  await sel('job.incidents.0.type', 'nearmiss');
  await fill('job.incidents.0.desc', 'Selang air hampir tersangkut kaki kru di dekat tepi atap.');
  await fill('job.incidents.0.action', 'Selang dirapikan dan diikat jauh dari tepi; diingatkan di briefing siang.');
  ok((await missing()).length === 0, 'Step 4: briefing, stop-work, SOP and incidents complete');
  await shot('06-jobday');
  await completeBtn().click(); await page.waitForURL(/\/5$/);

  // ---- step 5: report
  ok(await page.locator('#pdfbtn').isDisabled(), 'Step 5: PDF export disabled until report is complete');
  await page.click('[data-act=pair-add]');
  await page.locator('[data-survey-pick="report.pairs.0.before"]').selectOption('1');
  await page.waitForSelector('.pair .slot img');
  await fill('report.pairs.0.label', 'Panel blok A (sudut barat laut)');
  await page.setInputFiles('[data-photo-set="report.pairs.0.after"]', await makePhoto(page, 'after', 'Sesudah: panel blok A'));
  await page.waitForFunction(() => document.querySelectorAll('.pair .slot img').length === 2);
  await page.click('[data-act=pair-add]');
  await fill('report.pairs.1.label', 'Panel blok C');
  await page.setInputFiles('[data-photo-set="report.pairs.1.before"]', await makePhoto(page, 'before', 'Sebelum: panel blok C'));
  await page.waitForFunction(() => document.querySelectorAll('.pair .slot img').length === 3);
  await page.setInputFiles('[data-photo-set="report.pairs.1.after"]', await makePhoto(page, 'after', 'Sesudah: panel blok C'));
  await page.waitForFunction(() => document.querySelectorAll('.pair .slot img').length === 4);
  await fill('report.workDone', 'Pembersihan 480 panel (±1.200 m²) blok A-D dengan drone dan air demineral. Tanpa bahan kimia, sesuai syarat klien. Area dirapikan dan diserahkan ke pengelola pukul 12.00.');
  await fill('report.issues', '1 panel di blok C retak kecil di sudut kanan bawah (sudah ada sebelum pembersihan, lihat foto). Kotoran burung berat di blok A.');
  await fill('report.recommendations', 'Ganti panel retak di blok C. Jadwalkan pembersihan ulang 3 bulan lagi; pertimbangkan pengusir burung.');
  await fill('report.signName', 'Bapak Andi (contoh)'); await fill('report.signPos', 'Facility Manager');
  ok((await missing()).some((x) => x.includes('Tanda tangan')), 'Step 5: client signature is required');
  await page.locator('#sig').scrollIntoViewIfNeeded();
  const cv = await page.locator('#sig').boundingBox();
  await page.mouse.move(cv.x + 30, cv.y + 110); await page.mouse.down();
  const pts = [[60, 60], [90, 120], [120, 50], [150, 115], [185, 70], [215, 100], [250, 60], [290, 95]];
  for (const [x, y] of pts) await page.mouse.move(cv.x + x, cv.y + y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  ok((await missing()).length === 0 && !(await page.locator('#pdfbtn').isDisabled()), 'Step 5: report complete, PDF export enabled');
  await shot('07-report');
  let [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pdfbtn')]);
  const pdfId = path.join(OUT, 'CONTOH-laporan-ID.pdf'); await dl.saveAs(pdfId);
  ok(fs.readFileSync(pdfId).slice(0, 5).toString() === '%PDF-', 'PDF exported (Bahasa Indonesia): ' + dl.suggestedFilename());
  await completeBtn().click();
  await page.waitForSelector('#gate .okmsg');
  ok((await page.locator('#gate .okmsg').textContent()).includes('Proyek selesai'), 'Project marked complete after step 5');
  ok(await page.evaluate((id) => window.SCS_APP.isComplete(window.SCS_APP.S.projects[id]), pid), 'All five steps are complete and valid');
  ok(await page.locator('fieldset.stepbody[disabled]').count() === 1, 'Completed step is read-only until reopened');

  // ---- English switch
  await page.click('.lang-btn[data-lang=en]');
  await page.waitForFunction(() => document.querySelector('.steph').textContent.includes('Before & after report'));
  ok(true, 'English switch changes screen text');
  [dl] = await Promise.all([page.waitForEvent('download'), page.click('#pdfbtn')]);
  await dl.saveAs(path.join(OUT, 'EXAMPLE-report-EN.pdf'));
  ok(true, 'PDF exported (English)');
  await page.click('.lang-btn[data-lang=id]');

  // ---- home list
  await page.goto(BASE + 'index.html#/'); await page.waitForSelector('.proj');
  ok((await page.locator('.proj').first().textContent()).includes('Proyek selesai'), 'Home list shows the project as complete');
  await shot('08-home');

  // ---- template editor: edit and approve without code
  await page.goto(BASE + 'index.html#/templates/stopWork');
  await page.waitForSelector('.tplitem');
  const before = await page.locator('.tplitem .verify').count();
  dialogAnswers.push('Contoh Penyetuju, Ahli K3 Umum (CONTOH)');
  await page.locator('[data-act=tpl-approve]').first().click();
  await page.waitForSelector('.tplitem.approved');
  ok((await page.locator('.tplitem .verify').count()) === before - 1, 'Template: approving an item removes its [VERIFY] mark');
  const ta = page.locator('[data-t="stopWork.0.id"]'); await ta.fill('Hujan, gerimis, petir atau badai'); await ta.blur();
  await page.waitForFunction(() => !document.querySelector('.tplitem.approved'));
  ok(true, 'Template: editing an approved item puts it back to [VERIFY]');
  await page.click('[data-act=tpl-add]');
  await page.waitForFunction(() => document.querySelectorAll('.tplitem').length === 12, null, { timeout: 3000 }).catch(() => {});
  ok((await page.locator('.tplitem').count()) === 12, 'Template: item added');
  await shot('09-templates');
  await page.click('[data-act=tpl-reset]'); // confirm accepted automatically
  await page.waitForFunction(() => document.querySelectorAll('.tplitem').length === 11);

  // ---- backup
  await page.goto(BASE + 'index.html#/backup'); await page.waitForSelector('[data-act=backup]');
  [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=backup]')]);
  const bk = path.join(OUT, 'CONTOH-backup.json'); await dl.saveAs(bk);
  const bj = JSON.parse(fs.readFileSync(bk, 'utf8'));
  ok(bj.app === 'scs-ops' && bj.projects.length === 1, 'Backup file downloaded with 1 project (' + (fs.statSync(bk).size / 1024).toFixed(0) + ' KB)');

  // ---- offline reload (service worker)
  await page.goto(BASE + 'index.html'); await page.waitForSelector('body.ready');
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => {});
  await ctx.setOffline(true);
  await page.reload(); await page.waitForSelector('.proj', { timeout: 10000 }).catch(() => {});
  ok(await page.locator('.proj').count() === 1, 'Works offline after first load (reload with no network)');
  await ctx.setOffline(false);
  await shot('10-offline');

  // ---- restore on a fresh device
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p2 = await ctx2.newPage(); p2.on('dialog', (d) => d.accept());
  await p2.goto(BASE + 'index.html#/backup'); await p2.waitForSelector('[data-restore]', { state: 'attached' });
  await p2.setInputFiles('[data-restore]', bk);
  await p2.goto(BASE + 'index.html#/'); await p2.waitForSelector('.proj');
  ok((await p2.locator('.proj').textContent()).includes('Proyek selesai'), 'Restore on a fresh device brings back the complete project');
  await ctx2.close();

  // ---- single-file version opened straight from disk
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p3 = await ctx3.newPage(); const e3 = []; p3.on('pageerror', (e) => e3.push(e.message));
  await p3.goto('file://' + path.join(__dirname, '..', 'dist', 'scs-ops.html')); await p3.waitForSelector('body.ready');
  ok(e3.length === 0 && (await p3.locator('.empty').count()) === 1, 'Single-file version opens straight from disk');
  await ctx3.close();

  ok(errors.length === 0, 'No script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
