/* SCS Operations — default (draft) templates.
 * Every item starts as NOT approved, so the app shows it as [VERIFY]
 * until a qualified person approves it in the "Templates" screen.
 * Item shape: { k: key, id: Bahasa Indonesia text, en: English text,
 *               req: required?, cat: category (equipment only), ok: approved?, by: approver }
 */
(function () {
  let n = 0;
  const it = (id, en, req = true, cat) => ({ k: 'd' + (++n), id, en, req, cat, ok: false, by: '' });

  const commonSafety = () => [
    it('Helm safety untuk semua kru', 'Safety helmet for every crew member', true, 'safety'),
    it('Sepatu safety', 'Safety shoes', true, 'safety'),
    it('Rompi reflektif', 'High-visibility vest', true, 'safety'),
    it('Kotak P3K lengkap', 'Complete first-aid kit', true, 'safety'),
    it('APAR (alat pemadam api ringan)', 'Fire extinguisher', true, 'safety'),
    it('Kerucut / garis pembatas area kerja', 'Cones / barrier tape for the work zone', true, 'safety'),
  ];

  const equipment = {
    solar: [
      ...commonSafety(),
      it('Sarung tangan berisolasi listrik', 'Electrically insulated gloves', true, 'safety'),
      it('Kacamata pelindung', 'Safety glasses', true, 'safety'),
      it('Full body harness + lanyard (jika kru naik atap)', 'Full-body harness + lanyard (if crew goes on the roof)', true, 'safety'),
      it('Drone pembersih + remote control, sudah dicek sebelum terbang', 'Cleaning drone + remote, pre-flight checked', true, 'drone'),
      it('Baterai drone terisi penuh (jumlah sesuai rencana terbang)', 'Drone batteries fully charged (as many as the flight plan needs)', true, 'drone'),
      it('Charger baterai + sumber listrik / genset', 'Battery charger + power source / generator', true, 'drone'),
      it('Tas / kotak tahan api untuk baterai LiPo', 'Fire-safe bag / box for LiPo batteries', true, 'drone'),
      it('Propeller cadangan', 'Spare propellers', true, 'drone'),
      it('Anemometer (pengukur kecepatan angin)', 'Anemometer (wind-speed meter)', true, 'drone'),
      it('Tangki air, pompa dan selang', 'Water tank, pump and hose', true, 'tools'),
      it('Air demineral / RO untuk panel', 'Demineralised / RO water for the panels', true, 'tools'),
      it('Sikat lembut khusus panel surya', 'Soft brush made for solar panels', false, 'tools'),
      it('Radio komunikasi (HT) untuk pilot dan spotter', 'Two-way radios for pilot and spotter', true, 'tools'),
      it('Izin / persetujuan terbang drone dari otoritas penerbangan (Kemenhub) masih berlaku', 'Drone flight permit / approval from the aviation authority (Ministry of Transportation) is valid', true, 'permit'),
      it('Izin kerja / izin masuk dari pemilik atau pengelola lokasi', 'Work permit / site-entry permit from the site owner or manager', true, 'permit'),
      it('Sertifikat / lisensi pilot drone', 'Drone pilot certificate / licence', true, 'permit'),
      it('Asuransi tanggung gugat pihak ketiga (termasuk drone) masih berlaku', 'Third-party liability insurance (covering the drone) is valid', true, 'insurance'),
      it('BPJS Ketenagakerjaan semua kru aktif', 'BPJS Ketenagakerjaan active for all crew', true, 'insurance'),
    ],
    building: [
      ...commonSafety(),
      it('Full body harness + lanyard ganda untuk semua kru di ketinggian', 'Full-body harness + double lanyard for all crew at height', true, 'safety'),
      it('Tali kerja dan tali pengaman (rope access), sudah diinspeksi', 'Working and safety ropes (rope access), inspected', true, 'safety'),
      it('Sarung tangan kerja dan kacamata pelindung', 'Work gloves and safety glasses', true, 'safety'),
      it('Gondola / BMU sudah diinspeksi dan ada tanda layak pakai', 'Gondola / BMU inspected and tagged fit for use', true, 'tools'),
      it('Water-fed pole, squeegee, dan sikat', 'Water-fed pole, squeegee and brushes', true, 'tools'),
      it('Bahan kimia pembersih + lembar data keselamatan (SDS)', 'Cleaning chemicals + safety data sheets (SDS)', true, 'chem'),
      it('Radio komunikasi (HT) atas dan bawah', 'Two-way radios for top and ground crew', true, 'tools'),
      it('Drone pembersih fasad + remote (jika dipakai)', 'Façade cleaning drone + remote (if used)', false, 'drone'),
      it('Baterai drone terisi penuh (jika drone dipakai)', 'Drone batteries fully charged (if a drone is used)', false, 'drone'),
      it('Izin kerja di ketinggian dari pengelola gedung', 'Work-at-height permit from the building manager', true, 'permit'),
      it('SIO / sertifikat operator gondola dan teknisi tali akses', 'Gondola operator and rope-access technician certificates', true, 'permit'),
      it('Asuransi tanggung gugat pihak ketiga masih berlaku', 'Third-party liability insurance is valid', true, 'insurance'),
      it('BPJS Ketenagakerjaan semua kru aktif', 'BPJS Ketenagakerjaan active for all crew', true, 'insurance'),
    ],
    deep: [
      ...commonSafety(),
      it('Masker / respirator sesuai bahan kimia', 'Mask / respirator suitable for the chemicals', true, 'safety'),
      it('Sarung tangan tahan kimia dan kacamata pelindung', 'Chemical-resistant gloves and safety glasses', true, 'safety'),
      it('Rambu "Lantai Basah"', '"Wet Floor" signs', true, 'safety'),
      it('Mesin scrubber / polisher', 'Scrubber / polisher machine', false, 'tools'),
      it('Vacuum basah-kering', 'Wet-and-dry vacuum', true, 'tools'),
      it('Steam cleaner', 'Steam cleaner', false, 'tools'),
      it('Kabel ekstensi dengan grounding, tidak rusak', 'Earthed extension cables, undamaged', true, 'tools'),
      it('Bahan kimia sesuai pembatasan klien + SDS + label', 'Chemicals that meet the client restrictions + SDS + labels', true, 'chem'),
      it('Izin kerja dari pemilik / pengelola lokasi', 'Work permit from the site owner / manager', true, 'permit'),
      it('Asuransi tanggung gugat pihak ketiga masih berlaku', 'Third-party liability insurance is valid', true, 'insurance'),
      it('BPJS Ketenagakerjaan semua kru aktif', 'BPJS Ketenagakerjaan active for all crew', true, 'insurance'),
    ],
  };

  const sop = {
    solar: [
      it('Lapor ke pengelola lokasi dan cek izin di tempat', 'Report to the site manager and check permits on site'),
      it('Pasang pembatas area di bawah jalur terbang', 'Set up the exclusion zone under the flight path'),
      it('Ukur kecepatan angin dan catat; jangan terbang jika melewati batas stop-work', 'Measure and record wind speed; do not fly above the stop-work limit'),
      it('Koordinasi dengan teknisi klien: sistem PV dimatikan / diisolasi jika disyaratkan', 'Coordinate with client technician: PV system switched off / isolated if required'),
      it('Periksa panel secara visual: retak, kabel terkelupas, hot spot — foto dan catat', 'Visually inspect panels: cracks, exposed cables, hot spots — photo and record'),
      it('Cek pra-terbang drone: baterai, propeller, sensor, GPS, return-to-home', 'Drone pre-flight check: batteries, propellers, sensors, GPS, return-to-home'),
      it('Bersihkan panel baris per baris sesuai rencana terbang', 'Clean the panels row by row following the flight plan'),
      it('Ganti baterai di area aman; baterai panas disimpan di tas tahan api', 'Swap batteries in a safe area; hot batteries go in the fire-safe bag'),
      it('Bilas dengan air demineral; jangan gunakan sabun / kimia kecuali disetujui', 'Rinse with demineralised water; no soap / chemicals unless approved'),
      it('Ambil foto sesudah dari sudut yang sama dengan foto sebelum', 'Take after photos from the same angle as the before photos'),
      it('Rapikan area, angkat pembatas, serah terima ke pengelola', 'Tidy the area, remove barriers, hand back to the site manager'),
    ],
    building: [
      it('Lapor ke pengelola gedung dan cek izin kerja ketinggian', 'Report to the building manager and check the work-at-height permit'),
      it('Pasang pembatas dan rambu di area bawah (zona jatuh)', 'Set up barriers and signs in the drop zone below'),
      it('Inspeksi titik angkur, tali, harness dan gondola sebelum dipakai', 'Inspect anchor points, ropes, harnesses and gondola before use'),
      it('Uji komunikasi radio antara kru atas dan bawah', 'Test radios between top and ground crew'),
      it('Cek angin dan cuaca; hentikan jika melewati batas stop-work', 'Check wind and weather; stop if above the stop-work limit'),
      it('Bersihkan fasad dari atas ke bawah, per bagian (drop)', 'Clean the façade top to bottom, drop by drop'),
      it('Gunakan bahan kimia hanya sesuai pembatasan klien dan SDS', 'Use chemicals only within the client restrictions and SDS'),
      it('Ambil foto sesudah dari sudut yang sama dengan foto sebelum', 'Take after photos from the same angle as the before photos'),
      it('Turunkan peralatan, rapikan area, serah terima ke pengelola', 'Bring down equipment, tidy the area, hand back to the manager'),
    ],
    deep: [
      it('Lapor ke klien, konfirmasi area dan barang yang tidak boleh disentuh', 'Report to the client, confirm areas and items not to be touched'),
      it('Pindahkan / lindungi barang dan perabot', 'Move / protect belongings and furniture'),
      it('Pasang rambu "Lantai Basah" dan ventilasi yang cukup', 'Put out "Wet Floor" signs and ensure ventilation'),
      it('Uji bahan kimia di area kecil yang tidak terlihat', 'Spot-test chemicals on a small hidden area'),
      it('Bersihkan dari atas ke bawah: plafon, dinding, perabot, lantai', 'Clean top to bottom: ceiling, walls, furniture, floor'),
      it('Bersihkan dan disinfeksi kamar mandi dan dapur', 'Clean and disinfect bathrooms and kitchen'),
      it('Vacuum / scrub lantai dan keringkan', 'Vacuum / scrub floors and dry them'),
      it('Ambil foto sesudah dari sudut yang sama dengan foto sebelum', 'Take after photos from the same angle as the before photos'),
      it('Kembalikan barang, inspeksi akhir bersama klien', 'Put items back, final walk-through with the client'),
    ],
  };

  const briefing = [
    it('Tujuan pekerjaan dan pembagian tugas dijelaskan', 'Job goal and task assignments explained'),
    it('Bahaya dari survei lokasi dibahas', 'Hazards from the site survey discussed'),
    it('Pemeriksaan APD semua kru', 'PPE check for all crew'),
    it('Hak dan kewajiban stop-work dijelaskan: siapa pun boleh menghentikan pekerjaan', 'Stop-work authority explained: anyone may stop the work'),
    it('Nomor darurat dan rumah sakit / klinik terdekat diketahui', 'Emergency numbers and nearest hospital / clinic known'),
    it('Lokasi P3K, APAR dan titik kumpul ditunjukkan', 'First-aid kit, fire extinguisher and assembly point shown'),
    it('Kondisi kesehatan kru dicek (fit untuk bekerja)', 'Crew fitness for work checked'),
    it('Jalur komunikasi dan radio dicek', 'Communication and radios checked'),
  ];

  const stopWork = [
    it('Hujan, petir atau badai', 'Rain, lightning or storm'),
    it('Angin melebihi batas aman (batas per layanan ada di Pengaturan)', 'Wind above the safe limit (limits per service are in Settings)'),
    it('Izin tidak ada, tidak berlaku, atau kedaluwarsa', 'Permit missing, not valid, or expired'),
    it('Akses tidak aman atau tidak sesuai survei', 'Access unsafe or not as surveyed'),
    it('APD tidak lengkap atau rusak', 'PPE incomplete or damaged'),
    it('Kru kurang dari jumlah minimum atau ada kru tidak fit', 'Crew below minimum or a crew member unfit'),
    it('Bahaya listrik: kabel terkelupas, panel rusak, sistem tidak bisa diisolasi', 'Electrical hazard: exposed cables, damaged panel, system cannot be isolated'),
    it('Area kerja tidak bisa diamankan dari orang lain', 'Work zone cannot be secured from other people'),
    it('Baterai drone rusak, menggembung atau terlalu panas', 'Drone battery damaged, swollen or overheating'),
    it('Peralatan utama (gondola, tali, drone) rusak atau gagal inspeksi', 'Key equipment (gondola, ropes, drone) damaged or failed inspection'),
    it('Terjadi insiden atau klien / pengelola meminta berhenti', 'An incident happened or the client / manager asks to stop'),
  ];

  window.SCS_DEFAULTS = { equipment, sop, briefing, stopWork, version: 1 };

  // Rules you can change in the app under Pengaturan / Settings.
  window.SCS_PARAMS = {
    company: { name: 'SCS', address: '', phone: '', email: '' },
    minPhotos: 2, minCrew: 2, minAttendees: 2,
    roles: { solar: ['supervisor', 'pilot'], building: ['supervisor'], deep: ['supervisor'] },
    wind: { solar: 25, building: 35, deep: 0 }, windOk: false, windBy: '', // km/h; 0 = not checked. [VERIFY] until approved
    roster: [],
  };
})();
