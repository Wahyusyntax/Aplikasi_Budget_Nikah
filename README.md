# Budget Nikah — aplikasi perencanaan anggaran pernikahan

Aplikasi web untuk menyusun, memantau, dan melaporkan anggaran pernikahan: pagu per
kategori, rincian item vendor, riwayat pembayaran, pembagi beban biaya antar pihak,
checklist persiapan, laporan siap cetak, dan ekspor Excel.

Stack: **React 19 + Vite** (frontend) · **PHP 8+ tanpa framework** (backend REST) ·
**MySQL / MariaDB** (database). Tidak ada Composer dan tidak ada dependensi PHP
eksternal — folder `backend/` bisa langsung dijalankan apa adanya di hosting.

---

## 1. Fitur

**Dasbor** — pagu vs realisasi per kategori, hitung mundur hari-H, arus pembayaran
per bulan, pos anggaran terbesar, prioritas bayar berikutnya, biaya per tamu, dan
"catatan otomatis" (temuan dari data, misalnya kategori yang melewati pagu atau
tugas yang sudah jatuh tempo).

**Anggaran** — kategori dengan pagunya, dan item di bawahnya. Item punya satuan
(`pax`, `set`, `box`, `pcs`, `sesi`, `paket`, ` dus`, …). Item bersatuan **pax**
otomatis ikut berubah jumlah satuannya ketika target tamu diubah, jadi harga
makanan tamu tidak perlu dihitung manual. Status item: rencana → negosiasi →
deal/DP → lunas. Ada aksi salin item dan "catat DP cepat".

**Pembayaran** — pencatatan transaksi per item (tanggal, nominal, metode, sumber
dana), dikelompokkan per bulan, dengan filter bulan dan metode.

**Tanggungan** — pembagi beban (pengantin, keluarga istri, keluarga suami, sponsor).
Porsi dalam persen, dasar hitungnya **total rincian item**, bukan pagu. Tombol
"Bagi rata 100%" merapikan porsi yang belum penuh. Terlihat siapa kurang setor.

**Checklist** — tugas persiapan dengan tanggal jatuh tempo, dikelompokkan per bulan
dalam bentuk timeline, fase otomatis (aktif / mendekati / terlambat / selesai),
dan tombol "Tambah template" untuk mengisi tugas standar dari acara lain.

**Laporan & ekspor** — lembar laporan format cetak (`Ctrl/Cmd+P` atau tombol
"Versi cetak") dan unduhan **Excel `.xlsx`** berisi 5 sheet: Ringkasan, Kategori,
Item Anggaran, Pembayaran, Beban & Checklist. File `.xlsx` dihasilkan langsung oleh
PHP (tanpa library), jadi terbuka di Excel, Google Sheets, dan LibreOffice.

**Pengaturan** — ubah detail acara (nama, tanggal akad & resepsi, venue, kota,
target tamu, pagu), daftar semua acara, duplikasi acara, ganti nama/email/kata
sandi akun, dan hapus acara.

Multi-acara: satu akun bisa punya beberapa acara; setiap acara punya kategori,
item, pembayaran, tanggungan, dan checklist sendiri.

---

## 2. Struktur folder

```
budget-nikah/
├── backend/
│   ├── bin/install.php          installer CLI (buat DB, tabel, akun demo)
│   ├── config/
│   │   ├── config.php           baca config.local.php → env → nilai bawaan
│   │   ├── config.local.example.php   templat, disalin jadi config.local.php
│   │   ├── config.local.php     kredensial asli (JANGAN di-commit / di-upload)
│   │   ├── schema.sql           DROP + CREATE 7 tabel
│   │   └── .htaccess            blokir akses web ke folder config
│   ├── public/                  document root
│   │   ├── index.php            front controller: /api/* + sajikan SPA
│   │   ├── .htaccess            rewrite Apache + header keamanan
│   │   ├── index.html           hasil build React
│   │   └── assets/              js & css ber-hash dari hasil build
│   └── src/
│       ├── bootstrap.php        autoload, config, sesi aman, error handler
│       ├── Controllers/         Auth, Event, Category, Item, Payment,
│       │                        Funder, Checklist, Report
│       └── Support/             Router, Database, Auth, Csrf, Guards, Validator,
│                                Money, Calculator, Templates, EventDefaults,
│                                Xlsx, Request, Response, Config
├── frontend/
│   ├── index.html · vite.config.js · package.json
│   └── src/
│       ├── main.jsx · App.jsx   hash router (tanpa react-router)
│       ├── lib/                 api.js (fetch + CSRF), store.jsx (Context), format.js
│       ├── components/          Layout, ui, charts (SVG murni), NewEventModal
│       ├── pages/               Auth, Dashboard, Anggaran, Pembayaran,
│       │                        Tanggungan, Checklist, Laporan, Pengaturan
│       └── styles/global.css    design token + seluruh gaya
├── scripts/build-deploy.sh      build → salin dist ke public/ → kemas zip
├── tests/                       api-smoke.test.mjs · ui-shots.mjs
├── screenshots/                 hasil screenshot 7 halaman
└── deploy/                      paket + zip siap upload
```

