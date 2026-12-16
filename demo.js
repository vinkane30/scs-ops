/* Demo projects: what a perfect, fully finished project looks like — one per service.
 * Everything here is fictional and labelled DEMO / CONTOH. Photos are drawn on the device. */
(function () {
  'use strict';
  const W = 960, H = 720;
  let seed = 11; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

  function canvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }
  function finish(c, g, label) {
    g.fillStyle = 'rgba(11,37,69,.78)'; g.fillRect(0, 0, W, 64); g.fillStyle = '#fff'; g.font = 'bold 28px sans-serif'; g.fillText(label, 22, 42);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, H - 44, W, 44); g.fillStyle = '#f4b942'; g.font = 'bold 22px sans-serif'; g.fillText('FOTO DEMO / DEMO PHOTO', 22, H - 15);
    return c.toDataURL('image/jpeg', 0.74);
  }
  function sky(g, top, bottom) { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, top || '#8ec9ee'); s.addColorStop(1, bottom || '#e6f3fb'); g.fillStyle = s; g.fillRect(0, 0, W, H); }
  function dirt(g, x, y, w, h, n, alpha) {
    for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(' + (115 + rnd() * 45 | 0) + ',' + (92 + rnd() * 30 | 0) + ',58,' + (alpha * (0.5 + rnd() * 0.8)) + ')'; g.beginPath(); g.arc(x + rnd() * w, y + rnd() * h, 5 + rnd() * 24, 0, 7); g.fill(); }
  }

  /* ---- solar panels ---- */
  function solar(kind, label) {
    const [c, g] = canvas(); seed = label.length * 7 + 3; sky(g);
    if (kind === 'site') {
      g.fillStyle = '#a3adb7'; g.fillRect(60, 330, 840, 350); g.fillStyle = '#7b8791'; g.fillRect(40, 290, 880, 50);
      for (let i = 0; i < 7; i++) { g.fillStyle = '#2b4677'; g.fillRect(70 + i * 120, 230, 100, 60); }
      g.fillStyle = '#c9d2da'; for (let i = 0; i < 5; i++) g.fillRect(120 + i * 160, 430, 90, 130); g.fillStyle = '#6d7880'; g.fillRect(410, 560, 140, 120);
      return finish(c, g, label);
    }
    for (let r = 0; r < 4; r++) for (let col = 0; col < 6; col++) {
      const x = 60 + col * 145, y = 120 + r * 135; g.fillStyle = kind === 'after' ? '#1c3d8c' : '#30436a'; g.fillRect(x, y, 135, 125);
      g.strokeStyle = '#c3cbd3'; g.lineWidth = 3; g.strokeRect(x, y, 135, 125); g.lineWidth = 1; g.strokeStyle = 'rgba(200,210,235,.5)';
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 34, y); g.lineTo(x + k * 34, y + 125); g.stroke(); }
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x, y + k * 31); g.lineTo(x + 135, y + k * 31); g.stroke(); }
      if (kind === 'after') { g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 70, y); g.lineTo(x, y + 70); g.fill(); }
    }
    if (kind === 'before') { dirt(g, 60, 120, 860, 535, 280, 0.4); g.fillStyle = 'rgba(250,250,240,.92)'; for (let i = 0; i < 36; i++) { g.beginPath(); g.arc(60 + rnd() * 860, 120 + rnd() * 535, 3 + rnd() * 5, 0, 7); g.fill(); } }
    return finish(c, g, label);
  }
  /* ---- building façade ---- */
  function building(kind, label) {
    const [c, g] = canvas(); seed = label.length * 5 + 1; sky(g, '#7fb8e6', '#dcecf8');
    if (kind === 'site') {
      g.fillStyle = '#8d98a3'; g.fillRect(250, 80, 460, 640); g.fillStyle = '#5b7fa6';
      for (let r = 0; r < 16; r++) for (let col = 0; col < 6; col++) g.fillRect(270 + col * 74, 100 + r * 38, 62, 28);
      g.fillStyle = '#6b6f73'; g.fillRect(250, 64, 460, 18); g.fillStyle = '#e0e0e0'; g.fillRect(420, 70, 4, 140); g.fillStyle = '#f2a900'; g.fillRect(380, 205, 90, 22);
      return finish(c, g, label);
    }
    g.fillStyle = '#b7c0c8'; g.fillRect(40, 64, 880, 612);
    for (let r = 0; r < 4; r++) for (let col = 0; col < 5; col++) {
      const x = 70 + col * 172, y = 90 + r * 148; const gl = g.createLinearGradient(x, y, x + 150, y + 125);
      gl.addColorStop(0, kind === 'after' ? '#6fb3e8' : '#6f8296'); gl.addColorStop(1, kind === 'after' ? '#2e6fa8' : '#4b5866'); g.fillStyle = gl; g.fillRect(x, y, 150, 125);
      g.strokeStyle = '#8a939b'; g.lineWidth = 6; g.strokeRect(x, y, 150, 125);
      if (kind === 'after') { g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(x + 10, y + 10); g.lineTo(x + 80, y + 10); g.lineTo(x + 10, y + 80); g.fill(); }
      else { g.strokeStyle = 'rgba(95,80,60,.45)'; g.lineWidth = 3; for (let k = 0; k < 7; k++) { const sx = x + 8 + rnd() * 134; g.beginPath(); g.moveTo(sx, y + 4); g.lineTo(sx + rnd() * 8 - 4, y + 60 + rnd() * 62); g.stroke(); } }
    }
    if (kind === 'before') dirt(g, 40, 64, 880, 612, 120, 0.22);
    return finish(c, g, label);
  }
  /* ---- deep cleaning (rooms) ---- */
  function room(kind, label, variant) {
    const [c, g] = canvas(); seed = label.length * 3 + variant.length;
    g.fillStyle = variant === 'bath' ? '#dfe8ec' : '#efe7da'; g.fillRect(0, 0, W, 380);
    g.fillStyle = variant === 'kitchen' ? '#d9d4cb' : '#cfc6b8';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 8; col++) { g.fillStyle = (r + col) % 2 ? '#e4dfd6' : '#d6d0c5'; g.fillRect(col * 120, 380 + r * 68, 120, 68); }
    if (variant === 'kitchen') { g.fillStyle = '#8a6a4a'; g.fillRect(80, 250, 800, 130); g.fillStyle = '#e9e9e9'; g.fillRect(70, 230, 820, 24); g.fillStyle = '#b8bfc5'; g.fillRect(380, 236, 160, 12); g.fillStyle = '#9fb3c4'; g.fillRect(140, 80, 260, 120); }
    if (variant === 'bath') { g.fillStyle = '#ffffff'; g.fillRect(120, 200, 260, 180); g.fillStyle = '#f4f7f9'; g.fillRect(560, 230, 140, 150); g.fillStyle = '#a7c4d6'; g.fillRect(600, 90, 110, 120); for (let i = 0; i < 9; i++) { g.strokeStyle = '#c9d6dd'; g.beginPath(); g.moveTo(0, 40 * i); g.lineTo(W, 40 * i); g.stroke(); } }
    if (variant === 'living') { g.fillStyle = '#5d7a8c'; g.fillRect(120, 260, 380, 120); g.fillRect(120, 220, 60, 160); g.fillStyle = '#c9a77a'; g.fillRect(600, 330, 220, 50); g.fillStyle = '#9fb3c4'; g.fillRect(560, 70, 280, 170); }
    if (kind === 'before') {
      dirt(g, 0, 380, W, 340, 70, 0.35); dirt(g, 60, 200, 840, 180, 40, 0.25);
      g.fillStyle = 'rgba(60,50,40,.18)'; g.fillRect(0, 380, W, 340);
    } else { g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(100 + i * 150, 520, 60, 14, 0, 0, 7); g.fill(); } }
    return finish(c, g, label);
  }

  function signature(name) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 200; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 640, 200); g.strokeStyle = '#0b2545'; g.lineWidth = 3.5; g.lineCap = 'round'; g.lineJoin = 'round';
    seed = name.length * 13; g.beginPath(); let x = 40, y = 120; g.moveTo(x, y);
    for (let i = 0; i < 16; i++) { const nx = x + 22 + rnd() * 18, ny = 60 + rnd() * 90; g.quadraticCurveTo(x + 8, i % 2 ? 40 : 170, nx, ny); x = nx; y = ny; }
    g.stroke(); g.beginPath(); g.moveTo(60, 160); g.lineTo(x + 20, 150); g.stroke();
    return c.toDataURL('image/png');
  }

  const addDays = (iso, n) => { const [a, b, d] = iso.split('-').map(Number); const dt = new Date(a, b - 1, d + n); return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); };
  const at = (iso, hm) => { const [a, b, d] = iso.split('-').map(Number); const [h, m] = hm.split(':').map(Number); return new Date(a, b - 1, d, h, m).getTime(); };
  const hm = (start, add) => { const [h, m] = start.split(':').map(Number); const t = h * 60 + m + add; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

  // Fill a project so every step is complete, using the app's own templates and rules.
  function complete(p, d, ctx) {
    const P = ctx.P();
    Object.assign(p.survey, d.survey);
    p.schedule.startDate = d.job; p.schedule.endDate = d.job; p.schedule.startTime = d.start; p.schedule.backupDate = addDays(d.job, 2);
    p.schedule.crew = d.crew.map((c, i) => ({ id: 'c' + i, name: c[0], role: c[1], phone: '0812-0000-00' + (10 + i) }));
    // make sure every required role from Settings is covered
    (P.roles[p.service] || []).forEach((rl) => { if (!p.schedule.crew.some((c) => c.role === rl)) p.schedule.crew.push({ id: 'c' + p.schedule.crew.length, name: 'Kru ' + rl + ' (demo)', role: rl, phone: '' }); });
    while (p.schedule.crew.length < (Number(P.minCrew) || 0)) p.schedule.crew.push({ id: 'c' + p.schedule.crew.length, name: 'Kru tambahan ' + p.schedule.crew.length + ' (demo)', role: 'cleaner', phone: '' });
    p.schedule.tasks = d.tasks.map((x) => ({ text: x[0], who: p.schedule.crew[x[1]].name }));
    // equipment
    p.equip.items.forEach((it) => { p.equip.checked[it.k] = true; if (it.cat === 'permit') p.equip.notes[it.k] = 'No. DEMO-IZIN-' + it.k.toUpperCase() + ', berlaku s/d 31-12-2027'; if (it.cat === 'insurance') p.equip.notes[it.k] = 'Polis DEMO-' + it.k.toUpperCase() + ', berlaku s/d 31-12-2027'; });
    if (p.service === 'solar') { p.equip.batteriesPlanned = 12; p.equip.batteriesCharged = 12; }
    p.equip.checkedBy = p.schedule.crew[0].name;
    // job day
    const j = p.job; j.checkTime = hm(d.start, -20); j.wind = d.wind; j.weather = d.weather;
    j.stopItems.forEach((it) => { j.stopAns[it.k] = 'clear'; });
    if (d.stopEvent) { const k = j.stopItems[d.stopEvent.idx].k; j.stopLog.push({ time: d.stopEvent.stop, date: d.job, k, s: 'stop' }, { time: d.stopEvent.resume, date: d.job, k, s: 'resume', note: d.stopEvent.note }); }
    j.briefTime = hm(d.start, -10); j.briefedBy = p.schedule.crew[0].name;
    j.briefItems.forEach((it) => { j.briefDone[it.k] = true; });
    p.schedule.crew.forEach((c) => { j.att[c.id] = true; });
    let tmin = 5; j.sop.forEach((it) => { j.sopDone[it.k] = true; j.sopTime[it.k] = hm(d.start, tmin); tmin += d.stepMinutes; });
    j.notes = d.notes; j.incidents = d.incidents || []; j.noIncidents = !j.incidents.length;
    // report
    p.report = { pairs: d.pairs, workDone: d.workDone, issues: d.issues, recommendations: d.recs, signName: d.sign[0], signPos: d.sign[1], signDate: d.job, signature: signature(d.sign[0]) };
    // all five steps done, with realistic times
    const times = [at(d.surveyDate, '15:00'), at(addDays(d.job, -3), '10:00'), at(addDays(d.job, -1), '16:30'), at(d.job, hm(d.start, tmin + 10)), at(d.job, hm(d.start, tmin + 40))];
    [1, 2, 3, 4, 5].forEach((s, i) => { p.done[s] = true; p.doneAt[s] = times[i]; });
    p.created = times[0]; p.updated = Date.now();
    return p;
  }

  async function build(ctx) {
    const T = ctx.today(); const job = addDays(T, -6), surveyDate = addDays(T, -14);
    const out = [];

    // ---------- 1. Solar (drone) ----------
    const sSite = solar('site', 'Survei: atap pabrik dari sisi timur'), sA = solar('before', 'Sebelum: panel blok A'), sB = solar('before', 'Sebelum: panel blok B (dekat cerobong)');
    let p = ctx.newProject('[DEMO] PLTS Atap Pabrik — Karawang', 'solar', true); p.id = 'demo-solar';
    out.push(complete(p, {
      surveyDate, job, start: '06:30', wind: 9, weather: 'clear', stepMinutes: 28,
      survey: { client: 'PT Demo Surya Tekstil (fiktif)', contact: 'Ibu Maya, Facility Manager (demo) — 0812-0000-1111', address: 'Jl. Demo Industri Blok C-7, Karawang Timur, Jawa Barat', buildingType: 'factory', area: 2400, panels: 960,
        access: 'Tangga monyet permanen ke atap sisi timur (kunci di pos satpam). Akses 06.00-16.00. Mobil boks parkir di loading dock 2.', water: 'yes', waterNote: 'Kran 1" di atap dekat tangga; tekanan cukup untuk pompa', power: 'limited', powerNote: '2 stop kontak 220V di ruang panel; bawa genset 3 kVA untuk charger',
        hazards: 'Atap metal licin saat basah; tepi atap utara tanpa pagar (pakai harness); skylight fiberglass rapuh di jalur tengah; kabel DC string di tray.', chemicals: 'Hanya air demineral. Tanpa deterjen atau sikat keras (syarat garansi pabrikan panel).',
        surveyor: 'Rina Kusuma (demo)', surveyDate,
        photos: [{ id: 'ps1', src: sSite, cap: 'Atap pabrik dari sisi timur' }, { id: 'ps2', src: sA, cap: 'Panel blok A: debu & kotoran burung' }, { id: 'ps3', src: sB, cap: 'Panel blok B dekat cerobong: jelaga' }] },
      crew: [['Dimas Pratama (demo)', 'supervisor'], ['Sari Wulandari (demo)', 'pilot'], ['Yoga Saputra (demo)', 'spotter'], ['Ahmad Fauzi (demo)', 'hse']],
      tasks: [['Pimpin briefing, pasang pembatas, serah terima ke klien', 0], ['Terbangkan drone; bersihkan blok A-D sesuai rencana terbang', 1], ['Spotter, ganti baterai, foto sebelum/sesudah', 2], ['Cek APD, angin, dan jalur aman di atap', 3]],
      stopEvent: { idx: 1, stop: '09:05', resume: '09:30', note: 'Angin sempat 31 km/jam; ditunggu 25 menit sampai 12 km/jam, dicek ulang oleh Ahmad (K3) dan Dimas.' },
      notes: '960 panel di blok A-D selesai dibersihkan 11.40. 12 baterai dipakai dalam 2 siklus pengisian. Jeda 25 menit karena angin kencang (lihat catatan stop-work). Blok B dekat cerobong perlu 2 kali lintasan.',
      pairs: [{ label: 'Panel blok A', before: sA, after: solar('after', 'Sesudah: panel blok A') }, { label: 'Panel blok B (dekat cerobong)', before: sB, after: solar('after', 'Sesudah: panel blok B') }],
      workDone: 'Pembersihan 960 panel surya (±2.400 m²) di blok A-D menggunakan drone dan air demineral, tanpa bahan kimia sesuai syarat klien. Area atap dirapikan, pembatas diangkat, dan diserahkan ke Ibu Maya pukul 12.10.',
      issues: '2 panel di blok C ada retak rambut di sudut (sudah ada sebelum pembersihan, difoto saat inspeksi). Kotoran burung berat di blok A. Jelaga dari cerobong menempel di blok B.',
      recs: 'Ganti 2 panel retak di blok C (garansi). Pasang pengusir burung di sisi utara. Jadwalkan pembersihan ulang 3 bulan lagi; blok B tiap 6 minggu.',
      sign: ['Ibu Maya (demo)', 'Facility Manager'],
    }, ctx));

    // ---------- 2. Building façade ----------
    const bSite = building('site', 'Survei: Gedung Demo Tower, 18 lantai'), bN = building('before', 'Sebelum: fasad utara lt. 10-12'), bE = building('before', 'Sebelum: fasad timur lt. 3-5');
    p = ctx.newProject('[DEMO] Fasad Kaca Gedung Kantor — Sudirman', 'building', true); p.id = 'demo-building';
    out.push(complete(p, {
      surveyDate, job, start: '07:00', wind: 14, weather: 'cloudy', stepMinutes: 45,
      survey: { client: 'PT Demo Properti Prima (fiktif)', contact: 'Bapak Hendra, Building Manager (demo) — 0812-0000-2222', address: 'Gedung Demo Tower, Jl. Jend. Sudirman Kav. 00, Jakarta Selatan', buildingType: 'office', area: 3200, height: '18 lantai (±72 m)',
        access: 'Gondola BMU di atap (kunci di engineering). Akses atap lewat lift barang ke lt. 18 lalu tangga. Kerja 07.00-17.00; area drop di jalur pejalan kaki sisi utara harus ditutup.', water: 'yes', waterNote: 'Titik air di atap dan basement', power: 'yes', powerNote: 'Panel listrik gondola 380V di atap',
        hazards: 'Kerja di ketinggian 72 m; angin kencang di atas lt. 12; jalur pejalan kaki ramai di bawah sisi utara; titik angkur sisi barat belum diinspeksi tahun ini.', chemicals: 'Pembersih kaca pH netral saja; tidak boleh mengenai kusen aluminium anodized. Air bilasan tidak boleh ke taman.',
        surveyor: 'Rina Kusuma (demo)', surveyDate,
        photos: [{ id: 'pb1', src: bSite, cap: 'Gedung tampak depan' }, { id: 'pb2', src: bN, cap: 'Fasad utara lt. 10-12: noda air & debu' }, { id: 'pb3', src: bE, cap: 'Fasad timur lt. 3-5' }] },
      crew: [['Bambang Setiawan (demo)', 'supervisor'], ['Rudi Hartono (demo)', 'gondola'], ['Eko Prasetyo (demo)', 'rope'], ['Fajar Nugroho (demo)', 'rope'], ['Ahmad Fauzi (demo)', 'hse']],
      tasks: [['Pimpin briefing, koordinasi dengan building manager', 0], ['Operasikan gondola fasad utara', 1], ['Rope access fasad timur', 2], ['Rope access fasad timur & cek tali', 3], ['Jaga zona jatuh di bawah, cek angin per jam', 4]],
      incidents: [{ time: '10:20', type: 'nearmiss', desc: 'Squeegee terlepas dari tangan teknisi di lt. 4, tertahan tali pengikat alat (tidak jatuh ke bawah).', action: 'Pekerjaan berhenti 10 menit; semua alat dicek ulang terikat lanyard alat. Dibahas di briefing siang.' }],
      notes: 'Fasad utara (gondola) dan timur (rope access) selesai 15.30. Angin naik ke 22 km/jam pukul 13.00, masih di bawah batas 35 km/jam. Zona jatuh dijaga sepanjang hari.',
      pairs: [{ label: 'Fasad utara lt. 10-12', before: bN, after: building('after', 'Sesudah: fasad utara lt. 10-12') }, { label: 'Fasad timur lt. 3-5', before: bE, after: building('after', 'Sesudah: fasad timur lt. 3-5') }],
      workDone: 'Pembersihan kaca fasad utara dan timur (±3.200 m²) lantai 2-18 dengan gondola dan rope access, menggunakan pembersih pH netral sesuai syarat klien. Kusen dilindungi; air bilasan ditampung.',
      issues: '3 panel kaca lt. 11 sisi utara ada noda kerak air keras yang tidak hilang dengan pembersih netral. Sealant kaca lt. 7 sisi timur retak (berisiko bocor).',
      recs: 'Perbaiki sealant lt. 7 timur sebelum musim hujan. Untuk kerak lt. 11 perlu poles kaca khusus (penawaran terpisah). Pembersihan fasad rutin tiap 4 bulan.',
      sign: ['Bapak Hendra (demo)', 'Building Manager'],
    }, ctx));

    // ---------- 3. Deep cleaning ----------
    const dK = room('before', 'Sebelum: dapur', 'kitchen'), dB = room('before', 'Sebelum: kamar mandi utama', 'bath'), dL = room('before', 'Sebelum: ruang keluarga', 'living');
    p = ctx.newProject('[DEMO] Deep Cleaning Rumah — Bintaro', 'deep', true); p.id = 'demo-deep';
    out.push(complete(p, {
      surveyDate, job, start: '08:00', wind: 5, weather: 'clear', stepMinutes: 40,
      survey: { client: 'Keluarga Demo Santoso (fiktif)', contact: 'Ibu Lina (demo) — 0812-0000-3333', address: 'Jl. Demo Melati No. 12, Sektor 9, Bintaro, Tangerang Selatan', buildingType: 'house', area: 180, height: '2 lantai',
        access: 'Mobil parkir di depan rumah. Akses 08.00-17.00; pemilik ada di rumah. Barang pecah belah di lemari kaca jangan dipindah.', water: 'yes', waterNote: 'Kran taman dan kamar mandi', power: 'yes', powerNote: 'Stop kontak tiap ruangan; maks. 2 mesin sekaligus (daya 2.200 VA)',
        hazards: 'Lantai marmer licin saat basah; tangga tanpa karpet; ada anak kecil dan kucing di rumah; stop kontak terbuka di dapur.', chemicals: 'Tanpa pemutih/klorin dan tanpa pewangi kuat (anak & kucing). Gunakan produk ramah lingkungan; marmer hanya pembersih pH netral.',
        surveyor: 'Rina Kusuma (demo)', surveyDate,
        photos: [{ id: 'pd1', src: dK, cap: 'Dapur: minyak & kerak di kompor' }, { id: 'pd2', src: dB, cap: 'Kamar mandi utama: kerak & jamur nat' }, { id: 'pd3', src: dL, cap: 'Ruang keluarga: noda di lantai' }] },
      crew: [['Wati Rahayu (demo)', 'supervisor'], ['Joko Susilo (demo)', 'cleaner'], ['Nina Marlina (demo)', 'cleaner']],
      tasks: [['Briefing, cek kimia sesuai pembatasan, inspeksi akhir bersama klien', 0], ['Dapur & ruang keluarga', 1], ['Kamar mandi & kamar tidur', 2]],
      notes: 'Semua ruangan selesai 15.10. Kucing dikurung di teras belakang selama pekerjaan atas permintaan pemilik. Tidak ada bahan kimia keras dipakai.',
      pairs: [{ label: 'Dapur', before: dK, after: room('after', 'Sesudah: dapur', 'kitchen') }, { label: 'Kamar mandi utama', before: dB, after: room('after', 'Sesudah: kamar mandi utama', 'bath') }, { label: 'Ruang keluarga', before: dL, after: room('after', 'Sesudah: ruang keluarga', 'living') }],
      workDone: 'Deep cleaning rumah 2 lantai (±180 m²): dapur (degreasing kompor, kabinet, backsplash), 3 kamar mandi (kerak & jamur nat), ruang keluarga, 3 kamar tidur, tangga. Semua produk ramah lingkungan tanpa klorin sesuai permintaan klien.',
      issues: 'Nat keramik kamar mandi utama sudah menghitam permanen di beberapa bagian (tidak hilang dengan pembersih non-klorin). Kran wastafel dapur bocor kecil.',
      recs: 'Pertimbangkan regrouting nat kamar mandi utama. Perbaiki kran dapur. Pembersihan rutin bulanan untuk dapur dan kamar mandi.',
      sign: ['Ibu Lina (demo)', 'Pemilik rumah'],
    }, ctx));

    return out;
  }

  window.SCS_DEMO = { build };
})();
