# SCS Operations — SOP app (versi 3)

## Alamat aplikasi / App address
**https://vinkane30.github.io/scs-ops/** — buka di HP lalu pasang (lihat di bawah).

## Semua bisa diubah dari dalam aplikasi
- **Demo**: Proyek → "Lihat proyek demo" — 3 proyek contoh yang sempurna (panel surya, gedung, deep cleaning), lengkap dengan PDF. Hapus di Pengaturan.
- **✏️ Ubah**: tombol di setiap langkah yang sudah selesai. **⚙️ Ubah proyek**: ganti nama, salin jadi proyek baru, bagikan, hapus.
- **Template**: checklist peralatan, langkah SOP, briefing, stop-work (+ setujui [VERIFY]; bagikan/impor ke HP tim).
- **Pengaturan**: kop PDF (nama, alamat, telepon), daftar kru tetap, minimal foto/kru/peserta briefing, peran wajib per layanan, batas angin (stop-work otomatis), backup & restore, pasang di HP.

## Cara membuka / How to open
**Paling mudah:** buka `dist/scs-ops.html` (satu file, semua sudah di dalamnya).
- Komputer: klik dua kali file → terbuka di Chrome/Edge.
- Android: simpan file ke HP → buka dengan Chrome (Files → scs-ops.html → Chrome).
- iPhone: Safari tidak bisa membuka file HTML lokal dengan baik → pakai cara "hosting" di bawah.

**Mode offline penuh + pasang di layar utama HP (disarankan):** folder ini perlu dibuka lewat alamat web.
- Di komputer untuk coba: `python3 -m http.server 8765` di folder ini → buka http://localhost:8765
- Untuk HP: hosting gratis (mis. GitHub Pages) — hanya dilakukan setelah Anda setuju.

## Di HP sebagai aplikasi (iPhone & Android)
Aplikasi ini adalah "web app" yang bisa dipasang: ikon di layar utama, layar penuh, jalan offline.
Alamatnya: https://vinkane30.github.io/scs-ops/ (GitHub Pages, gratis). Kode aplikasi publik; data proyek tetap di HP masing-masing.
- iPhone: buka alamatnya di **Safari** → tombol Bagikan → **Tambahkan ke Layar Utama**.
- Android: buka di **Chrome** → menu ⋮ → **Instal aplikasi**.
Di HP, "Ekspor PDF" dan "Unduh backup" membuka menu Bagikan (simpan ke File/Drive, kirim WhatsApp/email).
Panduan yang sama ada di dalam aplikasi: menu **Backup → Pasang di HP**.

## Isi
- `index.html`, `app.js`, `app.css`, `pdf.js`, `i18n.js`, `defaults.js`, `sw.js` — aplikasi
- `vendor/jspdf.umd.min.js` — pembuat PDF (gratis, lisensi MIT)
- `dist/scs-ops.html` — versi satu file (`node build.mjs` untuk membuat ulang)
- `example-output/` — proyek contoh: PDF (ID & EN), file backup, tangkapan layar
- `tests/e2e.cjs` — uji otomatis 5 langkah; `tests/features.cjs` — demo, tombol ubah, pengaturan; `tests/mobile.cjs` — uji HP (server lokal di :8765, atau `BASE=https://vinkane30.github.io/scs-ops/` untuk menguji versi online)
- `icons/` — ikon aplikasi untuk iPhone & Android

## Data
Data tersimpan hanya di perangkat (browser). Buat backup rutin di menu **Backup**.
Untuk melihat proyek contoh: Backup → Pulihkan → pilih `example-output/CONTOH-backup.json`.
Semua isi SOP, K3 dan izin bertanda **[VERIFY]** sampai disetujui orang yang kompeten (menu **Template**).
