# PRD — TP Interior Design (Perancang Mebel HPL 3D & Kalkulator RAB Otomatis)

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

## 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** **TP Interior Design**
- **Latar Belakang Masalah:**
  Saat melakukan survei desain interior di rumah/lokasi klien (menggunakan HP atau tablet), proses pencatatan ukuran ruangan, pemotretan kondisi lapangan, pemodelan tata letak mebel HPL, hingga penghitungan Rencana Anggaran Biaya (RAB) sering kali masih terpisah dan memakan waktu lama. Selain itu, foto hasil kamera HP berukuran besar (3–10 MB/foto) cepat memenuhi kapasitas penyimpanan server jika tidak dikompresi, dan klien sulit membayangkan hasil akhir tanpa visualisasi 3D interaktif.
- **Solusi:**
  Membangun aplikasi web full-stack **TP Interior Design** yang menyatukan survei lokasi hemat penyimpanan (kompresi WebP di sisi klien), perancang mebel HPL 3D interaktif ramah sentuhan layar HP/tablet, kalkulator RAB otomatis *real-time*, ekspor surat penawaran PDF resmi, dan tautan *preview* 3D interaktif (`/preview/[id]`) yang bisa langsung dibagikan ke WhatsApp klien.

---

## 2. Peran Pengguna & Hak Akses
1. **Tim / Desainer / Admin (`Authenticated via PIN / Login Sederhana`):**
   - Masuk menggunakan PIN / Login kerja yang diverifikasi di sisi server (menggunakan cookie sesi HTTP-only) agar data klien, harga HPL, dan aksi hapus tidak bisa diakses publik.
   - Mengakses Dashboard Proyek (`/`), membuat & mengedit proyek survei, merancang tata letak mebel 3D, menghitung RAB, mengunduh surat penawaran PDF, mengirim ringkasan ke WhatsApp, membersihkan foto proyek berstatus `Batal` / lama, serta mengelola katalog & harga HPL di `/admin/hpl`.
2. **Pelanggan / Klien (`Publik Read-Only`):**
   - Membuka tautan unik `/preview/[id]` langsung dari WhatsApp tanpa perlu login.
   - Dapat memutar, memperbesar/memperkecil, dan melihat tata letak desain 3D ruangan beserta rincian ukuran dan total RAB secara *read-only*.

---

