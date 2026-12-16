/* Before-and-after report → PDF, made on the device with jsPDF (no server). */
(function () {
  'use strict';
  // jsPDF's built-in fonts only cover basic Latin, so swap a few symbols.
  const clean = (s) => String(s == null ? '' : s)
    .replace(/[—–]/g, '-').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/…/g, '...').replace(/•/g, '-').replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');

  async function build(p, ctx) {
    const { t, lang, itemText, approvalOf } = ctx; const co = (ctx.params && ctx.params.company) || {}; const coName = co.name || 'SCS Operations';
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, H = 297, M = 15, CW = W - 2 * M;
    let y = M;
    const loc = lang === 'en' ? 'en-GB' : 'id-ID';
    const fmtDate = (s) => { if (!s) return '-'; const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c).toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' }); };
    const NAVY = [11, 37, 69], TEAL = [0, 128, 128], GREY = [100, 100, 100], RED = [180, 30, 30];

    const newPage = () => { doc.addPage(); y = M + 8; };
    const ensure = (h) => { if (y + h > H - M - 8) newPage(); };
    const text = (s, o) => {
      o = o || {}; const size = o.size || 10; doc.setFontSize(size); doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
      doc.setTextColor.apply(doc, o.color || [0, 0, 0]);
      const x = M + (o.indent || 0); const lines = doc.splitTextToSize(clean(s), (o.width || CW) - (o.indent || 0));
      const lh = size * 0.42;
      lines.forEach((ln) => { ensure(lh); doc.text(ln, x, y + lh * 0.8); y += lh; });
      y += o.after == null ? 1.5 : o.after;
    };
    const heading = (s) => { ensure(14); y += 3; doc.setFillColor.apply(doc, NAVY); doc.rect(M, y, CW, 7.5, 'F'); doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(clean(s), M + 2.5, y + 5.2); y += 10; };
    const kv = (k, v) => {
      doc.setFontSize(9.5); const kw = 50; doc.setFont('helvetica', 'bold'); const klines = doc.splitTextToSize(clean(k), kw - 3);
      doc.setFont('helvetica', 'normal'); const lines = doc.splitTextToSize(clean(v || '-'), CW - kw); const h = Math.max(lines.length, klines.length) * 4.1 + 1.2;
      ensure(h); doc.setFont('helvetica', 'bold'); doc.setTextColor.apply(doc, GREY); klines.forEach((ln, i) => doc.text(ln, M, y + 3.3 + i * 4.1));
      doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0); lines.forEach((ln, i) => doc.text(ln, M + kw, y + 3.3 + i * 4.1)); y += h;
    };
    const img = (src, x, yy, maxW, maxH) => {
      const pr = doc.getImageProperties(src); const r = Math.min(maxW / pr.width, maxH / pr.height);
      const w = pr.width * r, h = pr.height * r; doc.addImage(src, src.startsWith('data:image/png') ? 'PNG' : 'JPEG', x + (maxW - w) / 2, yy + (maxH - h) / 2, w, h); return h;
    };
    const svcName = t('svc_' + p.service);
    const s = p.survey, sc = p.schedule, j = p.job, r = p.report;

    // ---- title block
    doc.setFillColor.apply(doc, NAVY); doc.rect(0, 0, W, 30, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text(clean(coName), M, 13);
    doc.setFontSize(12); doc.setFont('helvetica', 'normal'); doc.text(clean(t('reportTitle')), M, 21);
    doc.setFontSize(9); doc.text(clean(svcName), W - M, 13, { align: 'right' });
    doc.setFontSize(7.5); [co.address, [co.phone, co.email].filter(Boolean).join(' · ')].filter(Boolean).forEach((ln, i) => doc.text(clean(ln), W - M, 19 + i * 4, { align: 'right' }));
    y = 36;
    if (p.example) { doc.setFillColor(255, 236, 179); doc.rect(M, y, CW, 9, 'F'); doc.setTextColor(120, 70, 0); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(clean(t('exampleLong')), W / 2, y + 6, { align: 'center' }); y += 13; }
    text(p.name, { size: 15, bold: true, color: NAVY, after: 3 });

    heading(t('projectInfo'));
    kv(t('client'), s.client); kv(t('contact'), s.contact); kv(t('address'), s.address);
    kv(t('buildingType'), s.buildingType ? t('bt_' + s.buildingType) : '-'); kv(t('area'), s.area ? String(s.area) + ' m2' : '-');
    if (p.service === 'solar' && s.panels) kv(t('panels'), String(s.panels));
    if (p.service !== 'solar' && s.height) kv(t('height'), s.height);
    kv(t('dates'), fmtDate(sc.startDate) + (sc.endDate && sc.endDate !== sc.startDate ? ' - ' + fmtDate(sc.endDate) : '') + (sc.startTime ? ' (' + sc.startTime + ')' : ''));
    kv(t('backupDate'), fmtDate(sc.backupDate));
    kv(t('crewList'), (sc.crew || []).map((c) => c.name + ' (' + t('role_' + c.role) + ')').join(', '));
    kv(t('surveyor'), (s.surveyor || '-') + ', ' + fmtDate(s.surveyDate));

    heading(t('step1'));
    const av = (v) => (v ? t('av_' + v) : '-');
    kv(t('access'), s.access); kv(t('water'), av(s.water) + (s.waterNote ? ' - ' + s.waterNote : '')); kv(t('power'), av(s.power) + (s.powerNote ? ' - ' + s.powerNote : ''));
    kv(t('hazards'), s.hazards); kv(t('chemicals'), s.chemicals);

    heading(t('step4'));
    kv(t('weather'), (j.weather ? t('w_' + j.weather) : '-') + ', ' + t('wind') + ': ' + (j.wind === '' || j.wind == null ? '-' : j.wind) + ' (' + (j.checkTime || '-') + ')');
    kv(t('briefing'), (j.briefedBy || '-') + ' (' + (j.briefTime || '-') + ')');
    kv(t('attendees'), (sc.crew || []).filter((c) => j.att[c.id]).map((c) => c.name).join(', '));
    const kname = {}; j.stopItems.forEach((it) => { kname[it.k] = itemText(it); });
    kv(t('stopWork'), j.stopItems.every((it) => j.stopAns[it.k] === 'clear') ? t('clear') + ' (' + j.stopItems.length + '/' + j.stopItems.length + ')' : '-');
    if (j.stopLog.length) kv(t('stopLog'), j.stopLog.map((l) => l.time + ' ' + t(l.s === 'stop' ? 'stopped' : 'resumed') + ': ' + (kname[l.k] || l.k) + (l.note ? ' - ' + l.note : '')).join('\n'));
    text(t('sopSteps') + ':', { bold: true, size: 9.5, after: 0.5 });
    j.sop.forEach((it, i) => text((j.sopDone[it.k] ? '[x] ' : '[ ] ') + (i + 1) + '. ' + itemText(it) + (j.sopTime[it.k] ? ' (' + j.sopTime[it.k] + ')' : '') + (approvalOf(it) ? '' : ' [VERIFY]'), { size: 9, indent: 3, after: 0.3 }));
    y += 1.5;
    kv(t('incidents'), j.incidents.length ? j.incidents.map((x) => (x.time || '') + ' ' + t('inc_' + x.type) + ': ' + x.desc + ' -> ' + x.action).join('\n') : t('noIncidents'));
    if (j.notes) kv(t('notes'), j.notes);

    // ---- photo pairs
    heading(t('pairs'));
    const colW = (CW - 6) / 2, imgH = 62;
    r.pairs.forEach((pr, i) => {
      ensure(imgH + 14);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, NAVY); doc.text(clean((i + 1) + '. ' + pr.label), M, y + 4); y += 6;
      doc.setFontSize(8.5); doc.setTextColor.apply(doc, GREY); doc.text(clean(t('before')), M, y + 3); doc.text(clean(t('after')), M + colW + 6, y + 3); y += 4.5;
      doc.setDrawColor(200, 200, 200); doc.rect(M, y, colW, imgH); doc.rect(M + colW + 6, y, colW, imgH);
      img(pr.before, M, y, colW, imgH); img(pr.after, M + colW + 6, y, colW, imgH); y += imgH + 5;
    });

    heading(t('workDone')); text(r.workDone, { size: 10 });
    heading(t('issues')); text(r.issues, { size: 10 });
    if (r.recommendations) { heading(t('recommendations')); text(r.recommendations, { size: 10 }); }

    heading(t('signoff'));
    ensure(52);
    kv(t('signName'), r.signName + (r.signPos ? ', ' + r.signPos : '')); kv(t('signDate'), fmtDate(r.signDate));
    doc.setDrawColor(150, 150, 150); doc.rect(M, y + 1, 80, 34); if (r.signature) img(r.signature, M + 1, y + 2, 78, 32);
    doc.setFontSize(8); doc.setTextColor.apply(doc, GREY); doc.text(clean(t('signature')), M, y + 39); y += 43;

    // ---- [VERIFY] notice
    const unapproved = [];
    const scan = (list, label) => list.forEach((it) => { if (!approvalOf(it)) unapproved.push(label); });
    scan(p.equip.items, t('step3')); scan(j.sop, t('sopSteps')); scan(j.briefItems, t('briefing')); scan(j.stopItems, t('stopWork'));
    if (unapproved.length) {
      const counts = {}; unapproved.forEach((u) => { counts[u] = (counts[u] || 0) + 1; });
      ensure(24); doc.setFillColor(253, 236, 234); const yy = y; const lines = doc.splitTextToSize(clean(t('verifyNote')), CW - 6);
      const body = Object.keys(counts).map((k) => k + ': ' + counts[k]).join(' | ');
      const h = 8 + lines.length * 4 + 6; doc.rect(M, yy, CW, h, 'F');
      doc.setTextColor.apply(doc, RED); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(clean('[VERIFY] ' + t('unapprovedUsed')), M + 3, yy + 5.5);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); lines.forEach((ln, i) => doc.text(ln, M + 3, yy + 10 + i * 4));
      doc.text(clean(body), M + 3, yy + 10 + lines.length * 4 + 1); y += h + 3;
    }

    // ---- header/footer on every page
    const n = doc.getNumberOfPages(); const stamp = new Date().toLocaleString(loc);
    for (let i = 1; i <= n; i++) {
      doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, GREY);
      if (i > 1) { doc.text(clean(coName + ' - ' + p.name), M, 9); if (p.example) { doc.setTextColor(150, 90, 0); doc.text(clean(t('example')), W - M, 9, { align: 'right' }); doc.setTextColor.apply(doc, GREY); } }
      doc.text(clean(t('generated') + ': ' + stamp), M, H - 7);
      doc.text(clean(t('page') + ' ' + i + ' / ' + n), W - M, H - 7, { align: 'right' });
    }
    const fname = 'SCS-laporan-' + p.name.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) + '.pdf';
    return { blob: doc.output('blob'), name: fname };
  }
  window.SCS_PDF = { build };
})();