Alur request: browser → `public/index.php` → `Router` → `Controller` → `Database`
(PDO prepared statement) → JSON. Frontend menyimpan `event_id` aktif di
`localStorage`, dan setiap endpoint tulis mengembalikan `summary` terbaru sehingga
halaman tidak perlu mengambil ulang data.

---

## 3. Menjalankan di komputer lokal

Prasyarat: PHP 8.1+ (dites pada PHP 8.5), MySQL/MariaDB, Node 18+.

```bash
# 1. konfigurasi database
cd backend
cp config/config.local.example.php config/config.local.php
# edit config/config.local.php → host / name / user / pass

# 2. buat tabel + akun demo (opsional, tapi isinya langsung kelihatan)
php bin/install.php --demo
# atau tanpa data demo:            php bin/install.php
# atau buat akun sendiri:          php bin/install.php --admin="Nama|email@x.com|KataSandi123"

# 3. build frontend lalu salin ke backend/public
cd ../frontend && npm install && npm run build
cp -R dist/assets ../backend/public/assets && cp dist/index.html ../backend/public/index.html

# 4. jalankan
cd ../backend
php -S 127.0.0.1:8099 -t public public/index.php
```

Buka <http://127.0.0.1:8099>. Akun demo: **demo@budgetnikah.test / Demo1234**.

Untuk pengembangan frontend dengan hot reload, jalankan `npm run dev` (Vite port
5173) dan biarkan proxy `/api` menunjuk ke `127.0.0.1:8099` — lihat
`frontend/vite.config.js`.

Perintah praktis:

```bash
./scripts/build-deploy.sh            # build + sinkron public/ + kemas deploy/budget-nikah.zip
node tests/api-smoke.test.mjs        # 94 pemeriksaan API (butuh server berjalan)
```

`install.php --demo` bersifat **menimpa**: akun demo lama dihapus lalu dibuat lagi,
dan `schema.sql` diawali `DROP TABLE`. Jadi jangan jalankan perintah itu pada
database yang sudah berisi data penting.

---

## 4. Deploy ke shared hosting (Hostinger / Niagahoster / cPanel)

### 4.1 Siapkan database di panel

Di hPanel: **Databases → MySQL → New MySQL Database**. Catat tiga hal — nama DB
(biasanya berprefix user, mis. `u123456789_budget_nikah`), nama user, dan kata
sandinya. Host biasanya `localhost`.

### 4.2 Buat tabel

Dua cara, pilih salah satu:

- **phpMyAdmin** → pilih database → menu **Import** → unggah `backend/config/schema.sql`.
- **SSH** (Hostinger Shared punya SSH) → masuk ke folder `public_html` →
  `php bin/install.php` tanpa `--demo`.

Setelah tabel ada, **daftar akun biasa lewat halaman login/aplikasi**. Pendaftaran
akun otomatis membuat satu acara beserta template kategori, item, dan checklist,
sehingga tidak perlu installer CLI sama sekali.

### 4.3 Unggah kode

Jalankan `./scripts/build-deploy.sh` di komputer lokal, lalu unggah **isi** folder
`deploy/budget-nikah/` (bukan foldernya) ke `public_html`. Susunan akhirnya:

```
public_html/
├── .htaccess
├── index.php          ← harus di sini, bukan di subfolder
├── index.html
├── assets/
├── favicon.svg
├── src/  config/  bin/
└── CARA-INSTALL.txt
```

Kalau hosting tidak mengizinkan `src/`, `config/`, `bin/` berada di dalam
`public_html` (atau Anda punya akses VPS), lebih aman memakai susunan bertingkat:
letakkan `src/ config/ bin/` **di atas** document root dan hanya isi `backend/public/`
yang berada di `public_html`. `index.php` sudah mendukung kedua susunan — ia mencari
`../src/bootstrap.php` lebih dulu, lalu `src/bootstrap.php`.

### 4.4 Isi kredensial

