/* SCS Operations — main app. Plain JavaScript, no build step, no server.
 * Data lives on this device in IndexedDB. Backup/restore is a JSON file. */
(function () {
  'use strict';
  const I18N = window.SCS_I18N;
  const DEFAULTS = window.SCS_DEFAULTS;
  const STEPS = [1, 2, 3, 4, 5];
  const APP_VERSION = 'v3 · 2026-12-16';
  const SERVICES = ['solar', 'building', 'deep'];
  const CATS = ['safety', 'drone', 'tools', 'chem', 'permit', 'insurance'];
  const ROLES = ['supervisor', 'pilot', 'spotter', 'cleaner', 'rope', 'gondola', 'hse', 'other'];

  /* ---------- small helpers ---------- */
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nowTime = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const blank = (v) => v == null || String(v).trim() === '';
  function getPath(o, path) { return path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
  function setPath(o, path, v) {
    const ks = path.split('.'); let a = o;
    for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null || typeof a[ks[i]] !== 'object') a[ks[i]] = {}; a = a[ks[i]]; }
    a[ks[ks.length - 1]] = v;
  }

  /* ---------- state ---------- */
  const S = { settings: null, projects: {}, route: { view: 'home' } };
  const lang = () => (S.settings && S.settings.lang) || 'id';
  const P = () => S.settings.params;
  function t(key, vars) {
    let s = (I18N[lang()] && I18N[lang()][key]) || I18N.id[key] || key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  const itemText = (it) => (lang() === 'en' ? (it.en || it.id) : (it.id || it.en)) || '';

  /* ---------- storage (IndexedDB) ---------- */
  const DB = {
    db: null,
    open() {
      return new Promise((res, rej) => {
        const r = indexedDB.open('scs-ops', 1);
        r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('projects', { keyPath: 'id' }); db.createObjectStore('kv'); };
        r.onsuccess = () => { DB.db = r.result; res(); };
        r.onerror = () => rej(r.error);
      });
    },
    tx(store, mode, fn) {
      return new Promise((res, rej) => {
        const tx = DB.db.transaction(store, mode); const st = tx.objectStore(store); let out;
        const r = fn(st); if (r) r.onsuccess = () => { out = r.result; };
        tx.oncomplete = () => res(out); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      });
    },
    allProjects() { return DB.tx('projects', 'readonly', (s) => s.getAll()); },
    putProject(p) { return DB.tx('projects', 'readwrite', (s) => s.put(p)); },
    delProject(id) { return DB.tx('projects', 'readwrite', (s) => s.delete(id)); },
    clearProjects() { return DB.tx('projects', 'readwrite', (s) => s.clear()); },
    getKV(k) { return DB.tx('kv', 'readonly', (s) => s.get(k)); },
    putKV(k, v) { return DB.tx('kv', 'readwrite', (s) => s.put(v, k)); },
  };

  const timers = {};
  function saveProject(p, now) {
    p.updated = Date.now();
    clearTimeout(timers[p.id]);
    const go = () => { delete timers[p.id]; return DB.putProject(p).then(flashSaved).catch((e) => alert('Save failed: ' + e)); };
    if (now) return go();
    timers[p.id] = setTimeout(go, 250);
  }
  function flushSaves() { Object.keys(timers).forEach((id) => { clearTimeout(timers[id]); delete timers[id]; DB.putProject(S.projects[id]); }); }
  function saveSettings() { return DB.putKV('settings', S.settings); }
  let flashT;
  function flashSaved() { const el = document.getElementById('saved'); if (!el) return; el.classList.add('show'); clearTimeout(flashT); flashT = setTimeout(() => el.classList.remove('show'), 900); }

  /* ---------- templates & approval ---------- */
  function tpl() { return S.settings.templates; }
  function tplIndex() {
    const idx = {}; const T = tpl();
    SERVICES.forEach((s) => { T.equipment[s].forEach((i) => { idx[i.k] = i; }); T.sop[s].forEach((i) => { idx[i.k] = i; }); });
    T.briefing.forEach((i) => { idx[i.k] = i; }); T.stopWork.forEach((i) => { idx[i.k] = i; });
    return idx;
  }
  // An item is approved if it was approved when copied, or the same text is approved in the current template.
  function approvalOf(it) {
    if (it.ok) return it.by || '✓';
    const cur = tplIndex()[it.k];
    if (cur && cur.ok && cur.id === it.id && cur.en === it.en) return cur.by || '✓';
    return null;
  }
  const verifyTag = (it) => (approvalOf(it) ? '' : ' <span class="verify" title="' + esc(t('verifyNote')) + '">[VERIFY]</span>');

  /* ---------- project model ---------- */
  function newProject(name, service, example) {
    const p = {
      id: uid(), name: name, service: service, example: !!example, created: Date.now(), updated: Date.now(),
      done: {}, doneAt: {},
      survey: { photos: [], surveyDate: today() },
      schedule: { crew: [], tasks: [] },
      equip: { items: [], checked: {}, notes: {} },
      job: { stopItems: [], stopAns: {}, stopLog: [], briefItems: [], briefDone: {}, att: {}, sop: [], sopDone: {}, sopTime: {}, incidents: [], noIncidents: false },
      report: { pairs: [], signDate: '' },
    };
    snapshotTemplates(p, true);
    return p;
  }
  function snapshotTemplates(p, all) {
    const T = tpl();
    if (all || !p.done[3]) { p.equip.items = clone(T.equipment[p.service]); p.equip.checked = {}; p.equip.notes = {}; }
    if (all || !p.done[4]) {
      p.job.sop = clone(T.sop[p.service]); p.job.sopDone = {}; p.job.sopTime = {};
      p.job.briefItems = clone(T.briefing); p.job.briefDone = {};
      p.job.stopItems = clone(T.stopWork); p.job.stopAns = {};
    }
  }

  /* ---------- step rules: what is still missing ---------- */
  function validate(p, step) {
    const m = [];
    const need = (path, labelKey) => { if (blank(getPath(p, path))) m.push(t('m_field', { f: t(labelKey) })); };
    if (step === 1) {
      need('survey.client', 'client'); need('survey.address', 'address'); need('survey.buildingType', 'buildingType');
      if (!(Number(p.survey.area) > 0)) m.push(blank(p.survey.area) ? t('m_field', { f: t('area') }) : t('m_area'));
      need('survey.access', 'access'); need('survey.water', 'water'); need('survey.power', 'power');
      need('survey.hazards', 'hazards'); need('survey.chemicals', 'chemicals');
      const c = (p.survey.photos || []).length; const mp = Number(P().minPhotos) || 0; if (c < mp) m.push(t('m_photos', { n: mp, c: c }));
      need('survey.surveyor', 'surveyor'); need('survey.surveyDate', 'surveyDate');
    } else if (step === 2) {
      const s = p.schedule;
      need('schedule.startDate', 'startDate'); need('schedule.endDate', 'endDate'); need('schedule.backupDate', 'backupDate');
      if (s.startDate && s.endDate && s.endDate < s.startDate) m.push(t('m_endBeforeStart'));
      if (s.endDate && s.backupDate && s.backupDate <= s.endDate) m.push(t('m_backupAfter'));
      const crew = s.crew || [];
      const mc = Number(P().minCrew) || 0; if (crew.length < mc) m.push(t('m_crewMin', { n: mc }));
      if (crew.some((c) => blank(c.name) || blank(c.role))) m.push(t('m_crewIncomplete'));
      const roles = crew.filter((c) => !blank(c.name)).map((c) => c.role);
      (P().roles[p.service] || []).forEach((rl) => { if (!roles.includes(rl)) m.push(t('m_role', { r: t('role_' + rl) })); });
      const tasks = s.tasks || [];
      if (!tasks.length) m.push(t('m_tasks'));
      else if (tasks.some((x) => blank(x.text) || blank(x.who))) m.push(t('m_taskIncomplete'));
    } else if (step === 3) {
      if (p.service === 'solar') {
        const pl = Number(p.equip.batteriesPlanned), ch = Number(p.equip.batteriesCharged);
        if (!(pl > 0) || !(ch >= pl)) m.push(t('m_batteries'));
      }
      p.equip.items.forEach((it) => { if (it.req && !p.equip.checked[it.k]) m.push(t('m_item', { i: itemText(it) })); });
      need('equip.checkedBy', 'checkedBy');
    } else if (step === 4) {
      const j = p.job;
      need('job.checkTime', 'checkTime');
      if (blank(j.wind)) m.push(t('m_wind'));
      need('job.weather', 'weather');
      if (windHigh(p)) m.push(t('m_windHigh', { w: j.wind, l: windLimit(p) }));
      const unanswered = j.stopItems.filter((it) => !j.stopAns[it.k]).length;
      if (unanswered) m.push(t('m_stopAnswer', { c: unanswered }));
      j.stopItems.forEach((it) => { if (j.stopAns[it.k] === 'present') m.push(t('m_stopActive', { i: itemText(it) })); });
      need('job.briefTime', 'briefTime'); need('job.briefedBy', 'briefedBy');
      j.briefItems.forEach((it) => { if (it.req && !j.briefDone[it.k]) m.push(t('m_brief', { i: itemText(it) })); });
      const att = (p.schedule.crew || []).filter((c) => j.att[c.id]).length;
      const ma = Number(P().minAttendees) || 0; if (att < ma) m.push(t('m_attendees', { n: ma }));
      j.sop.forEach((it) => { if (it.req && !j.sopDone[it.k]) m.push(t('m_sop', { i: itemText(it) })); });
      if (!j.incidents.length && !j.noIncidents) m.push(t('m_incident'));
      if (j.incidents.some((x) => blank(x.type) || blank(x.desc) || blank(x.action))) m.push(t('m_incIncomplete'));
    } else if (step === 5) {
      const r = p.report; const pairs = r.pairs || [];
      if (!pairs.some((x) => !blank(x.label) && x.before && x.after)) m.push(t('m_pairs'));
      else if (pairs.some((x) => blank(x.label) || !x.before || !x.after)) m.push(t('m_pairIncomplete'));
      need('report.workDone', 'workDone'); need('report.issues', 'issues');
      need('report.signName', 'signName'); need('report.signDate', 'signDate');
      if (!r.signature) m.push(t('m_field', { f: t('m_signature') }));
    }
    return m;
  }
  const windLimit = (p) => Number((P().wind || {})[p.service]) || 0;
  const windHigh = (p) => windLimit(p) > 0 && !blank(p.job.wind) && Number(p.job.wind) > windLimit(p);
  function unlocked(p, step) { for (let s = 1; s < step; s++) { if (!p.done[s] || validate(p, s).length) return false; } return true; }
  function currentStep(p) { for (const s of STEPS) { if (!p.done[s]) return s; } return 6; }
  const isComplete = (p) => STEPS.every((s) => p.done[s] && !validate(p, s).length);

  /* ---------- photos ---------- */
  function compress(file, max) {
    max = max || 1280;
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const sc = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.72));
        };
        img.onerror = () => rej(new Error('Not an image'));
        img.src = fr.result;
      };
      fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(file);
    });
  }

  /* ---------- rendering helpers ---------- */
  const $main = () => document.getElementById('main');
  function opts(list, prefix, val, placeholder) {
    return (placeholder !== false ? '<option value="">' + esc(t('choose')) + '</option>' : '') +
      list.map((v) => '<option value="' + esc(v) + '"' + (v === val ? ' selected' : '') + '>' + esc(t(prefix + v)) + '</option>').join('');
  }
  function field(p, label, path, o) {
    o = o || {}; const v = getPath(p, path); const id = 'f_' + path.replace(/\./g, '_');
    const lab = '<label for="' + id + '">' + esc(label) + (o.req ? ' <span class="req">*</span>' : '') + '</label>';
    let inp;
    const common = ' id="' + id + '" data-b="' + esc(path) + '"' + (o.rr ? ' data-rr' : '');
    if (o.rows) inp = '<textarea' + common + ' rows="' + o.rows + '" placeholder="' + esc(o.ph || '') + '">' + esc(v) + '</textarea>';
    else if (o.options) inp = '<select' + common + (o.rr ? '' : '') + '>' + opts(o.options, o.prefix, v) + '</select>';
    else inp = '<input' + common + ' type="' + (o.type || 'text') + '"' + (o.type === 'number' ? ' inputmode="decimal" min="0" step="any"' : '') + ' value="' + esc(v) + '" placeholder="' + esc(o.ph || '') + '">';
    const missing = o.req && (o.type === 'number' ? !(Number(v) > 0) : blank(v));
    return '<div class="field' + (missing ? ' miss' : '') + '">' + lab + inp + (o.hint ? '<small>' + esc(o.hint) + '</small>' : '') + '</div>';
  }
  const card = (title, body, extra) => '<section class="card' + (extra ? ' ' + extra : '') + '">' + (title ? '<h3>' + title + '</h3>' : '') + body + '</section>';

  function render() {
    const r = S.route; const m = $main();
    document.documentElement.lang = lang();
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('.lang-btn').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang()));
    document.querySelectorAll('nav.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.view === r.view || (r.view === 'project' && a.dataset.view === 'home')));
    if (r.view === 'project' && S.projects[r.id]) m.innerHTML = viewProject(S.projects[r.id], r.step);
    else if (r.view === 'templates') m.innerHTML = viewTemplates();
    else if (r.view === 'settings') { m.innerHTML = viewSettings(); fillBackupInfo(); }
    else m.innerHTML = viewHome();
    initSignature();
  }
  // Re-render while keeping focus, cursor and scroll position.
  function rerender() {
    setTimeout(() => {
      const a = document.activeElement; const key = a && (a.dataset.b || a.dataset.t || a.dataset.s);
      const sel = a && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
      const y = window.scrollY; render(); window.scrollTo(0, y);
      if (key) {
        const el = document.querySelector('[data-b="' + CSS.escape(key) + '"],[data-t="' + CSS.escape(key) + '"],[data-s="' + CSS.escape(key) + '"]');
        if (el) { el.focus({ preventScroll: true }); try { if (sel && el.setSelectionRange) el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text field */ } }
      }
    }, 0);
  }
  function refreshGate() {
    const r = S.route; if (r.view !== 'project') return; const p = S.projects[r.id]; if (!p) return;
    const g = document.getElementById('gate'); if (g) g.outerHTML = gateHTML(p, r.step);
    const st = document.getElementById('stepper'); if (st) st.outerHTML = stepperHTML(p, r.step);
    const ex = document.getElementById('pdfbtn'); if (ex) { const bad = validate(p, 5).length > 0; ex.disabled = bad; document.getElementById('pdfnote').textContent = bad ? t('pdfNeedsDone') : t('pdfShareHint'); const dlb = document.querySelector('[data-act=pdf-dl]'); if (dlb) dlb.disabled = bad; }
    document.querySelectorAll('.field').forEach((f) => {
      const inp = f.querySelector('[data-b]'); if (!inp || !f.querySelector('.req')) return;
      f.classList.toggle('miss', inp.type === 'number' ? !(Number(inp.value) > 0) : blank(inp.value));
    });
  }

  /* ---------- home ---------- */
  function viewHome() {
    const list = Object.values(S.projects).sort((a, b) => b.updated - a.updated);
    const cards = list.map((p) => {
      const cs = currentStep(p);
      const status = cs > 5 ? '<span class="pill ok">✓ ' + esc(t('completed')) + '</span>'
        : '<span class="pill">' + esc(t('step')) + ' ' + cs + ' ' + esc(t('of')) + ' 5 · ' + esc(t('step' + cs)) + '</span>';
      const bar = STEPS.map((s) => '<i class="' + (p.done[s] ? 'd' : s === cs ? 'c' : '') + '"></i>').join('');
      return '<a class="proj" href="#/p/' + p.id + '/' + Math.min(cs, 5) + '">' +
        '<div class="ptop"><b>' + esc(p.name) + '</b>' + (p.example ? '<span class="pill ex">' + esc(t('example')) + '</span>' : '') + '</div>' +
        '<div class="muted">' + esc(p.survey.client || '—') + ' · ' + esc(t('svcShort_' + p.service)) + '</div>' +
        '<div class="bar">' + bar + '</div>' + status + '</a>';
    }).join('');
    return '<div class="row between"><h2>' + esc(t('projects')) + '</h2><button class="btn primary" data-act="toggle-new">+ ' + esc(t('newProject')) + '</button></div>' +
      '<form id="newform" class="card hidden" data-form="new">' +
      '<div class="field"><label for="np_name">' + esc(t('projectName')) + ' <span class="req">*</span></label><input id="np_name" name="name" required></div>' +
      '<div class="field"><label for="np_svc">' + esc(t('service')) + ' <span class="req">*</span></label><select id="np_svc" name="service" required>' + opts(SERVICES, 'svc_', '', true) + '</select></div>' +
      '<label class="check"><input type="checkbox" name="example"> ' + esc(t('markExample')) + '</label>' +
      '<div class="row"><button class="btn primary" type="submit">' + esc(t('create')) + '</button><button class="btn" type="button" data-act="toggle-new">' + esc(t('cancel')) + '</button></div></form>' +
      backupReminder() +
      (cards ? '<div class="plist">' + cards + '</div>' : '<p class="empty">' + esc(t('noProjects')) + '</p>') +
      (list.some((p) => isDemo(p)) ? '' : card('🎬 ' + esc(list.length ? t('demoTitle') : t('firstTime') + ' ' + t('demoTitle')), '<p class="muted">' + esc(t('demoIntro')) + '</p><button class="btn primary big" data-act="demo-load">' + esc(t('loadDemo')) + '</button>', 'democard')) +
      '<details class="card guide"' + (list.length ? '' : ' open') + '><summary>📘 ' + esc(t('guideTitle')) + '</summary><ol>' + I18N[lang()].guide.map((g) => '<li>' + esc(g) + '</li>').join('') + '</ol></details>';
  }
  const isDemo = (p) => String(p.id).startsWith('demo-');
  function backupReminder() {
    const real = Object.values(S.projects).filter((p) => !p.example).length; if (!real) return '';
    const lb = S.settings.lastBackup; const days = lb ? Math.floor((Date.now() - lb) / 86400000) : null;
    if (days != null && days < 7) return '';
    return '<div class="remind">💾 ' + esc(days == null ? t('backupNever') : t('backupReminder', { d: days })) + ' <button class="btn small" data-act="backup">' + esc(t('backupNow')) + '</button></div>';
  }

  /* ---------- project ---------- */
  function stepperHTML(p, cur) {
    return '<ol id="stepper" class="stepper">' + STEPS.map((s) => {
      const ok = p.done[s] && !validate(p, s).length; const un = unlocked(p, s);
      const cls = (s === cur ? 'cur ' : '') + (ok ? 'done' : un ? 'open' : 'lock');
      return '<li class="' + cls + '"><a href="#/p/' + p.id + '/' + s + '"><span class="n">' + (ok ? '✓' : un ? s : '🔒') + '</span><span class="l">' + esc(t('step' + s)) + '</span></a></li>';
    }).join('') + '</ol>';
  }
  function gateHTML(p, step) {
    const miss = validate(p, step); const done = p.done[step];
    let h = '<section id="gate" class="gate ' + (miss.length ? 'bad' : 'good') + '">';
    if (miss.length) h += '<h3>' + esc(t('missingTitle')) + ' (' + miss.length + ')</h3><ul class="missing">' + miss.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>';
    else h += '<h3>✓ ' + esc(t('allDone')) + '</h3>';
    if (done) {
      h += '<p class="okmsg">✓ ' + esc(t(step === 5 ? 'completed' : 'stepDone')) + (p.doneAt[step] ? ' · ' + new Date(p.doneAt[step]).toLocaleString(lang() === 'en' ? 'en-GB' : 'id-ID') : '') + '</p>';
      h += isEditing(p, step) ? '<button class="btn primary big" data-act="edit-done">' + esc(t('editDone')) + '</button>'
        : '<button class="btn big" data-act="edit-step">' + esc(t('editStep')) + '</button>';
    } else {
      h += '<button class="btn primary big" data-act="complete" data-step="' + step + '"' + (miss.length ? ' disabled' : '') + '>' + esc(t(step === 5 ? 'finishProject' : 'completeStep')) + '</button>';
    }
    return h + '</section>';
  }
  const isEditing = (p, step) => S.editing && S.editing.id === p.id && S.editing.step === step;
  function stopActive(p) { return p.job.stopItems.filter((it) => p.job.stopAns[it.k] === 'present'); }

  function viewProject(p, step) {
    step = Math.max(1, Math.min(5, step || 1));
    const miss = validate(p, step).length;
    let h = '<div class="phead"><a href="#/" class="back">← ' + esc(t('projects')) + '</a>' +
      '<h2>' + esc(p.name) + (p.example ? ' <span class="pill ex">' + esc(t('example')) + '</span>' : '') + '</h2>' +
      '<div class="muted">' + esc(t('svc_' + p.service)) + (p.survey.client ? ' · ' + esc(p.survey.client) : '') + '</div>' +
      '<button class="btn small" data-act="proj-panel">⚙️ ' + esc(t('editProject')) + '</button></div>';
    if (S.projPanel === p.id) h += projPanel(p);
    if (p.example) h += '<div class="exbanner">' + esc(t('exampleLong')) + '</div>';
    if (stopActive(p).length) h += '<div class="stopbanner">⛔ ' + esc(t('stopBanner')) + '</div>';
    h += stepperHTML(p, step);
    const ed = isEditing(p, step);
    h += '<h2 class="steph">' + esc(t('step')) + ' ' + step + ': ' + esc(t('step' + step)) + (miss && unlocked(p, step) && (!p.done[step] || ed) ? ' <a class="chip" href="#gate" data-act="jump-gate">' + miss + ' ↓</a>' : '') +
      (p.done[step] && !ed && unlocked(p, step) ? ' <button class="btn small" data-act="edit-step">✏️ ' + esc(t('edit')) + '</button>' : '') + '</h2>';
    if (ed) h += '<div class="editbar">✏️ ' + esc(t('editing')) + ' <button class="btn small primary" data-act="edit-done">' + esc(t('editDone')) + '</button></div>';
    if (!unlocked(p, step)) {
      let first = 1; while (first < step && p.done[first] && !validate(p, first).length) first++;
      return h + '<section class="card locked"><p>🔒 ' + esc(t('locked')) + '</p><a class="btn primary" href="#/p/' + p.id + '/' + first + '">' + esc(t('step')) + ' ' + first + ': ' + esc(t('step' + first)) + ' →</a></section>';
    }
    h += '<fieldset class="stepbody"' + (p.done[step] && !ed ? ' disabled' : '') + '>' + [null, step1, step2, step3, step4, step5][step](p) + '</fieldset>';
    h += gateHTML(p, step);
    if (step === 5) h += pdfCard(p);
    return h;
  }
  function projPanel(p) {
    return card('⚙️ ' + esc(t('editProject')),
      '<div class="field"><label for="pp_name">' + esc(t('projectName')) + '</label><input id="pp_name" data-b="name" data-rr value="' + esc(p.name) + '"></div>' +
      '<label class="check"><input type="checkbox" data-b="example"' + (p.example ? ' checked' : '') + '> ' + esc(t('markExample')) + '</label>' +
      '<div class="stack"><button class="btn" data-act="proj-dup">📄 ' + esc(t('duplicate')) + '</button><small class="muted">' + esc(t('duplicateHint')) + '</small>' +
      '<button class="btn" data-act="proj-share">📤 ' + esc(t('shareProject')) + '</button><small class="muted">' + esc(t('shareProjectHint')) + '</small>' +
      '<button class="btn danger" data-act="del-project">🗑 ' + esc(t('delete')) + '</button></div>', 'projpanel');
  }

  function photoGrid(p, path, removable) {
    const list = getPath(p, path) || [];
    return '<div class="photos">' + list.map((ph, i) =>
      '<figure><img src="' + ph.src + '" alt="">' +
      '<input data-b="' + path + '.' + i + '.cap" value="' + esc(ph.cap) + '" placeholder="' + esc(t('photoCaption')) + '">' +
      (removable ? '<button class="x" data-act="photo-del" data-path="' + path + '" data-i="' + i + '" aria-label="' + esc(t('remove')) + '">×</button>' : '') + '</figure>').join('') + '</div>';
  }

  function step1(p) {
    const svcHint = '';
    return card('', field(p, t('projectName'), 'name', { req: true }) +
        '<div class="field"><label for="f_service">' + esc(t('service')) + ' <span class="req">*</span></label><select id="f_service" data-b="service" data-rr>' + opts(SERVICES, 'svc_', p.service, false) + '</select>' + svcHint + '</div>' +
        field(p, t('client'), 'survey.client', { req: true }) + field(p, t('contact'), 'survey.contact') +
        field(p, t('address'), 'survey.address', { req: true, rows: 2 }) +
        field(p, t('buildingType'), 'survey.buildingType', { req: true, options: ['factory', 'office', 'house', 'retail', 'hospital', 'school', 'other'], prefix: 'bt_' }) +
        '<div class="grid2">' + field(p, t('area'), 'survey.area', { req: true, type: 'number' }) +
        (p.service === 'solar' ? field(p, t('panels'), 'survey.panels', { type: 'number' }) : field(p, t('height'), 'survey.height')) + '</div>') +
      card(esc(t('access')) + ', ' + esc(t('water').toLowerCase()) + ', ' + esc(t('power').toLowerCase()),
        field(p, t('access'), 'survey.access', { req: true, rows: 2, hint: t('accessHint') }) +
        '<div class="grid2">' + field(p, t('water'), 'survey.water', { req: true, options: ['yes', 'limited', 'no'], prefix: 'av_' }) +
        field(p, t('power'), 'survey.power', { req: true, options: ['yes', 'limited', 'no'], prefix: 'av_' }) + '</div>' +
        field(p, t('waterNote'), 'survey.waterNote') + field(p, t('powerNote'), 'survey.powerNote')) +
      card(esc(t('hazards')) + ' & ' + esc(t('chemicals').toLowerCase()),
        field(p, t('hazards'), 'survey.hazards', { req: true, rows: 3, hint: t('hazardsHint') }) +
        field(p, t('chemicals'), 'survey.chemicals', { req: true, rows: 2, hint: t('chemicalsHint') })) +
      card(esc(t('photos')) + ' <span class="req">*</span> <small class="muted">(' + esc(t('minPhotos', { n: P().minPhotos })) + ')</small>',
        photoGrid(p, 'survey.photos', true) +
        '<label class="btn upload">📷 ' + esc(t('addPhoto')) + '<input type="file" accept="image/*" multiple data-photo-add="survey.photos" hidden></label>') +
      card('', '<div class="grid2">' + field(p, t('surveyor'), 'survey.surveyor', { req: true }) + field(p, t('surveyDate'), 'survey.surveyDate', { req: true, type: 'date' }) + '</div>');
  }

  function step2(p) {
    const s = p.schedule;
    const crew = (s.crew || []).map((c, i) =>
      '<div class="rowitem"><div class="grid3">' +
      '<div class="field"><label>' + esc(t('crewName')) + '</label><input data-b="schedule.crew.' + i + '.name" data-rr value="' + esc(c.name) + '"></div>' +
      '<div class="field"><label>' + esc(t('role')) + '</label><select data-b="schedule.crew.' + i + '.role">' + opts(ROLES, 'role_', c.role) + '</select></div>' +
      '<div class="field"><label>' + esc(t('phone')) + '</label><input type="tel" data-b="schedule.crew.' + i + '.phone" value="' + esc(c.phone) + '"></div>' +
      '</div><button class="x" data-act="list-del" data-path="schedule.crew" data-i="' + i + '" aria-label="' + esc(t('remove')) + '">×</button></div>').join('');
    const names = (s.crew || []).filter((c) => !blank(c.name)).map((c) => c.name);
    const tasks = (s.tasks || []).map((x, i) =>
      '<div class="rowitem"><div class="grid2">' +
      '<div class="field"><label>' + esc(t('taskText')) + '</label><input data-b="schedule.tasks.' + i + '.text" value="' + esc(x.text) + '"></div>' +
      '<div class="field"><label>' + esc(t('assignee')) + '</label><select data-b="schedule.tasks.' + i + '.who"><option value="">' + esc(t('choose')) + '</option>' +
      names.map((n) => '<option' + (n === x.who ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></div>' +
      '</div><button class="x" data-act="list-del" data-path="schedule.tasks" data-i="' + i + '" aria-label="' + esc(t('remove')) + '">×</button></div>').join('');
    return card('', '<div class="grid2">' + field(p, t('startDate'), 'schedule.startDate', { req: true, type: 'date' }) + field(p, t('endDate'), 'schedule.endDate', { req: true, type: 'date' }) +
        field(p, t('startTime'), 'schedule.startTime', { type: 'time' }) + field(p, t('backupDate'), 'schedule.backupDate', { req: true, type: 'date', hint: t('backupHint') }) + '</div>') +
      card(esc(t('crew')) + ' <span class="req">*</span>', crew + '<div class="row wrap"><button class="btn" data-act="crew-add">+ ' + esc(t('addCrew')) + '</button>' +
        ((P().roster || []).filter((c) => !blank(c.name)).length ? '<select class="roster-pick" data-roster aria-label="' + esc(t('addFromRoster')) + '"><option value="">' + esc(t('addFromRoster')) + '</option>' +
          P().roster.map((c, i) => blank(c.name) ? '' : '<option value="' + i + '">' + esc(c.name) + (c.role ? ' — ' + esc(t('role_' + c.role)) : '') + '</option>').join('') + '</select>' : '') + '</div>') +
      card(esc(t('tasks')) + ' <span class="req">*</span>', tasks + '<button class="btn" data-act="task-add">+ ' + esc(t('addTask')) + '</button>');
  }

  function step3(p) {
    const e = p.equip; let h = '';
    if (p.service === 'solar') h += card(esc(t('cat_drone')), '<div class="grid2">' + field(p, t('batteriesPlanned'), 'equip.batteriesPlanned', { req: true, type: 'number' }) + field(p, t('batteriesCharged'), 'equip.batteriesCharged', { req: true, type: 'number' }) + '</div>');
    CATS.forEach((cat) => {
      const items = e.items.filter((it) => (it.cat || 'tools') === cat); if (!items.length) return;
      h += card(esc(t('cat_' + cat)), items.map((it) => checkItem(p, it, 'equip.checked.' + it.k, (cat === 'permit' || cat === 'insurance' || cat === 'drone') ? 'equip.notes.' + it.k : null)).join(''));
    });
    h += card('', field(p, t('checkedBy'), 'equip.checkedBy', { req: true }) + (!p.done[3] ? '<button class="btn link" data-act="refresh-tpl">↻ ' + esc(t('refreshTpl')) + '</button>' : ''));
    return h;
  }
  function checkItem(p, it, path, notePath, timePath) {
    const on = !!getPath(p, path);
    return '<div class="ck' + (on ? ' on' : it.req ? ' need' : '') + '"><label class="check"><input type="checkbox" data-b="' + path + '"' + (timePath ? ' data-time="' + timePath + '"' : '') + (on ? ' checked' : '') + '> <span>' + esc(itemText(it)) + verifyTag(it) +
      (it.req ? '' : ' <small class="muted">(' + esc(t('optional')) + ')</small>') + (timePath && getPath(p, timePath) && on ? ' <small class="muted">· ' + esc(getPath(p, timePath)) + '</small>' : '') + '</span></label>' +
      (notePath ? '<input class="note" data-b="' + notePath + '" value="' + esc(getPath(p, notePath)) + '" placeholder="' + esc(t('note')) + '">' : '') + '</div>';
  }

  function step4(p) {
    const j = p.job; const crew = p.schedule.crew || [];
    const stops = j.stopItems.map((it) => {
      const a = j.stopAns[it.k];
      return '<div class="stopq ' + (a || 'unans') + '"><div>' + esc(itemText(it)) + verifyTag(it) + '</div><div class="seg">' +
        '<label><input type="radio" name="st_' + it.k + '" data-stop="' + it.k + '" value="clear"' + (a === 'clear' ? ' checked' : '') + '> ' + esc(t('clear')) + '</label>' +
        '<label class="stop"><input type="radio" name="st_' + it.k + '" data-stop="' + it.k + '" value="present"' + (a === 'present' ? ' checked' : '') + '> ' + esc(t('present')) + '</label></div></div>';
    }).join('');
    const kname = {}; j.stopItems.forEach((it) => { kname[it.k] = itemText(it); });
    const log = j.stopLog.length ? '<h4>' + esc(t('stopLog')) + '</h4><ul class="log">' + j.stopLog.map((l) => '<li><b>' + esc(l.time) + '</b> ' + esc(t(l.s === 'stop' ? 'stopped' : 'resumed')) + ': ' + esc(kname[l.k] || l.k) + (l.note ? ' — ' + esc(l.note) : '') + '</li>').join('') + '</ul>' : '';
    const att = crew.filter((c) => !blank(c.name)).map((c) => '<label class="check"><input type="checkbox" data-b="job.att.' + c.id + '"' + (j.att[c.id] ? ' checked' : '') + '> ' + esc(c.name) + ' <small class="muted">(' + esc(t('role_' + c.role)) + ')</small></label>').join('');
    const inc = j.incidents.map((x, i) =>
      '<div class="rowitem inc"><div class="grid2">' +
      '<div class="field"><label>' + esc(t('incTime')) + '</label><input type="time" data-b="job.incidents.' + i + '.time" value="' + esc(x.time) + '"></div>' +
      '<div class="field"><label>' + esc(t('incType')) + '</label><select data-b="job.incidents.' + i + '.type">' + opts(['nearmiss', 'injury', 'property', 'equipment', 'env', 'other'], 'inc_', x.type) + '</select></div></div>' +
      '<div class="field"><label>' + esc(t('incDesc')) + '</label><textarea rows="2" data-b="job.incidents.' + i + '.desc">' + esc(x.desc) + '</textarea></div>' +
      '<div class="field"><label>' + esc(t('incAction')) + '</label><textarea rows="2" data-b="job.incidents.' + i + '.action">' + esc(x.action) + '</textarea></div>' +
      '<button class="x" data-act="list-del" data-path="job.incidents" data-i="' + i + '" aria-label="' + esc(t('remove')) + '">×</button></div>').join('');
    return (windHigh(p) ? '<div class="stopbanner">💨 ' + esc(t('windBanner')) + ' (' + esc(j.wind) + ' > ' + windLimit(p) + ' km/h)</div>' : '') + card('⛅ ' + esc(t('weatherCheck')), (windLimit(p) ? '<p class="muted">' + esc(t('windLimit', { s: t('svcShort_' + p.service) })) + ': <b>' + windLimit(p) + '</b>' + (P().windOk ? '' : ' <span class="verify">[VERIFY]</span>') + '</p>' : '') + '<div class="grid3">' + field(p, t('checkTime'), 'job.checkTime', { req: true, type: 'time' }) +
        field(p, t('wind'), 'job.wind', { req: true, type: 'number' }) + field(p, t('weather'), 'job.weather', { req: true, options: ['clear', 'cloudy', 'drizzle', 'rain', 'storm'], prefix: 'w_' }) + '</div>') +
      card('⛔ ' + esc(t('stopWork')) + ' <span class="req">*</span>', '<p class="muted">' + esc(t('stopWorkIntro')) + '</p>' + (stopActive(p).length ? '<div class="stopbanner">⛔ ' + esc(t('stopBanner')) + '</div>' : '') + stops + log, 'stopcard') +
      card('🦺 ' + esc(t('briefing')), '<div class="grid2">' + field(p, t('briefTime'), 'job.briefTime', { req: true, type: 'time' }) + field(p, t('briefedBy'), 'job.briefedBy', { req: true }) + '</div>' +
        j.briefItems.map((it) => checkItem(p, it, 'job.briefDone.' + it.k)).join('') +
        '<h4>' + esc(t('attendees')) + ' <span class="req">*</span></h4>' + (att || '<p class="muted">—</p>')) +
      card('📋 ' + esc(t('sopSteps')), '<ol class="sop">' + j.sop.map((it) => '<li>' + checkItem(p, it, 'job.sopDone.' + it.k, null, 'job.sopTime.' + it.k) + '</li>').join('') + '</ol>') +
      card('📝 ' + esc(t('notes')), field(p, t('notes'), 'job.notes', { rows: 4 })) +
      card('⚠️ ' + esc(t('incidents')) + ' <span class="req">*</span>', (j.incidents.length ? '' : '<label class="check"><input type="checkbox" data-b="job.noIncidents"' + (j.noIncidents ? ' checked' : '') + '> ' + esc(t('noIncidents')) + '</label>') +
        inc + '<button class="btn" data-act="inc-add">+ ' + esc(t('addIncident')) + '</button>');
  }

  function step5(p) {
    const r = p.report; const sp = p.survey.photos || [];
    const slot = (i, side) => {
      const src = r.pairs[i][side];
      return '<div class="slot"><div class="sl">' + esc(t(side)) + '</div>' + (src ? '<img src="' + src + '" alt="">' : '<div class="ph">—</div>') +
        '<label class="btn small upload">📷<input type="file" accept="image/*" data-photo-set="report.pairs.' + i + '.' + side + '" hidden></label>' +
        (side === 'before' && sp.length ? '<select class="small" data-survey-pick="report.pairs.' + i + '.before"><option value="">' + esc(t('useSurvey')) + '</option>' + sp.map((ph, k) => '<option value="' + k + '">' + (k + 1) + '. ' + esc(ph.cap || '') + '</option>').join('') + '</select>' : '') + '</div>';
    };
    const pairs = r.pairs.map((x, i) =>
      '<div class="rowitem pair"><div class="field"><label>' + esc(t('pairLabel')) + '</label><input data-b="report.pairs.' + i + '.label" value="' + esc(x.label) + '"></div>' +
      '<div class="pairimgs">' + slot(i, 'before') + slot(i, 'after') + '</div>' +
      '<button class="x" data-act="list-del" data-path="report.pairs" data-i="' + i + '" aria-label="' + esc(t('remove')) + '">×</button></div>').join('');
    return card('📸 ' + esc(t('pairs')) + ' <span class="req">*</span>', pairs + '<button class="btn" data-act="pair-add">+ ' + esc(t('addPair')) + '</button>') +
      card('', field(p, t('workDone'), 'report.workDone', { req: true, rows: 4 }) + field(p, t('issues'), 'report.issues', { req: true, rows: 3, hint: t('issuesHint') }) + field(p, t('recommendations'), 'report.recommendations', { rows: 2 })) +
      card('✍️ ' + esc(t('signoff')), '<div class="grid2">' + field(p, t('signName'), 'report.signName', { req: true }) + field(p, t('signPos'), 'report.signPos') + '</div>' +
        field(p, t('signDate'), 'report.signDate', { req: true, type: 'date' }) +
        '<label>' + esc(t('signature')) + ' <span class="req">*</span></label><div class="sigwrap"><canvas id="sig" data-path="report.signature" aria-label="' + esc(t('signHere')) + '"></canvas><span class="sighint">' + esc(t('signHere')) + '</span></div>' +
        '<button class="btn link" data-act="sig-clear">' + esc(t('clearSig')) + '</button>') +
      '';
  }
  function pdfCard(p) {
    const pdfOk = !validate(p, 5).length;
    return card('📄 PDF', '<button id="pdfbtn" class="btn primary big" data-act="pdf"' + (pdfOk ? '' : ' disabled') + '>⬇ ' + esc(t('exportPdf')) + '</button>' +
      '<button class="btn link" data-act="pdf-dl"' + (pdfOk ? '' : ' disabled') + '>' + esc(t('pdfDownloadOnly')) + '</button>' + '<p class="muted" id="pdfnote">' + esc(pdfOk ? t('pdfShareHint') : t('pdfNeedsDone')) + '</p>');
  }

  /* ---------- signature pad ---------- */
  function initSignature() {
    const c = document.getElementById('sig'); if (!c) return;
    const p = S.projects[S.route.id]; const path = c.dataset.path;
    const ro = !!c.closest('fieldset[disabled]');
    const w = c.parentElement.clientWidth || 300, hgt = 160, dpr = window.devicePixelRatio || 1;
    c.width = w * dpr; c.height = hgt * dpr; c.style.width = w + 'px'; c.style.height = hgt + 'px';
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.lineWidth = 2.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0b2545';
    const cur = getPath(p, path);
    if (cur) { const im = new Image(); im.onload = () => g.drawImage(im, 0, 0, w, hgt); im.src = cur; c.parentElement.classList.add('has'); }
    if (ro) return;
    let drawing = false, last = null;
    const pos = (e) => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    c.addEventListener('pointerdown', (e) => { drawing = true; last = pos(e); c.setPointerCapture(e.pointerId); g.beginPath(); g.arc(last[0], last[1], 1, 0, 7); g.fillStyle = '#0b2545'; g.fill(); });
    c.addEventListener('pointermove', (e) => { if (!drawing) return; const q = pos(e); g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(q[0], q[1]); g.stroke(); last = q; });
    const end = () => {
      if (!drawing) return; drawing = false;
      // Save on a white background so the PDF shows it clearly.
      const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const og = o.getContext('2d');
      og.fillStyle = '#fff'; og.fillRect(0, 0, o.width, o.height); og.drawImage(c, 0, 0);
      setPath(p, path, o.toDataURL('image/png')); c.parentElement.classList.add('has'); saveProject(p); refreshGate();
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end); c.addEventListener('pointerleave', end);
  }

  /* ---------- templates editor ---------- */
  function viewTemplates() {
    const r = S.route; const tab = r.tab || 'equipment'; const svc = r.svc || 'solar';
    const T = tpl(); const hasSvc = tab === 'equipment' || tab === 'sop';
    const listPath = hasSvc ? tab + '.' + svc : tab; const list = getPath(T, listPath);
    const tabs = ['equipment', 'sop', 'briefing', 'stopWork'].map((k) => '<a class="' + (k === tab ? 'on' : '') + '" href="#/templates/' + k + (hasSvc || k === 'equipment' || k === 'sop' ? '/' + svc : '') + '">' + esc(t('tpl_' + k)) + '</a>').join('');
    const svcs = hasSvc ? '<div class="subtabs">' + SERVICES.map((s) => '<a class="' + (s === svc ? 'on' : '') + '" href="#/templates/' + tab + '/' + s + '">' + esc(t('svcShort_' + s)) + '</a>').join('') + '</div>' : '';
    const nOk = list.filter((i) => i.ok).length;
    const items = list.map((it, i) => {
      const base = listPath + '.' + i;
      return '<div class="tplitem' + (it.ok ? ' approved' : '') + '"><div class="tplnum">' + (i + 1) + '</div><div class="tplbody">' +
        '<div class="field"><label>' + esc(t('textId')) + '</label><textarea rows="2" data-t="' + base + '.id">' + esc(it.id) + '</textarea></div>' +
        '<div class="field"><label>' + esc(t('textEn')) + '</label><textarea rows="2" data-t="' + base + '.en">' + esc(it.en) + '</textarea></div>' +
        '<div class="row wrap">' + (tab === 'equipment' ? '<select data-t="' + base + '.cat" aria-label="' + esc(t('category')) + '">' + opts(CATS, 'cat_', it.cat, false) + '</select>' : '') +
        '<label class="check"><input type="checkbox" data-t="' + base + '.req"' + (it.req ? ' checked' : '') + '> ' + esc(t('isRequired')) + '</label>' +
        (it.ok ? '<span class="pill ok">✓ ' + esc(t('approvedBy', { b: it.by })) + '</span><button class="btn small" data-act="tpl-unapprove" data-path="' + base + '">' + esc(t('unapprove')) + '</button>'
          : '<span class="verify">[VERIFY]</span><button class="btn small" data-act="tpl-approve" data-path="' + base + '">✓ ' + esc(t('approve')) + '</button>') +
        '</div><div class="row wrap tplact"><button class="btn small" data-act="tpl-move" data-list="' + listPath + '" data-i="' + i + '" data-d="-1"' + (i === 0 ? ' disabled' : '') + '>↑ ' + esc(t('moveUp')) + '</button>' +
        '<button class="btn small" data-act="tpl-move" data-list="' + listPath + '" data-i="' + i + '" data-d="1"' + (i === list.length - 1 ? ' disabled' : '') + '>↓ ' + esc(t('moveDown')) + '</button>' +
        '<button class="btn small danger" data-act="tpl-del" data-list="' + listPath + '" data-i="' + i + '">' + esc(t('delete')) + '</button></div></div></div>';
    }).join('');
    return '<h2>' + esc(t('tplTitle')) + '</h2><p class="muted">' + esc(t('tplIntro')) + '</p><div class="note-verify">' + esc(t('verifyNote')) + '</div>' +
      '<div class="subtabs main">' + tabs + '</div>' + svcs +
      '<p class="muted">✓ ' + nOk + ' / ' + list.length + '</p>' + items +
      '<button class="btn primary" data-act="tpl-add" data-list="' + listPath + '">+ ' + esc(t('addItem')) + '</button>' +
      card('📤 ' + esc(t('tplShare')), '<p class="muted">' + esc(t('tplShareHint')) + '</p><div class="row wrap"><button class="btn primary" data-act="tpl-export">📤 ' + esc(t('tplShare')) + '</button>' +
        '<label class="btn upload">📥 ' + esc(t('tplImport')) + '<input type="file" accept=".json,application/json" data-tpl-import hidden></label></div>') +
      '<p class="danger-zone"><button class="btn link danger" data-act="tpl-reset">' + esc(t('resetTpl')) + '</button></p>';
  }

  /* ---------- settings ---------- */
  function sfield(label, path, type, extra) {
    const v = getPath(P(), path); const id = 's_' + path.replace(/\./g, '_');
    return '<div class="field"><label for="' + id + '">' + esc(label) + '</label><input id="' + id + '" data-s="' + path + '" type="' + (type || 'text') + '"' + (type === 'number' ? ' inputmode="numeric" min="0" step="1"' : '') + ' value="' + esc(v) + '"' + (extra || '') + '></div>';
  }
  function viewSettings() {
    const pr = P();
    const roles = '<table class="roles"><thead><tr><th></th>' + SERVICES.map((s) => '<th>' + esc(t('svcShort_' + s)) + '</th>').join('') + '</tr></thead><tbody>' +
      ROLES.filter((r) => r !== 'other').map((r) => '<tr><td>' + esc(t('role_' + r)) + '</td>' + SERVICES.map((s) => '<td><input type="checkbox" data-role="' + s + '.' + r + '"' + ((pr.roles[s] || []).includes(r) ? ' checked' : '') + ' aria-label="' + esc(t('svcShort_' + s) + ' ' + t('role_' + r)) + '"></td>').join('') + '</tr>').join('') + '</tbody></table>';
    const roster = (pr.roster || []).map((c, i) => '<div class="rowitem"><div class="grid3">' +
      '<div class="field"><label>' + esc(t('crewName')) + '</label><input data-s="roster.' + i + '.name" value="' + esc(c.name) + '"></div>' +
      '<div class="field"><label>' + esc(t('role')) + '</label><select data-s="roster.' + i + '.role">' + opts(ROLES, 'role_', c.role) + '</select></div>' +
      '<div class="field"><label>' + esc(t('phone')) + '</label><input type="tel" data-s="roster.' + i + '.phone" value="' + esc(c.phone) + '"></div></div>' +
      '<button class="x" data-act="roster-del" data-i="' + i + '" aria-label="' + esc(t('remove')) + '">×</button></div>').join('');
    const hasDemo = Object.values(S.projects).some(isDemo);
    return '<h2>' + esc(t('settings')) + '</h2>' +
      card('🏢 ' + esc(t('company')), sfield(t('companyName'), 'company.name') + sfield(t('companyAddress'), 'company.address') + '<div class="grid2">' + sfield(t('companyPhone'), 'company.phone', 'tel') + sfield(t('companyEmail'), 'company.email', 'email') + '</div>') +
      card('👷 ' + esc(t('roster')), '<p class="muted">' + esc(t('rosterHint')) + '</p>' + (roster || '<p class="muted">' + esc(t('rosterEmpty')) + '</p>') + '<button class="btn" data-act="roster-add">+ ' + esc(t('addCrew')) + '</button>') +
      card('📏 ' + esc(t('rules')), '<div class="grid3">' + sfield(t('minPhotos'), 'minPhotos', 'number') + sfield(t('minCrew'), 'minCrew', 'number') + sfield(t('minAttendees'), 'minAttendees', 'number') + '</div>' +
        '<h4>' + esc(t('requiredRoles')) + '</h4>' + roles) +
      card('💨 ' + esc(t('windTitle')) + (pr.windOk ? ' <span class="pill ok">✓ ' + esc(t('approvedBy', { b: pr.windBy })) + '</span>' : ' <span class="verify">[VERIFY]</span>'),
        '<p class="muted">' + esc(t('windIntro')) + '</p>' + SERVICES.map((s) => sfield(t('windLimit', { s: t('svcShort_' + s) }), 'wind.' + s, 'number')).join('') +
        (pr.windOk ? '<button class="btn small" data-act="wind-unapprove">' + esc(t('unapprove')) + '</button>' : '<button class="btn small" data-act="wind-approve">✓ ' + esc(t('approve')) + '</button>')) +
      viewBackup() + installCard() +
      card('🎬 ' + esc(t('demoTitle')), '<p class="muted">' + esc(t('demoIntro')) + '</p><div class="row wrap"><button class="btn" data-act="demo-load">' + esc(t('loadDemo')) + '</button>' +
        (hasDemo ? '<button class="btn danger" data-act="demo-remove">' + esc(t('removeDemo')) + '</button>' : '') + '</div>') +
      '<p class="muted center">' + esc(t('version')) + ': ' + APP_VERSION + '</p>';
  }

  /* ---------- backup ---------- */
  function viewBackup() {
    const lb = S.settings.lastBackup;
    return '<h3 class="sect">💾 ' + esc(t('backupTitle')) + '</h3><p class="muted">' + esc(t('backupIntro')) + '</p>' +
      card('', '<p>' + esc(t('lastBackup')) + ': <b>' + (lb ? esc(new Date(lb).toLocaleString(lang() === 'en' ? 'en-GB' : 'id-ID')) : esc(t('never'))) + '</b></p>' +
        '<p>' + esc(t('projects')) + ': <b>' + Object.keys(S.projects).length + '</b> · ' + esc(t('storage')) + ': <b id="storeinfo">…</b></p>' +
        '<button class="btn primary big" data-act="backup">⬇ ' + esc(t('exportBackup')) + '</button>') +
      card(esc(t('restoreBackup')), '<fieldset><legend>' + esc(t('restoreMode')) + '</legend>' +
        '<label class="check"><input type="radio" name="rmode" value="merge" checked> ' + esc(t('restoreMerge')) + '</label>' +
        '<label class="check"><input type="radio" name="rmode" value="replace"> ' + esc(t('restoreReplace')) + '</label></fieldset>' +
        '<label class="btn upload">⬆ ' + esc(t('restoreBackup')) + '<input type="file" accept=".json,application/json" data-restore hidden></label>') +
      card('', '<p id="offline" class="muted"></p>');
  }
  function installCard() {
    if (isStandalone()) return card('📱 ' + esc(t('installTitle')), '<p class="okmsg">✓ ' + esc(t('installedOk')) + '</p>');
    return card('📱 ' + esc(t('installTitle')), '<p class="muted">' + esc(t('installIntro')) + '</p>' +
      (installEvt ? '<button class="btn primary big" data-act="install">📲 ' + esc(t('installBtn')) + '</button>' : '') +
      '<h4>iPhone / iPad (Safari)</h4><ol class="steps"><li>' + esc(t('ios1')) + '</li><li>' + esc(t('ios2')) + '</li><li>' + esc(t('ios3')) + '</li></ol>' +
      '<h4>Android (Chrome)</h4><ol class="steps"><li>' + esc(t('and1')) + '</li><li>' + esc(t('and2')) + '</li><li>' + esc(t('and3')) + '</li></ol>' +
      '<p class="muted">' + esc(t('installNote')) + '</p>');
  }
  function fillBackupInfo() {
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then((e) => { const el = document.getElementById('storeinfo'); if (el) el.textContent = (e.usage / 1048576).toFixed(1) + ' MB'; });
    const o = document.getElementById('offline');
    if (o) o.textContent = (navigator.serviceWorker && navigator.serviceWorker.controller) ? '✓ ' + t('offlineReady') : (location.protocol === 'file:' ? '✓ ' + t('offlineReady') + ' (file)' : t('offlineNo'));
  }
  // Phones: open the share sheet (WhatsApp, email, Files, Drive). Computers / no share support: normal download.
  async function saveFile(name, blob, mode) {
    const file = new File([blob], name, { type: blob.type });
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (mode !== 'download' && (mode === 'share' || touch) && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return 'shared'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; /* fall through to download */ }
    }
    download(name, blob); return 'downloaded';
  }
  function download(name, blob) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function doBackup() {
    flushSaves();
    const data = { app: 'scs-ops', format: 1, exportedAt: new Date().toISOString(), settings: { lang: S.settings.lang, templates: S.settings.templates, params: S.settings.params }, projects: Object.values(S.projects) };
    saveFile('scs-ops-backup-' + today() + '.json', new Blob([JSON.stringify(data)], { type: 'application/json' }));
    S.settings.lastBackup = Date.now(); saveSettings(); rerender();
  }
  async function doRestore(file, mode) {
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { data = null; }
    if (!data || data.app !== 'scs-ops' || !Array.isArray(data.projects)) { alert(t('restoreBad')); return; }
    if (mode === 'replace') { await DB.clearProjects(); S.projects = {}; }
    for (const p of data.projects) { if (p && p.id) { S.projects[p.id] = p; await DB.putProject(p); } }
    if (data.settings && data.settings.templates) { S.settings.templates = data.settings.templates; if (data.settings.params) S.settings.params = mergeParams(data.settings.params); await saveSettings(); }
    alert(t('restoreDone', { n: data.projects.length })); rerender();
  }

  /* ---------- routing ---------- */
  function parseRoute() {
    const h = location.hash.replace(/^#\/?/, '').split('/');
    if (h[0] === 'p' && h[1]) S.route = { view: 'project', id: h[1], step: parseInt(h[2], 10) || 1 };
    else if (h[0] === 'templates') S.route = { view: 'templates', tab: h[1] || 'equipment', svc: h[2] || 'solar' };
    else if (h[0] === 'settings' || h[0] === 'backup') S.route = { view: 'settings' };
    else S.route = { view: 'home' };
    if (!S.editing || S.route.view !== 'project' || S.editing.id !== S.route.id || S.editing.step !== S.route.step) S.editing = null;
    render(); window.scrollTo(0, 0);
  }

  /* ---------- events ---------- */
  function onValue(el) {
    const r = S.route;
    if (el.dataset.t != null) { // template editor
      const path = el.dataset.t; const v = el.type === 'checkbox' ? el.checked : el.value;
      setPath(tpl(), path, v);
      const item = getPath(tpl(), path.split('.').slice(0, -1).join('.'));
      if (item.ok) { item.ok = false; item.by = ''; rerender(); }
      saveSettings().then(flashSaved);
      return false;
    }
    if (el.dataset.s != null) { // settings screen
      const path = el.dataset.s; let v = el.value;
      if (el.type === 'number') v = el.value === '' ? 0 : Math.max(0, Number(el.value));
      setPath(P(), path, v);
      if (path.startsWith('wind.') && P().windOk) { P().windOk = false; P().windBy = ''; rerender(); }
      saveSettings().then(flashSaved);
      return false;
    }
    if (el.dataset.b == null || r.view !== 'project') return false;
    const p = S.projects[r.id]; const path = el.dataset.b;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'number') v = el.value === '' ? '' : Number(el.value);
    const old = getPath(p, path);
    setPath(p, path, v);
    if (el.dataset.time) setPath(p, el.dataset.time, v ? nowTime() : '');
    if (path === 'service' && old !== v) snapshotTemplates(p, false);
    saveProject(p);
    return true;
  }
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.type === 'checkbox' || el.type === 'radio' || el.tagName === 'SELECT' || el.type === 'file') return;
    if (onValue(el)) refreshGate();
  });
  document.addEventListener('change', async (e) => {
    const el = e.target; const r = S.route; const p = r.view === 'project' ? S.projects[r.id] : null;
    if (el.dataset.photoAdd != null && p) {
      const list = getPath(p, el.dataset.photoAdd) || []; for (const f of el.files) { try { list.push({ id: uid(), src: await compress(f), cap: '' }); } catch (err) { alert(err.message); } }
      setPath(p, el.dataset.photoAdd, list); saveProject(p); rerender(); return;
    }
    if (el.dataset.photoSet != null && p) {
      if (el.files[0]) { try { setPath(p, el.dataset.photoSet, await compress(el.files[0])); } catch (err) { alert(err.message); } }
      saveProject(p); rerender(); return;
    }
    if (el.dataset.surveyPick != null && p) {
      const ph = p.survey.photos[Number(el.value)]; if (ph) { setPath(p, el.dataset.surveyPick, ph.src); const pairPath = el.dataset.surveyPick.replace(/\.before$/, '.label'); if (blank(getPath(p, pairPath)) && ph.cap) setPath(p, pairPath, ph.cap); }
      saveProject(p); rerender(); return;
    }
    if (el.dataset.stop != null && p) {
      const k = el.dataset.stop; const prev = p.job.stopAns[k]; const v = el.value;
      if (prev === 'present' && v === 'clear') {
        const note = prompt(t('resumeQ'));
        if (note == null || !note.trim()) { rerender(); return; }
        p.job.stopLog.push({ time: nowTime(), date: today(), k: k, s: 'resume', note: note.trim() });
      } else if (v === 'present' && prev !== 'present') {
        p.job.stopLog.push({ time: nowTime(), date: today(), k: k, s: 'stop' });
      }
      p.job.stopAns[k] = v; saveProject(p); rerender(); return;
    }
    if (el.dataset.role != null) {
      const [svc, role] = el.dataset.role.split('.'); const list = P().roles[svc] || (P().roles[svc] = []);
      const i = list.indexOf(role); if (el.checked && i < 0) list.push(role); if (!el.checked && i >= 0) list.splice(i, 1);
      saveSettings().then(flashSaved); return;
    }
    if (el.dataset.roster != null && p) {
      const c = P().roster[Number(el.value)];
      if (c) p.schedule.crew.push({ id: uid(), name: c.name, role: c.role || '', phone: c.phone || '' });
      saveProject(p); rerender(); return;
    }
    if (el.dataset.tplImport != null) {
      let data = null; try { data = JSON.parse(await el.files[0].text()); } catch (err) { data = null; }
      el.value = '';
      const tp = data && (data.app === 'scs-ops-templates' ? data : (data.app === 'scs-ops' && data.settings ? { templates: data.settings.templates, params: data.settings.params } : null));
      if (!tp || !tp.templates || !tp.templates.equipment) { alert(t('tplBad')); return; }
      if (!confirm(t('tplImportQ'))) return;
      S.settings.templates = tp.templates; if (tp.params) S.settings.params = mergeParams(tp.params);
      await saveSettings(); alert(t('tplImported')); rerender(); return;
    }
    if (el.dataset.restore != null) {
      const mode = (document.querySelector('input[name=rmode]:checked') || {}).value || 'merge';
      if (mode === 'replace' && !confirm(t('restoreReplace') + '?')) { el.value = ''; return; }
      if (el.files[0]) await doRestore(el.files[0], mode); return;
    }
    const isText = el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !['checkbox', 'radio', 'date', 'time'].includes(el.type));
    if (isText && el.dataset.rr == null && el.dataset.t == null) { if (onValue(el)) refreshGate(); return; }
    if (el.dataset.s != null) { onValue(el); return; }
    if (onValue(el) || el.dataset.t != null) rerender();
  });
  document.addEventListener('submit', (e) => {
    const f = e.target; if (f.dataset.form !== 'new') return; e.preventDefault();
    const name = f.name.value.trim(), svc = f.service.value; if (!name || !svc) return;
    const p = newProject(name, svc, f.example.checked); S.projects[p.id] = p;
    saveProject(p, true).then(() => { location.hash = '#/p/' + p.id + '/1'; });
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act],.lang-btn'); if (!b) return;
    if (b.classList.contains('lang-btn')) { S.settings.lang = b.dataset.lang; saveSettings(); rerender(); return; }
    const act = b.dataset.act; const r = S.route; const p = r.view === 'project' ? S.projects[r.id] : null;
    const T = tpl();
    switch (act) {
      case 'toggle-new': { const f = document.getElementById('newform'); f.classList.toggle('hidden'); if (!f.classList.contains('hidden')) f.querySelector('input').focus(); break; }
      case 'jump-gate': e.preventDefault(); document.getElementById('gate').scrollIntoView({ behavior: 'smooth' }); break;
      case 'complete': {
        const s = Number(b.dataset.step); const miss = validate(p, s);
        if (miss.length) { alert(t('cantComplete') + '\n• ' + miss.join('\n• ')); return; }
        p.done[s] = true; p.doneAt[s] = Date.now(); saveProject(p, true);
        location.hash = '#/p/' + p.id + '/' + (s < 5 ? s + 1 : 5); if (s === 5) rerender(); break;
      }
      case 'edit-step': S.editing = { id: p.id, step: r.step }; rerender(); break;
      case 'edit-done': S.editing = null; saveProject(p, true); rerender(); window.scrollTo(0, 0); break;
      case 'proj-panel': S.projPanel = S.projPanel === p.id ? null : p.id; rerender(); break;
      case 'proj-dup': {
        const q = newProject(p.name + ' ' + t('copySuffix'), p.service, false);
        q.survey = clone(p.survey); q.survey.surveyDate = today();
        q.schedule.crew = clone(p.schedule.crew); q.schedule.tasks = clone(p.schedule.tasks);
        S.projects[q.id] = q; S.projPanel = null; saveProject(q, true).then(() => { location.hash = '#/p/' + q.id + '/1'; }); break;
      }
      case 'proj-share': flushSaves(); saveFile('scs-proyek-' + p.name.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) + '.json', new Blob([JSON.stringify({ app: 'scs-ops', format: 1, exportedAt: new Date().toISOString(), projects: [p] })], { type: 'application/json' })); break;
      case 'roster-add': (P().roster = P().roster || []).push({ name: '', role: '', phone: '' }); saveSettings(); rerender(); break;
      case 'roster-del': P().roster.splice(Number(b.dataset.i), 1); saveSettings(); rerender(); break;
      case 'wind-approve': { const by = prompt(t('approverQ')); if (by && by.trim()) { P().windOk = true; P().windBy = by.trim() + ' · ' + today(); saveSettings(); rerender(); } break; }
      case 'wind-unapprove': P().windOk = false; P().windBy = ''; saveSettings(); rerender(); break;
      case 'tpl-export': saveFile('scs-template-' + today() + '.json', new Blob([JSON.stringify({ app: 'scs-ops-templates', format: 1, exportedAt: new Date().toISOString(), templates: S.settings.templates, params: S.settings.params })], { type: 'application/json' })); break;
      case 'demo-load': loadDemo(b); break;
      case 'demo-remove': Object.values(S.projects).filter(isDemo).forEach((q) => { delete S.projects[q.id]; DB.delProject(q.id); }); rerender(); break;
      case 'del-project': if (confirm(t('deleteProjectQ', { n: p.name }))) { S.projPanel = null; delete S.projects[p.id]; clearTimeout(timers[p.id]); DB.delProject(p.id).then(() => { location.hash = '#/'; }); } break;
      case 'photo-del': case 'list-del': { const list = getPath(p, b.dataset.path); list.splice(Number(b.dataset.i), 1); saveProject(p); rerender(); break; }
      case 'crew-add': p.schedule.crew.push({ id: uid(), name: '', role: '', phone: '' }); saveProject(p); rerender(); break;
      case 'task-add': p.schedule.tasks.push({ text: '', who: '' }); saveProject(p); rerender(); break;
      case 'inc-add': p.job.incidents.push({ time: nowTime(), type: '', desc: '', action: '' }); p.job.noIncidents = false; saveProject(p); rerender(); break;
      case 'pair-add': p.report.pairs.push({ label: '', before: '', after: '' }); if (!p.report.signDate) p.report.signDate = today(); saveProject(p); rerender(); break;
      case 'sig-clear': p.report.signature = ''; saveProject(p); rerender(); break;
      case 'refresh-tpl': if (confirm(t('refreshQ'))) { snapshotTemplates(p, false); saveProject(p); rerender(); } break;
      case 'pdf': case 'pdf-dl': if (!validate(p, 5).length) { flushSaves(); window.SCS_PDF.build(p, { t, lang: lang(), itemText, approvalOf, params: P() }).then((f) => saveFile(f.name, f.blob, act === 'pdf-dl' ? 'download' : null)).catch((err) => alert('PDF: ' + err.message)); } break;
      case 'install': if (installEvt) { installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; rerender(); }); } break;
      case 'backup': doBackup(); break;
      case 'tpl-add': { const list = getPath(T, b.dataset.list); const isEq = b.dataset.list.startsWith('equipment'); list.push({ k: 'u' + uid(), id: t('newItem'), en: 'New item', req: true, cat: isEq ? 'tools' : undefined, ok: false, by: '' }); saveSettings(); rerender(); break; }
      case 'tpl-del': { const list = getPath(T, b.dataset.list); const i = Number(b.dataset.i); if (confirm(t('delete') + ': "' + itemText(list[i]) + '"?')) { list.splice(i, 1); saveSettings(); rerender(); } break; }
      case 'tpl-move': { const list = getPath(T, b.dataset.list); const i = Number(b.dataset.i), j = i + Number(b.dataset.d); if (j < 0 || j >= list.length) return; const x = list[i]; list[i] = list[j]; list[j] = x; saveSettings(); rerender(); break; }
      case 'tpl-approve': { const it = getPath(T, b.dataset.path); const by = prompt(t('approverQ')); if (by && by.trim()) { it.ok = true; it.by = by.trim() + ' · ' + today(); saveSettings(); rerender(); } break; }
      case 'tpl-unapprove': { const it = getPath(T, b.dataset.path); it.ok = false; it.by = ''; saveSettings(); rerender(); break; }
      case 'tpl-reset': if (confirm(t('resetQ'))) { S.settings.templates = clone(DEFAULTS); saveSettings(); rerender(); } break;
    }
  });
  async function loadDemo(btn) {
    if (!window.SCS_DEMO) return;
    const old = btn.textContent; btn.disabled = true; btn.textContent = t('demoLoading');
    try {
      const list = await window.SCS_DEMO.build({ newProject, today, clone, P });
      for (const q of list) { S.projects[q.id] = q; await DB.putProject(q); }
      location.hash = '#/'; rerender();
    } catch (err) { alert('Demo: ' + err.message); btn.disabled = false; btn.textContent = old; }
  }
  function showUpdate() {
    if (document.getElementById('updbar')) return;
    const d = document.createElement('div'); d.id = 'updbar'; d.className = 'updbar';
    d.innerHTML = '🔄 ' + esc(t('updateReady')) + ' <button class="btn small primary" onclick="location.reload()">' + esc(t('reloadNow')) + '</button>';
    document.body.appendChild(d);
  }
  function mergeParams(x) {
    const d = clone(window.SCS_PARAMS); x = x || {};
    return Object.assign(d, x, { company: Object.assign(d.company, x.company || {}), roles: Object.assign(d.roles, x.roles || {}), wind: Object.assign(d.wind, x.wind || {}), roster: Array.isArray(x.roster) ? x.roster : [] });
  }
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (S.settings) rerender(); });
  window.addEventListener('appinstalled', () => { installEvt = null; });
  const isStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  window.addEventListener('hashchange', parseRoute);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushSaves(); });
  window.addEventListener('pagehide', flushSaves);

  /* ---------- start ---------- */
  async function start() {
    try { await DB.open(); } catch (e) { document.getElementById('main').innerHTML = '<p class="card">Storage is not available in this browser: ' + esc(e) + '</p>'; return; }
    S.settings = (await DB.getKV('settings')) || { lang: 'id', templates: clone(DEFAULTS), lastBackup: null };
    if (!S.settings.templates) S.settings.templates = clone(DEFAULTS);
    S.settings.params = mergeParams(S.settings.params);
    await saveSettings();
    (await DB.allProjects()).forEach((p) => { S.projects[p.id] = p; });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        reg.addEventListener('updatefound', () => { const nw = reg.installing; if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdate(); }); });
        reg.update().catch(() => {});
      }).catch(() => {});
    }
    parseRoute();
    document.body.classList.add('ready');
  }
  window.SCS_APP = { S, validate, isComplete, saveFile, newProject, APP_VERSION };
  start();
})();