## 3. Arsitektur & Lingkungan Kerja
- **Pendekatan Arsitektur:** **Modular (Next.js App Router)** — direkomendasikan karena aplikasi menggabungkan 3D WebGL (`Three.js`), kompresi gambar di browser, kalkulator RAB, generator PDF, dan manajemen database/storage Supabase sehingga pemisahan modul komponen UI, logika 3D, utilitas kalkulasi, dan API server membuat kode bersih, aman, serta mudah dirawat.
- **Tech Stack:**
  - **Framework:** Next.js (App Router, TypeScript)
  - **Styling & Ikon:** Tailwind CSS & Lucide Icons (SVG vektor tajam, tema *Slate Dark & Warm Amber/Wood*)
  - **3D Engine:** Three.js melalui `@react-three/fiber` dan `@react-three/drei` (`OrbitControls`, `Html` untuk label ukuran melayang)
  - **Kompresi Gambar Client:** `browser-image-compression` (target WebP `< 150 KB`, max lebar `1024px`, kualitas `0.7` untuk foto survei; WebP `512×512px` untuk tekstur HPL)
  - **PDF Generator:** `jspdf` & `html2canvas` (dengan `preserveDrawingBuffer: true` pada canvas WebGL)
  - **Backend & Database:** Supabase PostgreSQL (`projects`, `hpl_catalog`) & Supabase Storage (`survey-photos`, `hpl-textures`)
  - **Keamanan Kredensial:** Menggunakan [.env.local](file:///e:/belajar%20koding/desian%20interior/.env.local) (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` untuk Publishable Key di klien, serta `SUPABASE_SECRET_KEY` & `APP_ACCESS_PIN` khusus di server Next.js Route Handlers).

---

## 4. Alur Kerja Aplikasi (User Flow)
1. **Masuk Tim (`/login`):**
   - Desainer memasukkan PIN akses tim. Sistem memverifikasi di API server dan mengarahkan ke Dashboard Proyek (`/`).
2. **Dashboard Proyek (`/`):**
   - Menampilkan ringkasan metrik kompak (Total Proyek, Penawaran Aktif, Deal, Proyek Batal) dalam grid responsif 2–3 kolom.
   - Pencarian, filter status (`Semua`, `Survei`, `Penawaran`, `Deal`, `Batal`), dan *pagination* dijalankan murni di backend/database.
   - Tersedia tombol **"Bersihkan Foto Proyek Batal/Lama"** untuk menghapus file gambar di Storage `survey-photos` milik proyek berstatus `Batal` (atau lebih lama dari batas hari tertentu) tanpa menghapus data teks RAB di tabel `projects`.
3. **Buat Proyek & Survei Lokasi (`/projects/new` atau tab Survei di `/projects/[id]`):**
   - Mengisi data pelanggan (Nama, No WA, Alamat, Jenis Ruangan: `Dapur` / `Kamar Tidur`, Status Proyek) dan dimensi ruangan dalam sentimeter (`Panjang × Lebar × Tinggi Dinding`).
   - Kode proyek otomatis terisi dengan format sekuensial `TP-YYYYMM-XXX` (dihitung di backend via `MAX + 1`).
   - Mengambil foto langsung dari kamera/galeri HP → otomatis dikompresi ke WebP (`max 1024px`, kualitas `0.7`, `< 150 KB`) di browser → diunggah ke bucket `survey-photos`.
4. **Studio Perancang 3D & Kalkulator RAB (`/projects/[id]`):**
   - **Layar 3D:** Menampilkan lantai dan 2 dinding utama (dinding bagian belakang/depan kamera dibuat transparan/wireframe dari luar agar tidak menghalangi pandangan).
   - **Tambah & Atur Modul:** Klik katalog modul (sesuai kategori Dapur / Kamar Tidur) untuk memasukkan objek ke ruangan. Klik objek untuk menggeser posisi X/Z (*snap-to-wall* & *snap-to-floor*), memutar rotasi (`0° / 90° / 180° / 270°` atau sudut bebas), mengubah ukuran `P × L × T` (cm) lewat input angka, serta melihat label ukuran melayang di atas modul yang sedang dipilih.
   - **Ganti Motif HPL:** Pilih motif dari `hpl_catalog` Supabase; tekstur otomatis diulang (*texture tiling/repeat*) secara proporsional sesuai panjang/tinggi modul agar motif kayu/marmer tidak pecah atau melar.
   - **Kontrol Kamera:** OrbitControls penuh + tombol cepat **"Tampak Depan"**, **"Tampak Atas"**, dan **"Isometrik"**.
   - **Panel RAB Real-time:** Menghitung otomatis total meter lari tiap modul + checklist aksesoris lengkap dengan input jumlah (`Qty / meter`), lalu menyimpan seluruh konfigurasi sebagai JSON ringan ke kolom `design_data` (tanpa menyimpan gambar render 3D).
5. **Export PDF & Share ke WhatsApp:**
   - Klik **"Export Penawaran PDF"** → mengambil tangkapan canvas 3D (`preserveDrawingBuffer: true`), foto survei, tabel dimensi modul, rincian aksesoris, dan total RAB menjadi surat penawaran resmi **TP Interior Design**.
   - Klik **"Kirim ke WhatsApp"** → membuka `wa.me/<nomor_pelanggan>` dengan pesan ringkas berisi nama proyek, total estimasi RAB, dan tautan `/preview/[id]`.
6. **Halaman Preview Pelanggan (`/preview/[id]`):**
   - Pelanggan membuka tautan dari WhatsApp, dapat memutar/zoom desain 3D-nya di HP beserta tombol preset kamera, serta melihat daftar ukuran modul dan rincian RAB (*read-only*).
7. **Admin Katalog HPL (`/admin/hpl`):**
   - Tim menambah, mengedit harga per meter (`price_per_meter`), atau menghapus motif HPL, serta mengunggah gambar tekstur kecil (dikompresi ke WebP `512×512px`) ke bucket `hpl-textures`.

---

## 5. Desain Basis Data (Supabase PostgreSQL & Storage)

> Catatan: Nama tabel mengikuti instruksi sistem (`hpl_catalog` dan `projects`) agar sinkron dengan koneksi Supabase yang diminta.

### Tabel 1: `hpl_catalog`
| Nama Kolom | Tipe Data | Keterangan | Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | ID unik otomatis | `b1a2c3d4-...` |
| `code` | `text` (Unique) | Kode motif HPL | `TH-001AA` |
| `name` | `text` | Nama motif HPL | `Taco Warm Walnut` |
| `category` | `text` | Kategori motif (`Wood`, `Solid`, `Marble`) | `Wood` |
| `price_per_meter` | `numeric` | Harga per meter lari (Rp) | `2400000` |
| `texture_url` | `text` | URL gambar WebP dari bucket `hpl-textures` | `https://.../hpl-textures/th-001aa.webp` |
| `color_hex` | `text` | Warna cadangan (*fallback*) jika tekstur belum dimuat | `#8B5A2B` |
| `is_active` | `boolean` | Status ketersediaan motif | `true` |
| `created_at` | `timestamptz` | Waktu dibuat | `2026-12-25T11:00:00Z` |

### Tabel 2: `projects`
| Nama Kolom | Tipe Data | Keterangan | Contoh Isi Data |
| :--- | :--- | :--- | :--- |
| `id` | `uuid` (PK) | ID unik proyek & link `/preview/[id]` | `9f8e7d6c-...` |
| `project_code` | `text` (Unique) | Nomor kode proyek sekuensial otomatis | `TP-202612-001` |
| `customer_name` | `text` | Nama pelanggan | `Bapak Hendra` |
| `customer_wa` | `text` | Nomor WhatsApp pelanggan (format `628...`) | `6281234567890` |
| `customer_address` | `text` | Alamat lokasi survei | `Jl. Melati No. 12, Jakarta Selatan` |
| `room_type` | `text` | `Dapur` atau `Kamar Tidur` | `Dapur` |
| `status` | `text` | `Survei`, `Penawaran`, `Deal`, `Batal` | `Penawaran` |
| `room_dimensions` | `jsonb` | Dimensi ruang dalam cm (`length`, `width`, `height`) | `{"length": 400, "width": 300, "height": 280}` |
| `survey_photo_urls` | `jsonb` | Daftar path/URL foto di bucket `survey-photos` | `["projects/TP-202612-001/foto-1.webp"]` |
| `design_data` | `jsonb` | Array konfigurasi modul 3D (id, tipe, P/L/T cm, posisi X/Y/Z, rotasi Y, `hpl_id`) | `[{"id":"m1","type":"kabinet_bawah","l":200,"w":60,"h":85,...}]` |
| `accessories_data` | `jsonb` | Daftar aksesoris aktif & Qty (`checked`, `qty`) | `{"slow_motion":{"checked":true,"qty":6},...}` |
| `total_rab` | `numeric` | Total estimasi biaya akhir (Rp) | `14500000` |
| `created_at` | `timestamptz` | Waktu dibuat | `2026-12-25T11:30:00Z` |
| `updated_at` | `timestamptz` | Waktu terakhir diperbarui | `2026-12-25T12:00:00Z` |

### Supabase Storage Buckets
1. **`survey-photos`** (Public read atau signed read untuk tampil di PDF & preview, upload terautentikasi/via server route): Menyimpan foto survei terkompresi WebP (`< 150 KB`).
2. **`hpl-textures`** (Public read): Menyimpan gambar motif HPL WebP (`512×512px`).

---

## 6. Aturan Validasi, Logika Khusus & Standar Keamanan
1. **Validasi Input & Dimensi:**
   - Dimensi ruangan minimal `100 cm` dan maksimal `2000 cm`. Tinggi dinding minimal `180 cm`.
   - Dimensi modul mebel tidak boleh `<= 0` dan ukuran maksimal otomatis dibatasi agar tidak melebihi batas wajar ruangan.
   - Nomor WA dinormalisasi ke format internasional `628...` agar tombol **"Kirim ke WhatsApp"** langsung valid.
2. **Penomoran Kode Unik Otomatis (`TP-YYYYMM-XXX`):**
   - Dihitung di server dengan mencari nomor urut tertinggi (`MAX + 1`) pada bulan berjalan di tabel `projects` (bukan menghitung jumlah baris) agar anti-duplikasi jika ada proyek yang dihapus.
3. **Logika 3D Snap-to-Wall & Snap-to-Floor + Texture Tiling:**
   - *Snap-to-Floor:* Posisi sumbu `Y` modul lantai otomatis menempel pada lantai (`y = height / 2`), sedangkan `Kabinet Gantung Atas` memiliki ketinggian default menggantung (misal `y = 145 cm` dari lantai sampai batas tinggi dinding) dan bisa disesuaikan tingginya tanpa menembus plafon/lantai.
   - *Snap-to-Wall:* Saat modul digeser pada sumbu `X` dan `Z`, posisi otomatis dijepit (*clamp*) di dalam batas ruangan dan menempel otomatis (*magnetic snap*, toleransi `15 cm`) ke dinding terdekat agar tidak menembus dinding.
   - *Texture Tiling:* `texture.wrapS = RepeatWrapping`, `texture.wrapT = RepeatWrapping`, dengan `repeat.set(lengthCm / 100, heightCm / 100)` agar motif kayu/marmer tetap tajam saat ukuran diubah.
4. **Formula Hitung RAB Otomatis:**
   - **Biaya Modul 3D:** `Σ ((Panjang_Modul_cm / 100) × price_per_meter_HPL_modul)`
   - **Biaya Aksesoris (hanya yang dicentang, dikalikan Qty >= 1):**
     * Engsel Slow-Motion: `qty × Rp 150.000` (per set)
     * Rel Laci Double Track: `qty × Rp 120.000` (per set)
     * Lampu LED Strip: `qty × Rp 250.000` (per meter)
     * Top Table Granit: `qty × Rp 1.200.000` (per meter)
   - **Total RAB:** `Total Biaya Modul 3D + Total Biaya Aksesoris`.
5. **Pembersihan Foto Proyek Batal/Lama:**
   - Mengambil seluruh proyek dengan `status = 'Batal'` (atau proyek lama yang dipilih/melewati ambang usia) yang masih memiliki file di `survey_photo_urls`.
   - Menghapus file fisiknya dari bucket `survey-photos`, lalu mengosongkan `survey_photo_urls = []` di database tanpa menghapus baris proyek maupun data teks RAB.
6. **Search, Filter & Pagination Backend + In-Memory Caching:**
   - Pencarian proyek, filter status, dan pagination (`limit` & `offset`) dijalankan di sisi server (Route Handler / query Supabase).
   - Data katalog HPL dan proyek yang sudah dimuat di-cache di state klien agar perpindahan tab/halaman terasa instan, dengan invalidasi otomatis saat terjadi simpan/edit/hapus.
7. **Kesiapan Kredensial Supabase:**
   - Operasi tulis/hapus terlindungi dijalankan melalui Next.js API Route di sisi server menggunakan `SUPABASE_SECRET_KEY` yang dicek terhadap sesi PIN tim, sedangkan viewer `/preview/[id]` membaca data secara aman (*read-only*).
   - Menyediakan skrip SQL migrasi (`supabase/schema.sql`) yang idempoten untuk membuat tabel `hpl_catalog`, `projects`, bucket Storage, serta *seed* contoh motif HPL awal.

---

## 7. Rencana Antarmuka (Desain Anti-AI Clean & Modern)
- **Palet Warna:** Slate Dark (`#0F172A` latar utama, `#1E293B` kartu/panel, `#334155` border halus) dipadukan aksen **Warm Amber / Wood** (`#D97706` / `#F59E0B`) dan teks kontras tinggi (`#F8FAFC` / `#CBD5E1`).
- **Navigasi & Responsivitas Mobile/Tablet:**
  - Navbar ringkas berisi menu esensial (`Proyek`, `Katalog HPL`, `Keluar`) + tombol menu drawer di kanan pada layar kecil.
  - Pada halaman Studio 3D (`/projects/[id]`): di desktop menggunakan *split-view* (Canvas 3D besar di kiri + panel Kontrol & RAB di kanan), sedangkan di HP/tablet menggunakan kanvas 3D penuh di atas + *bottom sheet / tab panel* ramah jempol (`Survei`, `Katalog & Ukuran`, `HPL`, `RAB`) agar nyaman dioperasikan dengan satu tangan di lokasi survei.
- **Daftar Halaman:**
  1. `/login` — Halaman masuk PIN tim yang bersih.
  2. `/` — Dashboard daftar proyek, kartu metrik grid 2–3 kolom, filter status, pencarian, dan tombol **"Bersihkan Foto Proyek Batal/Lama"**.
  3. `/projects/new` — Form cepat buat proyek survei baru + dimensi ruangan + upload foto kompresi WebP.
  4. `/projects/[id]` — Studio Perancang 3D Interaktif + Survei + Kalkulator RAB + Export PDF + Kirim WA.
  5. `/preview/[id]` — Halaman *read-only* 3D Viewer + rincian ukuran & RAB untuk pelanggan.
  6. `/admin/hpl` — Halaman CRUD Katalog HPL + kompresi tekstur WebP `512×512px`.

---

## 8. Kriteria Pengujian (Checklist Verifikasi Pengguna)
- [ ] Masuk ke halaman `/login` menggunakan PIN tim berhasil menuju Dashboard `/`.
- [ ] Menambah motif HPL baru di `/admin/hpl` mengompresi tekstur ke WebP `512×512px`, tersimpan di bucket `hpl-textures` dan tabel `hpl_catalog`.
- [ ] Membuat proyek baru dengan upload foto dari HP menghasilkan file WebP `< 150 KB` di bucket `survey-photos` dan kode proyek otomatis `TP-YYYYMM-XXX`.
- [ ] Menambahkan modul Dapur / Kamar Tidur ke ruang 3D, menggeser (X/Z), memutar rotasi, dan mengubah P×L×T cm langsung memperbarui model 3D, label ukuran melayang, dan tidak menembus lantai/dinding.
- [ ] Mengganti motif HPL pada modul mengubah tekstur 3D dengan *tiling* proporsional tanpa pecah dan langsung memperbarui hitungan RAB di panel samping.
- [ ] Mencabut/mencetak **"Export Penawaran PDF"** menghasilkan dokumen PDF berisi screenshot 3D yang tidak kosong/hitam, foto survei, tabel ukuran, dan total RAB.
- [ ] Membuka `/preview/[id]` di tab penyamaran (tanpa login) tetap menampilkan 3D viewer interaktif dan rincian RAB dengan aman.
- [ ] Menekan **"Bersihkan Foto Proyek Batal/Lama"** menghapus file foto di Storage milik proyek `Batal` sementara data teks proyek & RAB tetap ada.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

### 1. Status Arsitektur & Lingkungan Aktif
- **Fase Saat Ini:** Implementasi selesai (Next.js App Router Modular + React Three Fiber + Supabase).
- **File Konfigurasi Aktif:**
  - `ZettBOT.md` (Aktif)
  - `.gitignore` (Aktif)
  - `.env.local` (Aktif: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `APP_ACCESS_PIN`, `APP_SESSION_SECRET`; `NEXT_PUBLIC_SUPABASE_ANON_KEY` disiapkan untuk Publishable Key klien)
  - `supabase/schema.sql` (Referensi skema & bucket Storage idempoten)

### 2. Skema Database Terkini (Sinkron dengan Supabase Live)
- **Tabel `hpl_catalog`:** `id`, `brand`, `code`, `name`, `category`, `texture_url`, `price_per_meter`, `created_at`.
- **Tabel `projects`:** `id`, `customer_name`, `customer_phone`, `address`, `room_type`, `room_dimensions`, `survey_photos` (`text[]`), `design_data` (`jsonb`), `accessories` (`jsonb`), `total_price`, `status`, `created_at`.
- **Storage Buckets:** `survey-photos`, `hpl-textures`.

### 3. Logika Bisnis & Formula Berlaku
- **Kode Referensi Proyek:** `TP-YYYYMM-XXXXXX` (diturunkan secara deterministik dari `created_at` dan UUID `id`).
- **Kompresi Survei:** WebP, max width `1024px`, quality `0.7`, target `< 150 KB` di client via `browser-image-compression`.
- **Kompresi Tekstur HPL:** WebP, `512×512px` di client via `browser-image-compression`.
- **Formula RAB:** Modul kabinet & Custom Bebas dihitung per meter lari (`(Panjang_cm / 100) × price_per_meter`), sedangkan Wall Panel Dinding Kisi-Kisi (`wall_panel_kisi`) dihitung per luas bidang `m²` (`(Panjang_cm / 100) × (Tinggi_cm / 100) × price_per_meter`), ditambah Aksesoris (`Engsel Slow-Motion 150.000/set × Qty`, `Rel Laci Double Track 120.000/set × Qty`, `Lampu LED Strip 250.000/m × Qty`, `Top Table Granit 1.200.000/m × Qty`), diverifikasi ulang di server saat `PATCH /api/projects/[id]`.
- **Jenis Ruangan & Katalog 3D:** Mendukung `Dapur`, `Kamar Tidur`, `Ruang Keluarga`, dan `Kantor & Komersial` beserta 5 kategori katalog modul di Studio 3D:
  * **Dapur:** Kabinet Bawah Standar (`120×60×80`), Kabinet Bawah Sudut L (`100×100×80`), Kabinet Gantung Atas (`120×35×75`), Kabinet Tinggi / Kulkas & Oven (`70×60×220`), Meja Island / Mini Bar (`150×65×85`).
  * **Kamar Tidur:** Lemari Pakaian 2/3 Pintu (`120×60×200`), Lemari Full Plafon / Top Cabinet (`160×60×270`), Dipan Tempat Tidur + Headboard HPL (`160×200×110`), Meja Rias / Kerja Gantung + Cermin (`100×45×150`), Nakas Samping Dipan (`45×40×50`).
  * **Ruang Keluarga & Wall Panel:** Wall Panel Dinding Kisi-Kisi / Fluted (`120×5×240`), Backdrop TV Marmer/Kayu + Credenza (`220×45×220`), Partisi Sekat Ruangan Kisi-Kisi Berongga (`120×30×240`), Rak Pajangan / Lemari Hias (`100×40×220`), Kabinet Bawah Tangga Bertingkat (`200×60×180`), Meja TV Panjang (`200×45×50`), Meja Kopi (`100×60×42`).
  * **Kantor & Komersial:** Meja Resepsionis / Nurse Station (`240×70×110`), Meja Kerja Staff / Kubikel (`140×60×75`), Lemari Arsip / Kabinet Dokumen Tinggi (`120×45×210`), Meja Meeting / Rapat Panjang (`240×110×75`), Rak Display / Etalase Apotek & Toko (`120×40×200`), Etalase Konter Kaca (`150×55×100`), Etalase Display Tinggi Kaca + HPL (`100×45×200`).
  * **Custom Bebas (Rakit Sendiri):** Box / Kabinet Custom Bebas (`80×40×80`), Papan Ambalan / Rak Melayang (`100×25×4`), Tiang / Pilar Kisi-Kisi Tunggal (`10×10×240`), lengkap dengan kontrol posisi `X`, `Y` (ketinggian dari lantai mulai `0 cm`), dan `Z` serta batas dimensi minimum `2 cm`.
- **Visual 3D Mode SketchUp & Kontrol Studio:** Menggunakan `<Edges threshold={15} color="#0f172a" />` dari `@react-three/drei` pada dinding, lantai, dan seluruh komponen mebel dengan toggle **"Mode SketchUp (Garis Tepi)"** (aktif default). Mendukung kontrol geser presisi (`-5 / -1 / +1 / +5 cm` + input angka + slider) pada sumbu **X, Y, Z**, rotasi cepat **+45° / +90°**, tombol **Duplikat** objek, **2-Tone HPL** (*Motif Utama Bodi/Panel* + *Motif Aksen Top Table/Pintu/Laci*), **Pecah Modul (Ungroup)** (`src/lib/ungroup.ts`), **Kanvas Sketsa Tangan** (`src/components/HandSketchCanvas.tsx`, kompresi WebP `< 100 KB` ke `survey-photos`), **Mode Hitung Cepat** (`src/components/QuickEstimateView.tsx`, item manual tersimpan di `accessories.quick_items`), dan **Smart Builder** client-side (`src/lib/smart-builder.ts`). Pada layar HP (`< 768px`), Studio menggunakan layout *full-screen* header 1 baris, viewport `>= 75%` tinggi layar, 4 menu tetap di bawah (`+ Modul`, `Atur`, `Mode`, `RAB & PDF`), serta *Collapsible Bottom Sheet* (`max 45%` tinggi layar).
- **Export PDF Penawaran:** Menggunakan **jsPDF murni** (`src/lib/pdf-export.ts`, tanpa `html2canvas` agar kompatibel dengan Tailwind CSS v4 `lab()/oklch()`). Gambar 3D diambil via `canvas.toDataURL('image/png')` (`preserveDrawingBuffer: true`) dan foto survei dimuat via HTML `Image` element lalu ditempelkan dengan `doc.addImage()`.
- **Akses:** Halaman kerja tim (`/`, `/projects/new`, `/projects/[id]`, `/admin/hpl`) dilindungi PIN tim via HTTP-only signed cookie (`/login`); `/preview/[id]` terbuka *read-only* tanpa mengekspos `customer_phone` dan `address`.

### 4. Log Pembaruan Resmi
- **v1.0 (2026-12-25):** Penyusunan blueprint awal `prd.md` untuk aplikasi **TP Interior Design**.
- **v1.1 (2026-12-25):** Implementasi penuh seluruh modul aplikasi dan sinkronisasi skema aktual Supabase (`hpl_catalog` & `projects`).
- **v1.2 (2026-12-25):** Migrasi penuh Export PDF di `src/lib/pdf-export.ts` ke `jsPDF` murni tanpa `html2canvas` untuk menghindari error parsing warna `lab()`/`oklch()` Tailwind CSS v4.
- **v1.3 (2026-12-26):** Penambahan kategori ruangan **Ruang Keluarga** beserta 5 modul mebel 3D (Backdrop TV & Credenza, Meja TV Panjang, Partisi Kisi-Kisi, Rak Pajangan Tinggi, Meja Kopi) di UI, 3D Canvas, dan validasi API backend.
- **v1.4 (2026-12-26):** Penambahan Mode SketchUp (`<Edges threshold={15} color="#0f172a" />`) beserta toggle UI di Studio 3D & Preview Klien, penyempurnaan detail Partisi Kisi-Kisi berongga & Backdrop TV (laci credenza + ambalan), serta optimasi pencahayaan 3D.
- **v1.5 (2026-12-27):** Perluasan katalog lengkap mebel HPL Indonesia (Dapur, Kamar Tidur, Ruang Keluarga & Wall Panel), kategori **Custom Bebas (Rakit Sendiri)** dengan kontrol posisi Y dari lantai, batas minimum dimensi 2 cm, dan hitungan RAB `m²` untuk Wall Panel.
- **v1.6 (2026-12-27):** Penambahan kategori ruangan **Kantor & Komersial** beserta 5 modul mebel 3D (Meja Resepsionis / Nurse Station, Meja Kerja Staff / Kubikel, Lemari Arsip / Kabinet Dokumen Tinggi, Meja Meeting / Rapat Panjang, Rak Display / Etalase Apotek & Toko).
- **v1.7 (2026-12-27):** Penambahan kontrol geser presisi X/Y/Z (`-5/-1/+1/+5 cm`), rotasi cepat `+45°/+90°`, fitur **Duplikat** modul, serta kombinasi **2-Tone HPL** (*Motif Utama* + *Motif Aksen*).
- **v1.8 (2026-12-27):** Penambahan 2 modul kaca transparan (`opacity: 0.35`, `transparent: true`) + HPL pada kategori **Kantor & Komersial**: **Etalase Konter Kaca** (`150×55×100`) dan **Etalase Display Tinggi Kaca + HPL** (`100×45×200`).
- **v1.9 (2026-12-27):** Penambahan fitur **Pecah Modul (Ungroup)** (`src/lib/ungroup.ts`) beserta komponen `custom_kabinet` & `custom_kaca` agar setiap bagian modul set dapat digeser, diubah ukurannya, dihapus, atau diganti motif HPL-nya terpisah.
- **v2.0 (2026-12-27):** Penambahan **Kanvas Sketsa Tangan** (WebP `< 100 KB`), **Mode Hitung Cepat** tanpa susun 3D, **Smart Builder** client-side, dan perombakan tampilan mobile Android *full-screen* dengan 4 menu tetap di bawah & *Collapsible Bottom Sheet*.