Buat `config/config.local.php` di server (salin dari `config.local.example.php`) dan
isi:

```php
'db' => [
    'host' => 'localhost',
    'name' => 'u123456789_budget_nikah',
    'user' => 'u123456789_admin',
    'pass' => 'kata-sandi-db',
],
'session' => ['secure' => true],   // true bila sudah HTTPS
'app'     => ['debug'  => false],
```

File ini **tidak ikut** ke dalam zip dan tidak masuk git. Kalau file ini hilang,
aplikasi jatuh ke kredensial bawaan (`root`, DB `budget_nikah`) dan biasanya
menampilkan error koneksi — ini penyebab 503 paling sering.

### 4.5 Aktifkan HTTPS

Pasang SSL (Hostinger: **Security → SSL**), lalu hapus komentar blok "Paksa HTTPS"
di `public_html/.htaccess`, dan pastikan `session.secure => true`.

### 4.6 Kalau muncul masalah

| Gejala | Penyebab umum & solusi |
| --- | --- |
| 500/503 putih | `config/config.local.php` belum ada atau salah; cek kredensial DB |
| 404 semua `/api/*` | `mod_rewrite`/`AllowOverride` mati — minta hosting aktifkan, atau tambahkan `RewriteBase /` yang sesuai subfolder |
| 403 saat akses halaman | aturan blokir folder terlalu agresif bila aplikasi dipasang di subfolder; sesuaikan `RewriteRule ^(src|config|bin|tests|database)` |
| Login berhasil tapi langsung keluar | cookie sesi tertahan cache; set `session.secure` sesuai protokol, dan pastikan tidak ada cache CDN untuk HTML |
| `419` saat simpan | token CSRF kedaluwarsa karena halaman terlalu lama terbuka — muat ulang halaman (frontend sudah mencoba otomatis sekali) |
| Data lama masih tampil | aset ber-hash di-cache 1 tahun (sengaja); bila nama file tidak berubah, tambahkan query `?v=2` saat mengetes |

---

## 5. Keamanan

Diterapkan di kode, bukan hanya direkomendasikan:

- **SQL injection** — semua query memakai PDO prepared statement
  (`ATTR_EMULATE_PREPARES => false`). Nama tabel/kolom untuk operasi dinamis lewat
  daftar putih (`Database::quoteIdent`), bukan string bebas.
- **Kata sandi** — `password_hash()` (bcrypt) + `password_verify()`. Pendaftaran
  menolak kata sandi di bawah 8 karakter.
- **Sesi** — cookie `HttpOnly`, `SameSite=Lax`, nama sesi diganti (`bnid`),
  `session_regenerate_id()` saat login, rotasi paksa setelah 24 jam, dan
  `session.secure` aktif saat HTTPS terdeteksi.
- **CSRF** — token di sesi + header `X-CSRF-Token`, dibandingkan dengan
  `hash_equals()`. Semua endpoint tulis dilindungi; pelanggaran dibalas `419`.
- **Brute force** — maksimal 8 percobaan login per 15 menit per IP+email, akun
  dikunci sementara. Respons gagal dibuat setara waktu dengan hash dummy supaya
  tidak bisa membedakan email yang terdaftar.
- **Header** — CSP `default-src 'self'`, `frame-ancestors 'none'`,
  `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: same-origin`, `Permissions-Policy` mati untuk kamera/mikro/lokasi,
  `Cache-Control: no-store` untuk API, `X-Powered-By` dihapus.
- **Otorisasi data** — setiap query selalu difilter `user_id` milik sesi lewat
  `Guards`; mencoba membuka acara milik akun lain menghasilkan 404, bukan 403, agar
  keberadaan data tidak bocor.
- **Validasi & sanitasi** — input diuji di `Validator` (tipe, rentang, panjang,
  format tanggal, enum status/metode) sebelum masuk database; output JSON, dan
  React men-escape teks secara bawaan.
- **File sensitif** — `config/`, `src/`, `bin/` diblokir berlapis: aturan rewrite,
  `FilesMatch`, dan `.htaccess` di dalam tiap folder. `config.local.php` tidak ikut
  zip dan tidak masuk git.
- **Uang** — disimpan sebagai `DECIMAL(15,2)`, bukan float; input teks seperti
  `1.350.000` diparsing toleran lalu dinormalisasi.

Yang masih perlu Anda tambah sendiri untuk produksi serius: HTTPS aktif (langkah
4.5), kata sandi DB yang kuat dan unik, pencadangan DB berkala lewat panel, serta
menghapus `bin/install.php` dari server bila tidak dipakai lagi.

