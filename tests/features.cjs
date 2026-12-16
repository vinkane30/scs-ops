// Demo projects, edit buttons, project panel, settings, crew list, template sharing, backup reminder.
// Usage: (serve the app on :8765 or set BASE) node tests/features.cjs
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const BASE = process.env.BASE || 'http://localhost:8765/';
const OUT = path.join(__dirname, '..', 'example-output'); fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true });
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const pdfText = (f) => { try { return execFileSync('pdftotext', ['-layout', f, '-']).toString(); } catch (e) { return ''; } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const answers = []; page.on('dialog', async (d) => { const a = answers.shift(); if (a === false) await d.dismiss(); else await d.accept(a == null ? undefined : a); });
  const settle = () => page.waitForTimeout(120);
  const missing = async () => { await settle(); return page.locator('#gate .missing li').allTextContents(); };
  const complete = (id) => page.evaluate((i) => window.SCS_APP.isComplete(window.SCS_APP.S.projects[i]), id);
  const sset = async (p, v) => { const el = page.locator(`[data-s="${p}"]`); await el.fill(String(v)); await el.blur(); await settle(); };
  const shot = (n) => page.screenshot({ path: path.join(OUT, 'screens', n + '.png'), fullPage: true });
  const dlTo = async (click, name) => { const [d] = await Promise.all([page.waitForEvent('download'), click()]); const f = path.join(OUT, name || d.suggestedFilename()); await d.saveAs(f); return f; };

  await page.goto(BASE + 'index.html'); await page.waitForSelector('body.ready');
  ok(await page.locator('.democard').isVisible(), 'Home: first-time screen offers the demo');
  ok(await page.locator('details.guide[open]').count() === 1, 'Home: short how-to guide shown to first-time users');
  await shot('20-home-first-time');

  // ---- demo
  await page.click('.democard [data-act=demo-load]');
  await page.waitForFunction(() => document.querySelectorAll('.proj').length === 3, null, { timeout: 20000 });
  for (const id of ['demo-solar', 'demo-building', 'demo-deep']) ok(await complete(id), 'Demo ' + id + ': all 5 steps complete and valid');
  ok((await page.locator('.proj .pill.ok').count()) === 3, 'Home: 3 demo projects shown as complete');
  await shot('21-home-demo');
  for (const [id, f] of [['demo-solar', 'DEMO-1-panel-surya.pdf'], ['demo-building', 'DEMO-2-gedung.pdf'], ['demo-deep', 'DEMO-3-deep-cleaning.pdf']]) {
    await page.goto(BASE + 'index.html#/p/' + id + '/5'); await page.waitForSelector('#pdfbtn:not([disabled])');
    const out = await dlTo(() => page.click('[data-act=pdf-dl]'), f);
    ok(fs.readFileSync(out).slice(0, 5).toString() === '%PDF-', 'Demo PDF exported: ' + f);
  }
  await page.goto(BASE + 'index.html#/p/demo-solar/4'); await page.waitForSelector('.stepbody');
  ok((await page.locator('.log li').count()) === 2, 'Demo solar: shows a correctly logged stop-work pause (stop + resume)');
  await shot('22-demo-jobday');

  // ---- edit a finished step
  await page.goto(BASE + 'index.html#/p/demo-deep/1'); await page.waitForSelector('.stepbody');
  ok(await page.locator('fieldset.stepbody[disabled]').count() === 1, 'Finished step is locked from accidental changes');
  await page.locator('.steph [data-act=edit-step]').click(); await settle();
  ok(await page.locator('fieldset.stepbody[disabled]').count() === 0 && await page.locator('.editbar').isVisible(), 'Edit button unlocks the finished step (edit bar shown)');
  await shot('23-edit-mode');
  const cl = page.locator('[data-b="survey.client"]'); await cl.fill(''); await cl.blur();
  ok((await missing()).some((x) => x.includes('Nama klien')), 'While editing, removing a required item is flagged');
  await page.goto(BASE + 'index.html#/p/demo-deep/2'); await page.waitForSelector('.locked');
  ok(true, 'While step 1 is incomplete, later steps lock again');
  await page.goto(BASE + 'index.html#/p/demo-deep/1'); await page.locator('.steph [data-act=edit-step]').click(); await settle();
  await page.locator('[data-b="survey.client"]').fill('Keluarga Demo Santoso — diubah (fiktif)'); await page.locator('[data-b="survey.client"]').blur();
  await page.locator('.editbar [data-act=edit-done]').click(); await settle();
  await page.reload(); await page.waitForSelector('.stepbody');
  ok((await page.locator('[data-b="survey.client"]').inputValue()).includes('diubah') && await complete('demo-deep'), 'Edit saved after reload; project still complete; no need to redo later steps');

  // ---- project panel: rename, copy, share
  await page.click('[data-act=proj-panel]'); await page.waitForSelector('.projpanel');
  await shot('24-project-panel');
  const nm = page.locator('#pp_name'); await nm.fill('[DEMO] Deep Cleaning Rumah — Bintaro (A)'); await nm.blur(); await settle();
  ok((await page.locator('.phead h2').textContent()).includes('(A)'), 'Project panel: rename works');
  const shared = await dlTo(() => page.click('[data-act=proj-share]'), 'share-project.json');
  const sj = JSON.parse(fs.readFileSync(shared, 'utf8'));
  ok(sj.app === 'scs-ops' && sj.projects.length === 1 && sj.projects[0].id === 'demo-deep', 'Project panel: share one project as a file');
  await page.click('[data-act=proj-dup]'); await page.waitForURL((u) => /\/p\/.+\/1$/.test(u.toString()) && !u.toString().includes('demo-deep'));
  const dupId = page.url().split('/p/')[1].split('/')[0];
  const dup = await page.evaluate((i) => { const p = window.SCS_APP.S.projects[i]; return { client: p.survey.client, crew: p.schedule.crew.length, done: Object.values(p.done).filter(Boolean).length, photos: p.survey.photos.length }; }, dupId);
  ok(dup.client.includes('Santoso') && dup.crew === 3 && dup.photos === 3 && dup.done === 0, 'Copy as new project: survey & crew copied, steps start fresh');

  // ---- settings
  await page.goto(BASE + 'index.html#/settings'); await page.waitForSelector('[data-s="company.name"]');
  await sset('company.name', 'PT Demo SCS Indonesia'); await sset('company.phone', '021-0000-0000'); await sset('company.address', 'Jakarta (demo)');
  await sset('minPhotos', 4);
  ok(!(await complete('demo-solar')), 'Settings: raising minimum survey photos to 4 makes projects with 3 photos incomplete');
  await sset('minPhotos', 2);
  await sset('wind.solar', 8);
  await page.goto(BASE + 'index.html#/p/demo-solar/4'); await page.waitForSelector('.stepbody');
  ok((await missing()).some((x) => x.includes('melebihi batas 8')) && await page.locator('.stopbanner').count() > 0, 'Settings: wind limit below recorded wind triggers stop-work automatically');
  await page.goto(BASE + 'index.html#/settings'); await page.waitForSelector('[data-s="wind.solar"]'); await sset('wind.solar', 25);
  answers.push('Contoh Ahli K3 (demo)'); await page.click('[data-act=wind-approve]'); await settle();
  ok((await page.locator('.pill.ok').first().textContent()).includes('Ahli K3'), 'Settings: wind limits can be approved (removes [VERIFY])');
  await page.locator('[data-role="deep.hse"]').check(); await settle();
  ok(!(await complete('demo-deep')), 'Settings: requiring a safety officer for deep cleaning flags projects without one');
  await page.locator('[data-role="deep.hse"]').uncheck(); await settle();
  ok(await complete('demo-deep'), 'Settings: removing the role requirement clears it again');
  await page.click('[data-act=roster-add]'); await settle(); await sset('roster.0.name', 'Andi Kurniawan (demo)'); await page.locator('[data-s="roster.0.role"]').selectOption('supervisor'); await settle();
  await page.click('[data-act=roster-add]'); await settle(); await sset('roster.1.name', 'Budi Santoso (demo)'); await page.locator('[data-s="roster.1.role"]').selectOption('cleaner'); await settle();
  await shot('25-settings');
  // crew-list picker on the copied project (its survey is complete)
  await page.goto(BASE + 'index.html#/p/' + dupId + '/1'); await page.locator('[data-act=complete]').click(); await page.waitForURL(/\/2$/); await page.waitForSelector('[data-roster]');
  await page.locator('[data-roster]').selectOption({ label: 'Andi Kurniawan (demo) — Supervisor / pengawas' }); await settle();
  ok(await page.evaluate((i) => window.SCS_APP.S.projects[i].schedule.crew.some((c) => c.name === 'Andi Kurniawan (demo)' && c.role === 'supervisor'), dupId), 'Crew list: pick a saved crew member in one tap');

  // ---- template sharing
  await page.goto(BASE + 'index.html#/templates/briefing'); await page.waitForSelector('.tplitem');
  const tf = await dlTo(() => page.click('[data-act=tpl-export]'), 'team-templates.json');
  const tj = JSON.parse(fs.readFileSync(tf, 'utf8'));
  ok(tj.app === 'scs-ops-templates' && tj.templates.briefing.length === 8 && tj.params.company.name === 'PT Demo SCS Indonesia', 'Templates: shared as a file (templates + settings)');
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } }); const p2 = await ctx2.newPage(); p2.on('dialog', (d) => d.accept());
  await p2.goto(BASE + 'index.html#/templates/briefing'); await p2.waitForSelector('.tplitem');
  await p2.setInputFiles('[data-tpl-import]', tf); await p2.waitForTimeout(400);
  ok(await p2.evaluate(() => window.SCS_APP.S.settings.params.company.name === 'PT Demo SCS Indonesia' && window.SCS_APP.S.settings.params.roster.length === 2), 'Templates: another phone imports the team templates and settings');
  await ctx2.close();

  // ---- backup reminder
  await page.goto(BASE + 'index.html#/'); await page.waitForSelector('.proj');
  ok(await page.locator('.remind').isVisible(), 'Home: reminds to back up when there are real projects and no recent backup');
  await shot('26-home-reminder');
  await dlTo(() => page.click('.remind [data-act=backup]'), 'reminder-backup.json'); await settle();
  ok(await page.locator('.remind').count() === 0, 'Home: reminder disappears after backing up');

  // ---- company name on PDF
  await page.goto(BASE + 'index.html#/p/demo-building/5'); await page.waitForSelector('#pdfbtn:not([disabled])');
  const cf = await dlTo(() => page.click('[data-act=pdf-dl]'), 'company-header-check.pdf');
  const txt = pdfText(cf); ok(txt.includes('PT Demo SCS Indonesia') && txt.includes('021-0000-0000'), 'PDF: company name and phone from Settings in the header');

  // ---- remove demo
  await page.goto(BASE + 'index.html#/settings'); await page.click('[data-act=demo-remove]'); await settle();
  ok(await page.evaluate(() => !Object.keys(window.SCS_APP.S.projects).some((k) => k.startsWith('demo-'))), 'Settings: demo projects can be removed in one tap');

  ok(errs.length === 0, 'No script errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  for (const f of ['share-project.json', 'team-templates.json', 'reminder-backup.json', 'company-header-check.pdf']) fs.rmSync(path.join(OUT, f), { force: true });
  await browser.close(); console.log(fail ? `\n${fail} FAILED` : '\nALL PASSED'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
