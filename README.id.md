<div align="center">

[English](README.md) · **Bahasa Indonesia**

<img src="assets/screenshots/id/hero.png" alt="My Chrome Universe: dashboard Tab Manager dan popup ekstensi" width="100%">

# My Chrome Universe

**Satu ekstensi Chrome untuk semua kebutuhan browsing harian, tanpa mengirim datamu ke mana pun.**

Ad Blocker · Tab Manager · Catatan Tempel · Terjemah & Ringkas · Screenshot · Buka Klik Kanan · Browser Lock

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Chrome 121+](https://img.shields.io/badge/Chrome-121%2B-34A853?logo=googlechrome&logoColor=white)](#-instalasi)
[![Lisensi GPLv3](https://img.shields.io/badge/Lisensi-GPLv3-blue)](LICENSE.txt)
[![100% lokal](https://img.shields.io/badge/Data-100%25%20lokal-5EEAD4)](#-privasi-adalah-fondasinya)
[![Tanpa telemetri](https://img.shields.io/badge/Telemetri-tidak%20ada-FF5C7A)](#-privasi-adalah-fondasinya)
[![Tanpa build](https://img.shields.io/badge/Build-tidak%20perlu-FFB547)](#-instalasi)

[Instalasi](#-instalasi) · [Fitur](#-fitur) · [Privasi](#-privasi-adalah-fondasinya) · [Pintasan](#%EF%B8%8F-pintasan-keyboard) · [FAQ](#-faq)

</div>

---

## 🌌 Kenapa My Chrome Universe ada

Kebanyakan ekstensi gratis dibayar dengan datamu. Ad blocker menjual "iklan yang diizinkan", tab manager meminta akun dan menyimpan tabmu di server, aplikasi catatan menyinkronkan semuanya ke cloud, dan hampir semuanya diam-diam mengirim telemetri.

**My Chrome Universe (MCU) dibuat dengan prinsip sebaliknya: privasi bukan fitur tambahan, melainkan fondasinya.**

- 🔒 **Semua data tinggal di browsermu.** Tab tersimpan, catatan, screenshot, dan pengaturan disimpan di penyimpanan lokal Chrome. Tidak ada server MCU, karena memang tidak ada.
- 👤 **Tanpa akun.** Pasang lalu langsung pakai. Tidak ada daftar, login, atau email.
- 📡 **Tanpa telemetri, analitik, atau pelacak.** MCU tidak menghitung, mencatat, atau melaporkan apa pun tentang caramu browsing.
- 🚫 **Tanpa "Acceptable Ads".** Iklan diblokir karena kamu ingin iklan diblokir, bukan karena ada yang membayar supaya iklannya lolos.
- 🧾 **Terbuka sepenuhnya.** Setiap baris kode bisa kamu baca di repo ini. Tidak ada kode yang diunduh dari luar lalu dijalankan.
- 🧩 **Satu ekstensi, bukan tujuh.** Lebih sedikit ekstensi berarti lebih sedikit pihak yang bisa membaca halamanmu.
- 🌍 **Mengikuti bahasamu.** Tampilannya berbahasa Indonesia atau Inggris, otomatis mengikuti bahasa Chrome. Tidak perlu diatur.

> [!NOTE]
> Hanya ada dua hal yang pernah menghubungi internet, dan keduanya transparan. Lihat [Ke mana saja MCU terhubung](#ke-mana-saja-mcu-terhubung).

---

## ✨ Sekilas

<div align="center">
<img src="assets/screenshots/id/popups.png" alt="Popup MCU: beranda, Ad Blocker, Terjemah & Ringkas, Browser Lock" width="100%">
<sub>Popup ekstensi: beranda modul, Ad Blocker, Terjemah & Ringkas, dan Browser Lock.</sub>
</div>

<br>

| Modul | Apa gunanya | Butuh internet? |
|---|---|---|
| 🛡️ **Ad Blocker** | Memblokir iklan, pelacak, situs berbahaya, dan iklan video YouTube | Hanya untuk memperbarui daftar filter (bisa dimatikan) |
| 🗂️ **Tab Manager** | Mengganti halaman New Tab dengan dashboard Ruang dan Koleksi untuk menyimpan tab | Tidak |
| 📝 **Catatan Tempel** | Menempel catatan berwarna langsung di halaman web mana pun | Tidak |
| 🌐 **Terjemah & Ringkas** | Menerjemahkan subtitle YouTube, artikel, X, Reddit, dan WhatsApp Web, serta meringkas video | Ya, hanya saat kamu klik, memakai API key Claude milikmu sendiri |
| 📸 **Screenshot** | Mengambil area, layar terlihat, atau satu halaman penuh, lalu mengeditnya | Tidak |
| 🖱️ **Buka Klik Kanan** | Mengaktifkan lagi klik kanan, seleksi teks, dan salin di situs yang memblokirnya | Tidak |
| 🔐 **Browser Lock** | Mengunci browser dengan password, termasuk saat Chrome dibuka | Tidak |

Setiap modul bisa dinyalakan atau dimatikan sendiri-sendiri dari popup. Modul yang mati benar-benar diam: menu, pintasan, dan skripnya ikut berhenti.

---

## 📑 Daftar isi

- [Kenapa My Chrome Universe ada](#-kenapa-my-chrome-universe-ada)
- [Instalasi](#-instalasi)
- [Fitur](#-fitur)
  - [Ad Blocker](#%EF%B8%8F-ad-blocker)
  - [Tab Manager](#%EF%B8%8F-tab-manager)
  - [Catatan Tempel](#-catatan-tempel)
  - [Terjemah & Ringkas](#-terjemah--ringkas)
  - [Screenshot](#-screenshot)
  - [Buka Klik Kanan](#%EF%B8%8F-buka-klik-kanan)
  - [Browser Lock](#-browser-lock)
  - [Tampilan: Gaya, Tema, Animasi](#-tampilan-gaya-tema-animasi)
- [Pintasan keyboard](#%EF%B8%8F-pintasan-keyboard)
- [Privasi adalah fondasinya](#-privasi-adalah-fondasinya)
- [Batasan yang perlu kamu tahu](#%EF%B8%8F-batasan-yang-perlu-kamu-tahu)
- [FAQ](#-faq)
- [Untuk pengembang](#%EF%B8%8F-untuk-pengembang)
- [Lisensi dan kredit](#-lisensi-dan-kredit)

---

## 🚀 Instalasi

MCU belum ada di Chrome Web Store. Cara memasangnya mudah, tidak butuh build, npm, atau alat tambahan apa pun.

**Kebutuhan:** Google Chrome (atau browser berbasis Chromium seperti Edge dan Brave) **versi 121 atau lebih baru**.

### Cara 1: Unduh ZIP (paling mudah)

1. Buka halaman [**Releases**](https://github.com/mahalbangetid-beep/my-chrome-universe/releases/latest), lalu unduh file `my-chrome-universe-vX.Y.Z.zip`.
2. Ekstrak (unzip) ke folder yang **tidak akan kamu hapus**, misalnya `Documents/my-chrome-universe`. Chrome memuat ekstensi langsung dari folder ini.
3. Buka `chrome://extensions` di address bar.
4. Nyalakan **Developer mode** (pojok kanan atas).
5. Klik **Load unpacked**, lalu pilih folder hasil ekstrak (folder yang berisi `manifest.json`).
6. Selesai. Tab **"Atur password"** akan terbuka otomatis. Lihat [Langkah pertama](#langkah-pertama).

### Cara 2: Clone dengan Git

```bash
git clone https://github.com/mahalbangetid-beep/my-chrome-universe.git
```

Lalu ikuti langkah 3 sampai 6 di atas dan pilih folder `my-chrome-universe`. Untuk memperbarui, jalankan `git pull`, lalu tekan tombol ↻ (reload) di kartu MCU pada `chrome://extensions`.

### Langkah pertama

1. **Buat password browser** (minimal 4 karakter). Selama belum ada password, modul lain belum bisa dipakai.
2. **Catat kode pemulihan** yang muncul (format `XXXX-XXXX-XXXX-XXXX-XXXX`). Kode ini hanya ditampilkan sekali, dan menjadi satu-satunya jalan masuk kalau kamu lupa password.
3. **Sematkan ikon MCU** di toolbar (ikon puzzle 🧩 → pin) supaya popup mudah dibuka.
4. *(Opsional)* Kalau ingin jendela Incognito ikut terkunci, buka `chrome://extensions` → **Details** MCU → nyalakan **Allow in Incognito**.
5. *(Opsional)* Kalau ingin memakai fitur terjemah, isi API key Claude di **Pengaturan → Terjemah & Ringkas**.

> [!TIP]
> MCU tampil dalam Bahasa Indonesia jika bahasa Chrome-mu Indonesia, dan dalam Bahasa Inggris untuk bahasa lainnya. Ganti di `chrome://settings/languages`. Daftar filter iklan khusus situs Indonesia juga otomatis aktif jika bahasa browsermu Indonesia.

---

## 🧭 Fitur

### 🛡️ Ad Blocker

Memblokir iklan, pelacak, dan situs berbahaya memakai `declarativeNetRequest` bawaan Chrome. Daftar filter sudah dibundel di dalam ekstensi, jadi MCU langsung bekerja tanpa internet.

<div align="center">
<img src="assets/screenshots/id/picker.png" alt="Pemilih elemen: menyorot elemen yang akan diblokir" width="80%">
<br><sub>Pemilih elemen: arahkan kursor ke iklan, klik, lalu Blokir.</sub>
</div>

<br>

- **Lima daftar filter** yang bisa dinyalakan satu per satu:

  | Daftar | Bawaan | Isi |
  |---|---|---|
  | **Iklan** | ✅ Aktif | EasyList, uBlock filters (+ Quick fixes, Unbreak), AdGuard Base, ABP Anti-Circumvention, Adblock Warning Removal |
  | **Keamanan** | ✅ Aktif | uBlock Badware risks, Resource abuse, NoCoin (penambang kripto) |
  | **Indonesia** | Otomatis jika bahasa browser Indonesia | ABPindo, AdBlockID |
  | **Privasi** | Mati | EasyPrivacy, uBlock Privacy (pelacak) |
  | **Gangguan** | Mati | Fanboy Annoyance, uBlock Annoyances, Cookie Notices, AdGuard Annoyances (pop-up, banner cookie) |

- **Pemblokir iklan video YouTube.** Iklan dibuang dari data pemutar sebelum sempat tampil, dengan cadangan lompat otomatis.
- **Pemilih elemen ("Blokir elemen…").** Klik kanan atau tombol di popup, sorot elemen, atur cakupan dengan slider, lihat pratinjau, lalu blokir. Hasilnya tersimpan sebagai filter pribadimu.
- **Situs diizinkan.** Matikan pemblokiran untuk satu situs (termasuk subdomainnya) dengan satu sakelar.
- **Jeda di semua situs.** Hentikan sementara semua pemblokiran dengan satu klik.
- **Filter saya.** Tulis filter sendiri dengan sintaks Adblock Plus: `||domain^`, pola URL, opsi `$script,third-party`, `domain##selector`, dan pengecualian `@@`.
- **Penghitung.** Jumlah iklan yang diblokir tampil di ikon toolbar, di popup ("di halaman ini", "Total diblokir", "Aturan aktif"), dan di dashboard.
- **Pembaruan filter harian.** Daftar filter diperbarui otomatis setiap hari. Setiap file diverifikasi dengan SHA-256 dan hanya boleh berisi aturan blokir atau sembunyikan elemen, tidak pernah kode. Fitur ini bisa dimatikan.
- **Pengukur batas aturan.** MCU memperingatkan kalau jumlah aturan aktif melewati batas aman Chrome (30.000).

### 🗂️ Tab Manager

Mengganti halaman **New Tab** dengan dashboard untuk menyimpan dan menata tab. Struktur datanya **Ruang → Koleksi → Tab**.

<div align="center">
<img src="assets/screenshots/id/dashboard-dark.png" alt="Dashboard Tab Manager (tema gelap)" width="100%">
<sub>Dashboard di halaman New Tab: Ruang di kiri, Koleksi di tengah, Tab terbuka di kanan.</sub>
</div>

<br>

- **Ruang** untuk memisahkan konteks (mis. *Kerja* dan *Pribadi*). Setiap Ruang punya koleksi **"Disimpan"** sebagai kotak masuk.
- **Koleksi** bisa dibintangi, dilipat, diganti nama (klik dua kali), dipindah ke Ruang lain, dan dibersihkan dari tab ganda. Ada juga **Buka semua**, **Buka di jendela baru**, **Buka sebagai grup tab** (grup tab Chrome bernama), dan **Salin semua URL**.
- **Seret dan lepas.** Seret tab terbuka ke koleksi atau Ruang, ubah urutan kartu dan koleksi, atau jatuhkan link dari mana saja.
- **Panel "Tab terbuka".** Lihat semua tab di semua jendela, **Simpan sesi** sekaligus, simpan satu per satu, dan **Hapus duplikat**.
- **Hapus dengan aman.** Setiap penghapusan bisa dibatalkan lewat tombol **Urungkan**.

<div align="center">
<img src="assets/screenshots/id/palette.png" alt="Palet perintah Ctrl+K" width="100%">
<sub>Palet perintah (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> atau <kbd>/</kbd>): cari tab, koleksi, dan catatan, atau jalankan perintah.</sub>
</div>

<br>

- **Palet perintah.** Cari tab tersimpan, catatan, dan koleksi. Jalankan perintah seperti *Simpan sesi*, *Kunci browser*, *Hapus tab duplikat*, *Ganti tema*, *Ekspor/Impor data*, *Impor bookmark Chrome*, atau *Pindah ke ruang…*.
- **Pencarian dari address bar.** Ketik `tm` lalu spasi untuk mencari tab tersimpan langsung dari omnibox.
- **Popup.** Simpan tab aktif atau semua tab jendela ke koleksi pilihanmu (atau buat koleksi baru), dengan opsi **Tutup tab setelah disimpan**.
- **Cadangan dan impor.** Ekspor/impor **JSON** (pilih *Tambahkan* atau *Ganti semua*), impor file ekspor **Toby**, dan **impor bookmark Chrome** (setiap folder menjadi satu koleksi). Izin bookmark hanya diminta saat kamu mengklik tombol ini.
- **Panduan "Kerangka Tab Manager"** menjelaskan empat zona dashboard saat pertama kali dibuka.

<details>
<summary><b>Lihat dashboard dalam tema terang</b></summary>
<br>
<img src="assets/screenshots/id/dashboard-light.png" alt="Dashboard Tab Manager (tema terang)" width="100%">
</details>

### 📝 Catatan Tempel

Tempel catatan berwarna langsung di atas halaman web. Saat halaman itu dibuka lagi, catatanmu muncul di tempat yang sama.

<div align="center">
<img src="assets/screenshots/id/notes-page.png" alt="Catatan tempel di sebuah halaman web" width="80%">
<br><sub>Catatan bisa digeser, diubah ukurannya, disematkan, dan diberi warna.</sub>
</div>

<br>

- **Tiga cara membuat catatan:** tombol **Tempel catatan baru** di popup, klik kanan **"Tempel catatan di sini"** (teks yang sedang diseleksi langsung menjadi isi catatan), atau pintasan yang bisa kamu atur sendiri.
- **Bisa digeser dan diubah ukurannya**, dengan **7 warna**: Surya, Ion, Nova, Nebula, Langit, Bulan, Malam.
- **Sematkan di layar.** Catatan tetap terlihat walau halaman di-scroll.
- **Jadikan ikon.** Kecilkan catatan menjadi bulatan supaya tidak menutupi halaman.
- **Salin teks**, **Hapus** (bisa diurungkan), dan **tanggal edit terakhir** di bilah catatan.
- **Tersimpan per alamat halaman** dan tetap muncul di situs SPA (YouTube, Reddit, dll.) saat kamu berpindah halaman. Satu situs tidak bisa membaca catatan situs lain.

<div align="center">
<img src="assets/screenshots/id/notes-board.png" alt="Papan semua catatan di dashboard" width="100%">
<sub>Papan "Semua catatan": semua catatan dari semua halaman di satu tempat, lengkap dengan pencarian.</sub>
</div>

<br>

- **Papan semua catatan** dengan pencarian isi, judul, dan alamat, plus **Tampilkan di halamannya**.
- **Pengaturan:** warna catatan baru, huruf (Sans/Serif/Mono), ukuran teks, dan tampil atau tidaknya tanggal.
- **Cadangan:** ekspor **JSON** atau **CSV**, impor JSON (gabung atau ganti).

### 🌐 Terjemah & Ringkas

Terjemahan berkualitas tinggi dengan **Claude** (Anthropic), memakai **API key milikmu sendiri**. MCU tidak punya server perantara, jadi permintaan dikirim langsung dari browsermu ke Anthropic.

> [!IMPORTANT]
> **Tidak ada yang diterjemahkan otomatis.** Teks baru dikirim ke Anthropic **setelah kamu mengklik** tombol terjemah. Selama tidak diklik, tidak ada satu kata pun yang keluar dari browsermu. Deteksi bahasa dilakukan di perangkat.

<div align="center">
<img src="assets/screenshots/id/youtube.png" alt="Subtitle terjemahan di pemutar YouTube" width="80%">
<br><sub>Tombol "Terjemahkan subtitle" dan "Ringkas" di pojok video YouTube.</sub>
</div>

<br>

| Di mana | Apa yang bisa dilakukan |
|---|---|
| **YouTube** | **Terjemahkan subtitle**: terjemahan tampil langsung di pemutar. **Ringkas**: ringkasan video disimpan sebagai Catatan Tempel di halaman video. |
| **Artikel dan blog** | **Terjemahkan halaman ini**, lalu bolak-balik antara **Lihat asli** dan **Lihat terjemahan**. Link dan format tetap utuh. |
| **X (Twitter)** | Tombol **Terjemahkan** di bawah setiap post berbahasa asing. |
| **Reddit** | Tombol **Terjemahkan** per post dan per komentar (Reddit baru dan old.reddit.com). |
| **WhatsApp Web** | **Terjemahkan** setiap pesan masuk, dan tombol **Ubah ke Inggris** untuk mengubah pesan yang sedang kamu ketik. Pesan tidak pernah dikirim otomatis; kamu tetap yang menekan Enter. |

- **Bahasa tujuan:** bawaannya mengikuti bahasa browser (Inggris jika bahasa Chrome tidak ada di daftar), dan bisa diganti kapan saja: Indonesia, Inggris, Melayu, Jepang, Korea, Mandarin, Arab, Spanyol, Prancis, Jerman.
- **Batas biaya harian** (bawaan **US$0,50**). Saat tercapai, terjemahan berhenti sampai besok. Pemakaian hari ini terlihat di popup.
- **Cache terjemahan.** Video dan halaman yang pernah diterjemahkan dibuka lagi **gratis** dari cache lokal. Cache bisa dihapus kapan saja.
- **Daftar situs yang tidak diterjemahkan** untuk menyembunyikan tombol di situs tertentu.

**Cara mendapatkan API key:** buat akun di [console.anthropic.com](https://console.anthropic.com/), buat API key (`sk-ant-…`), lalu tempel di **Pengaturan → Terjemah & Ringkas**. Biaya dibayar langsung ke Anthropic sesuai pemakaianmu; MCU tidak mengambil apa pun.

### 📸 Screenshot

<div align="center">
<img src="assets/screenshots/id/shot-chooser.png" alt="Pilihan mode screenshot" width="80%">
<br><sub>Tiga mode: Pilih area, Layar terlihat, dan Halaman penuh.</sub>
</div>

<br>

- **Pilih area** (<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>): tarik kotak, lalu langsung coret, salin, atau unduh di halaman itu juga.
- **Layar terlihat**: ambil bagian yang sedang tampil.
- **Halaman penuh**: MCU menggulir halaman otomatis dan menyatukannya menjadi satu gambar (sampai 16.000 px). Header yang menempel disembunyikan supaya tidak berulang.
- Bisa dibuka dari klik kanan **"Screenshot…"**, pintasan keyboard, atau popup.

<div align="center">
<img src="assets/screenshots/id/shot-editor.png" alt="Editor screenshot" width="100%">
<sub>Editor: pena, panah, kotak, teks, stabilo, sensor (blur), dan potong.</sub>
</div>

<br>

- **Editor lengkap:** Pilih/geser (<kbd>V</kbd>), Pena (<kbd>P</kbd>), Panah (<kbd>A</kbd>), Kotak (<kbd>R</kbd>), Teks (<kbd>T</kbd>), Stabilo (<kbd>H</kbd>), **Sensor/blur** yang benar-benar memburamkan piksel (<kbd>B</kbd>), dan Potong (<kbd>C</kbd>).
- **Urungkan dan Ulangi** (<kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>), 6 warna, dan pengatur ketebalan.
- **Salin ke clipboard** atau **Unduh** sebagai **PNG** atau **JPG**.
- Hanya **5 screenshot terakhir** yang disimpan, dan semuanya di perangkatmu (IndexedDB). Tidak ada yang diunggah ke mana pun.

### 🖱️ Buka Klik Kanan

Banyak situs memblokir klik kanan, seleksi teks, atau salin. Modul ini **membukanya kembali**, langsung aktif di semua situs.

- Mengembalikan **klik kanan**, **seleksi teks**, dan **salin** (Ctrl+C).
- Sudah membawa **daftar pengecualian** untuk aplikasi web yang memang butuh klik kanan sendiri: Google Docs/Drive/Gmail, Figma, Canva, Notion, Miro, Office, VS Code web, Discord, WhatsApp Web, Telegram Web, Slack, YouTube, dan lainnya.
- Dari popup: **Matikan di situs ini** atau **Aktifkan di situs ini**. Daftar pengecualian bisa diedit atau dikembalikan ke bawaan.

### 🔐 Browser Lock

Kunci browsermu dengan password supaya orang lain tidak bisa melihat tab dan datamu saat kamu meninggalkan komputer.

<table>
<tr>
<td width="50%"><img src="assets/screenshots/id/lock.png" alt="Layar kunci"></td>
<td width="50%"><img src="assets/screenshots/id/lock-recovery.png" alt="Kode pemulihan"></td>
</tr>
<tr>
<td align="center"><sub>Layar kunci</sub></td>
<td align="center"><sub>Kode pemulihan, hanya ditampilkan sekali</sub></td>
</tr>
</table>

- **Selalu terkunci saat Chrome dibuka.**
- **Kunci kapan saja:** <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd>, tombol **Kunci sekarang** di popup, chip **Kunci** di dashboard, atau palet perintah.
- **Kunci otomatis** setelah tidak aktif (0 sampai 240 menit) dan **saat layar komputer dikunci**.
- **Tab tetap aman.** Saat terkunci, semua tab ditutup dan alamatnya diingat. Setelah dibuka, semua tab dikembalikan. Tab yang dibuka saat terkunci juga ditahan.
- **Kode pemulihan** jika lupa password, dan bisa dibuat ulang kapan saja.
- **Perlindungan tebak-tebakan:** setelah 5 percobaan salah, ada jeda yang terus berlipat (30 detik sampai 15 menit).
- **Password tidak pernah disimpan.** Yang disimpan hanya hash **PBKDF2-SHA256 (310.000 iterasi)** dengan salt acak. Kode pemulihan juga hanya disimpan hash-nya.
- Mematikan Browser Lock **membutuhkan password saat ini**.

### 🎨 Tampilan: Gaya, Tema, Animasi

MCU punya **dua gaya desain** lengkap yang bisa kamu ganti kapan saja. Perubahan langsung berlaku di semua halaman ekstensi.

<div align="center">
<img src="assets/screenshots/id/styles.png" alt="Perbandingan gaya Semesta dan Jalur" width="100%">
</div>

<br>

- **Gaya Semesta** (bawaan): nuansa luar angkasa dengan langit berbintang, nebula, orbit, dan animasi sambutan *"Welcome to My Chrome Universe"*. Warna aksen: Surya, Ion, Nova.
- **Gaya Jalur**: terinspirasi rambu penunjuk jalan, datar dan tegas, dengan tata letak sendiri (pintu geser di layar kunci, palet alat di header editor). Warna aksen: Sinyal, Rel, Rambu.
- **Tema:** Otomatis (mengikuti sistem), Terang ("langit fajar"), atau Gelap ("luar angkasa malam").
- **Tingkat animasi:** Penuh, Seimbang, atau Minim. Pilihan Minim otomatis dipakai jika sistemmu meminta gerak dikurangi (*reduced motion*).
- **Font dibundel di dalam ekstensi** (Plus Jakarta Sans, Unbounded, JetBrains Mono), jadi tidak ada permintaan ke Google Fonts atau CDN mana pun.

<details>
<summary><b>Lihat halaman Pengaturan dan gaya Jalur lainnya</b></summary>
<br>
<img src="assets/screenshots/id/settings.png" alt="Halaman Pengaturan" width="100%">
<br><br>
<img src="assets/screenshots/id/jalur-lock.png" alt="Layar kunci gaya Jalur" width="100%">
<br><br>
<img src="assets/screenshots/id/jalur-editor.png" alt="Editor screenshot gaya Jalur" width="100%">
</details>

Semua pengaturan ada di satu halaman (**Pengaturan**, ikon ⚙️ di popup), lengkap dengan pencarian dan indikator **Tersimpan**.

---

## ⌨️ Pintasan keyboard

| Pintasan | Aksi |
|---|---|
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> | Kunci browser sekarang |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> | Simpan semua tab di jendela ini sebagai koleksi |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> | Simpan tab aktif ke koleksi "Disimpan" |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | Screenshot area |
| *(atur sendiri)* | Tempel catatan baru di halaman ini |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> atau <kbd>/</kbd> | Palet perintah (di dashboard) |
| `tm` + <kbd>Spasi</kbd> | Cari tab tersimpan dari address bar |

Semua pintasan bisa diubah di `chrome://extensions/shortcuts`.

**Menu klik kanan:** *Blokir elemen…* · *Tab Manager* (Simpan tab ini, Simpan semua tab, Buka Tab Manager) · *Tempel catatan di sini* · *Screenshot…*

---

## 🔏 Privasi adalah fondasinya

### Di mana datamu disimpan

Semuanya ada **di dalam profil Chrome-mu sendiri**:

| Data | Tempat |
|---|---|
| Tab tersimpan, catatan, pengaturan, filter pribadi, cache terjemahan | `chrome.storage.local` |
| Status terkunci, tab yang sedang ditahan | `chrome.storage.session` (hilang saat Chrome ditutup) |
| 5 screenshot terakhir | IndexedDB milik ekstensi |
| Password Browser Lock | **Tidak disimpan**, hanya hash PBKDF2 |
| API key Claude | **Dienkripsi** (AES-GCM) dengan kunci yang dibuka oleh password Browser Lock; hanya bisa dibaca saat browser tidak terkunci |

MCU **tidak memakai** `chrome.storage.sync`, jadi datamu juga tidak ikut tersinkron ke akun Google. Untuk memindahkan data ke komputer lain, pakai fitur **Ekspor** di Tab Manager dan Catatan Tempel.

### Ke mana saja MCU terhubung

Hanya dua tujuan, dan tidak ada yang lain:

| Tujuan | Kapan | Apa yang dikirim |
|---|---|---|
| **Feed filter iklan** (`mahalbangetid-beep.github.io/ad-blocker-filters`) | Sekali sehari, atau saat kamu klik **Perbarui sekarang**. Bisa dimatikan. | **Tidak ada data pribadi.** Hanya permintaan GET untuk mengunduh daftar filter terbaru. |
| **API Anthropic** (`api.anthropic.com`) | **Hanya saat kamu mengklik** tombol terjemah atau ringkas, dan hanya jika kamu sudah mengisi API key. | Teks yang ingin kamu terjemahkan atau ringkas, bersama API key milikmu. |

Tidak ada analitik, telemetri, laporan error, iklan, atau kode dari luar. Ikon situs diambil dari cache favicon lokal Chrome.

### Izin yang diminta, dan alasannya

| Izin | Untuk apa |
|---|---|
| `declarativeNetRequest` | Memblokir iklan dan pelacak dengan mesin bawaan Chrome |
| `storage`, `unlimitedStorage` | Menyimpan data secara lokal (daftar filter dan catatan bisa besar) |
| `tabs`, `tabGroups` | Menyimpan, membuka, dan mengelompokkan tab; menutup tab saat browser dikunci |
| `scripting` | Menampilkan catatan, pemilih elemen, alat screenshot, dan tombol terjemah di halaman |
| `webNavigation` | Memunculkan ulang catatan saat kamu berpindah halaman di situs SPA |
| `webRequest` | Dideklarasikan di manifest. Kode saat ini tidak memakainya; pemblokiran dilakukan oleh `declarativeNetRequest` |
| `contextMenus` | Menu klik kanan |
| `alarms` | Jadwal pembaruan filter harian |
| `idle` | Kunci otomatis saat tidak aktif atau saat layar komputer dikunci |
| `favicon` | Menampilkan ikon situs dari cache lokal Chrome |
| `<all_urls>` | Memblokir iklan, menempel catatan, dan menampilkan tombol terjemah di situs mana pun |
| `bookmarks` *(opsional)* | Hanya diminta saat kamu mengklik **Impor bookmark Chrome** |

---

## ⚠️ Batasan yang perlu kamu tahu

Kami lebih suka jujur daripada menjanjikan berlebihan:

- **Browser Lock mengunci browser, bukan komputer.** Kunci ini mencegah orang lain memakai browsermu secara langsung, tetapi orang yang paham teknis masih bisa mematikan ekstensi, memakai profil Chrome lain, atau membaca file Chrome sendiri di disk (riwayat, cookie, password tersimpan). Untuk perlindungan sungguhan, [kunci juga komputernya](#%EF%B8%8F-kunci-komputernya-bukan-hanya-browsernya). Jendela Incognito hanya ikut terkunci jika MCU diizinkan di Incognito.
- **API key Claude dienkripsi dengan password Browser Lock** dan hanya bisa dibaca saat browser tidak terkunci. Jika Browser Lock dimatikan, key kembali disimpan tanpa enkripsi dan Pengaturan menampilkan peringatan. Jika password di-reset dengan kode pemulihan, key tetap bisa dibaca.
- **Ad Blocker bukan uBlock Origin.** Karena batasan Manifest V3, sebagian sintaks filter tingkat lanjut tidak didukung; filter seperti itu dilewati dan jumlahnya ditampilkan. Pemblokiran iklan YouTube bergantung pada format pemutar YouTube saat ini dan bisa berhenti bekerja jika YouTube mengubahnya.
- **Tombol terjemah di X, Reddit, dan WhatsApp Web** bergantung pada struktur halaman situs tersebut. Jika situsnya berubah, tombolnya bisa hilang sampai MCU diperbarui. Terjemahan YouTube hanya untuk `www.youtube.com` (bukan Shorts, embed, atau m.youtube.com).
- **Tidak ada sinkronisasi antarperangkat** (memang disengaja). Gunakan ekspor/impor untuk memindahkan data.
- **Menghapus ekstensi menghapus semua datanya.** Ekspor dulu tab dan catatanmu sebelum uninstall.

### 🛡️ Kunci komputernya, bukan hanya browsernya

Browser Lock menjaga browsermu dari orang lain. Untuk melindungi **semua** yang disimpan Chrome (riwayat, password tersimpan, cookie, dan data MCU) dari orang yang bisa mengakses file di komputermu, lindungi komputernya:

1. **Pakai password untuk akun komputer**, dan jangan berbagi akun. Buat akun terpisah (atau akun tamu) untuk orang lain yang memakai komputer itu.
2. **Nyalakan kunci layar otomatis** setelah beberapa menit tidak dipakai, dan kunci layar saat meninggalkan komputer (<kbd>Super</kbd>+<kbd>L</kbd> di Linux dan Windows, <kbd>Ctrl</kbd>+<kbd>⌘</kbd>+<kbd>Q</kbd> di macOS). Pengaturan MCU "Kunci saat layar komputer dikunci" lalu ikut mengunci browser di saat yang sama.
3. **Enkripsi disk**, supaya laptop yang dicuri atau hardisk yang dicabut tidak membocorkan apa pun:
   - **Windows:** BitLocker atau Device Encryption (Settings → Privacy & security → Device encryption).
   - **macOS:** FileVault (System Settings → Privacy & Security → FileVault).
   - **Linux:** pilih *Encrypt the new installation* (LUKS) saat instal. Di sistem yang sudah terpasang, caranya backup lalu instal ulang, atau folder home terenkripsi.
4. **Simpan kode pemulihan di luar komputer**, misalnya di kertas atau di pengelola password di HP.

---

## ❓ FAQ

<details>
<summary><b>Apakah MCU benar-benar gratis?</b></summary>
<br>
Ya. MCU gratis, open source (GPLv3), tanpa iklan, dan tanpa versi berbayar. Satu-satunya biaya yang mungkin muncul adalah pemakaian API Claude jika kamu memakai fitur terjemah, dan itu dibayar langsung ke Anthropic dari akunmu sendiri.
</details>

<details>
<summary><b>Apakah saya harus memakai semua modul?</b></summary>
<br>
Tidak. Matikan modul yang tidak kamu perlukan dari popup. Satu pengecualian: Browser Lock meminta password dibuat saat instalasi pertama. Setelah itu kamu bisa mematikannya (dengan memasukkan password tersebut).
</details>

<details>
<summary><b>Saya lupa password dan kode pemulihan. Bagaimana?</b></summary>
<br>
Tanpa keduanya, MCU tidak bisa dibuka. Yang bisa dilakukan hanyalah menghapus lalu memasang ulang ekstensi, dan <b>semua data MCU akan hilang</b>. Karena itu simpan kode pemulihan di tempat aman dan rutin ekspor data penting.
</details>

<details>
<summary><b>Kenapa New Tab saya berubah?</b></summary>
<br>
Tab Manager menggantikan halaman New Tab dengan dashboard. Ini bagian dari cara kerja modul Tab Manager.
</details>

<details>
<summary><b>Kenapa harus pakai API key sendiri untuk terjemahan?</b></summary>
<br>
Supaya tidak ada server perantara yang ikut melihat teksmu. Dengan key milikmu sendiri, teks dikirim langsung dari browser ke Anthropic, dan hanya saat kamu mengklik.
</details>

<details>
<summary><b>Apakah bisa di Edge, Brave, atau Opera?</b></summary>
<br>
MCU dibuat dan diuji di Google Chrome. Browser berbasis Chromium versi 121+ umumnya bisa memuat ekstensi ini dengan cara yang sama (Load unpacked), tetapi belum diuji secara resmi.
</details>

<details>
<summary><b>Bagaimana cara memperbarui MCU?</b></summary>
<br>
Jika memasang lewat ZIP: unduh rilis terbaru, ganti isi folder lama dengan yang baru (folder dan lokasinya tetap sama), lalu klik ↻ di <code>chrome://extensions</code>. Datamu tetap aman selama ekstensi tidak dihapus. Jika memakai Git: <code>git pull</code> lalu ↻.
</details>

---

## 🛠️ Untuk pengembang

MCU ditulis dengan **JavaScript murni (ES modules), HTML, dan CSS**, tanpa framework, bundler, atau langkah build. Folder root repo adalah folder ekstensinya.

```
my-chrome-universe/
├── manifest.json          # Manifest V3
├── background.js          # Service worker: memuat background tiap modul
├── popup.* · options.*    # Popup dan halaman Pengaturan
├── core/                  # Daftar modul, gerbang kunci, menu klik kanan, utilitas bersama
├── ui/                    # Token desain, gaya Semesta/Jalur, ikon, animasi, font
├── modules/
│   ├── adblock/           # Ad Blocker: aturan DNR, filter kosmetik, pemilih elemen, YouTube
│   ├── tabs/              # Tab Manager dan dashboard New Tab
│   ├── notes/             # Catatan Tempel
│   ├── translate/         # Terjemah & Ringkas
│   ├── shot/              # Screenshot dan editor
│   ├── unlock/            # Buka Klik Kanan
│   └── lock/              # Browser Lock
└── tools/shots/           # Uji tangkapan layar (Playwright)
```

**Self-check** (Node.js 20+, tanpa dependensi):

```bash
for f in $(git ls-files '*.check.mjs'); do node "$f" || echo "GAGAL: $f"; done
```

**Uji tampilan** dengan Playwright (membandingkan piksel dengan baseline gaya Semesta):

```bash
npm --prefix tools/shots install
npx --prefix tools/shots playwright install chromium
npm --prefix tools/shots test
```

**Membuat ZIP rilis** (folder `tools/`, `docs/`, dan `assets/` otomatis dikecualikan lewat `.gitattributes`):

```bash
git archive --format=zip --prefix=my-chrome-universe/ -o my-chrome-universe.zip HEAD
```

### Terjemahan

Teks antarmuka ada di `tools/i18n/*.json` (setiap kunci punya teks `en` dan `id`; `{1}` menandai sisipan). Setelah mengubahnya:

```bash
node tools/i18n/build.mjs        # menulis _locales/en dan _locales/id
node tools/i18n/i18n.check.mjs   # semua kunci ada, tidak ada teks yang belum diterjemahkan di kode
```

### Kontribusi

Laporan bug dan pull request sangat diterima. Sebelum mengirim PR:

1. Jaga prinsip privasi: **tidak ada** telemetri, akun, kode dari luar, atau permintaan jaringan baru tanpa alasan yang jelas dan terdokumentasi di README ini.
2. Jalankan self-check di atas.
3. Untuk perubahan tampilan, sertakan screenshot sebelum dan sesudah.

---

## 📜 Lisensi dan kredit

My Chrome Universe dirilis di bawah lisensi **[GNU General Public License v3.0](LICENSE.txt)**.

Terima kasih kepada para pengelola daftar filter yang menjadi dasar Ad Blocker:
[EasyList & EasyPrivacy](https://easylist.to/) (GPLv3 / CC BY-SA 3.0) ·
[uBlock Origin uAssets](https://github.com/uBlockOrigin/uAssets) (GPLv3) ·
[AdGuard Filters](https://github.com/AdguardTeam/AdguardFilters) (GPLv3) ·
[ABP Anti-Circumvention](https://github.com/abp-filters/abp-filters-anti-cv) (CC BY-SA 3.0) ·
ABPindo dan AdBlockID ·
Fanboy Annoyance & Cookie Notices ·
NoCoin.
Daftar lengkap sumber dan lisensinya ada di **Pengaturan → Ad Blocker → Cara kerja dan sumber filter**.

Font: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), [Unbounded](https://github.com/googlefonts/unbounded), dan [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), semuanya di bawah [SIL Open Font License](ui/fonts/OFL.txt).

<div align="center">
<br>
<sub>Dibuat dengan 🪐 untuk browsing yang tenang, rapi, dan pribadi.</sub>
</div>