---

## 6. Rute API

Semua di bawah `/api`. `*` = perlu login; `**` = perlu login + header CSRF.

| Method | Rute | Fungsi |
| --- | --- | --- |
| GET | `/api/ping` | cek PHP + koneksi DB |
| GET | `/api/me` | sesi & user aktif |
| POST | `/api/auth/login` · `/api/auth/register` | masuk / daftar |
| POST | `/api/auth/logout` * | keluar |
| PUT | `/api/me` * | ubah nama / email / kata sandi |
| GET | `/api/csrf` | ambil token CSRF |
| GET POST | `/api/events` * | daftar / buat acara |
| GET PUT DELETE | `/api/events/{id}` * | rinci / ubah / hapus acara |
| POST | `/api/events/{id}/duplicate` * | duplikasi acara |
| GET | `/api/events/{id}/summary` * | seluruh angka laporan |
| GET | `/api/events/{id}/categories` · `/items` · `/payments` * | daftar per acara |
| POST | `/api/events/{id}/apply-template` * | isi template kategori & item |
| GET | `/api/events/{id}/export` * | unduh laporan `.xlsx` |
| POST PUT DELETE | `/api/categories` `/api/categories/{id}` ** | CRUD kategori |
| POST | `/api/categories/{id}/sync-pagu` ** | samakan pagu dengan total item |
| POST PUT DELETE | `/api/items` `/api/items/{id}` ** | CRUD item |
| POST | `/api/items/{id}/clone` · `/auto-pay` ** | salin item / catat DP otomatis |
| POST PUT DELETE | `/api/payments` `/api/payments/{id}` ** | CRUD pembayaran |
| POST PUT DELETE | `/api/funders` `/api/funders/{id}` ** | CRUD penanggung biaya |
| POST | `/api/funders/normalize` ** | bagi rata porsi sampai 100% |
| POST PUT DELETE | `/api/checklist` `/api/checklist/{id}` ** | CRUD tugas |
| POST | `/api/checklist/{id}/toggle` · `/from-template` ** | tandai selesai / tarik template |
| GET | `/api/templates` * | daftar template yang tersedia |

`GET /api/events/{id}/summary` adalah jantung aplikasi: satu respons berisi
`event`, `totals`, `categories`, `items`, `payments`, `monthly`, `funders`,
`checklist`, `progress`, `status_counts`, dan `insights`.

---

## 7. Basis data

Tujuh tabel, semuanya berelasi ke `users` dan `events` dengan `ON DELETE CASCADE`:

`users` → `events` → (`categories` → `items` → `payments`), `funders`, `checklist`.

Kolom uang `DECIMAL(15,2)`; kolom tanggal `DATE`/`DATETIME`; charset
`utf8mb4_unicode_ci`. Indeks dipasang pada `event_id`, `user_id`, `category_id`,
`item_id`, dan `paid_at`.

---

## 8. Pengujian

```bash
node tests/api-smoke.test.mjs
```

94 pemeriksaan: registrasi & login, penolakan CSRF, throttling login, CRUD penuh
kategori/item/pembayaran/tanggungan/checklist, penskalaan item `pax` saat target
tamu berubah, duplikasi acara, ekspor `.xlsx` (header ZIP & isi sheet), proteksi
antar-akun, header keamanan, 404/405 JSON, lalu bersih-bersih (acara uji dihapus
lagi) sehingga test bisa dijalankan berulang tanpa mengotori data demo.

UI diverifikasi dengan Playwright pada 7 rute — tidak ada error konsol, tidak ada
halaman kosong, dan `ErrorBoundary` memastikan galat render tampil sebagai pesan,
bukan layar putih. Hasilnya di `screenshots/`.

---

## 9. Batasan yang perlu diketahui

- Autentikasi berbasis sesi (bukan JWT) — sengaja, karena lebih aman untuk aplikasi
  satu domain dan menghindari penyimpanan token di `localStorage`.
- Frontend dipaket menjadi file statis yang disajikan PHP; tidak ada server-side
  rendering, jadi konten SEO-only tidak dioptimasi. Ini aplikasi login, bukan situs publik.
- Ekspor `.xlsx` memakai penulis XLSX buatan sendiri (tanpa library). Nilai angka,
  teks, dan format mata uang Rupiah didukung; grafik, pivot, dan rumus tidak.
- Template anggaran berisi asumsi harga umum wilayah Jawa Barat; angka itu titik
  awal, bukan penawaran vendor.
