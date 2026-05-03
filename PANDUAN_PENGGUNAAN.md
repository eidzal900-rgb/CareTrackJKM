# Panduan Penggunaan Sistem CareTrack

Sistem pengurusan rumah penjagaan (care home) untuk pemantauan klien, pekerja, jadual penjagaan dan peranti amaran fizikal.

---

## 1. Gambaran Keseluruhan Sistem

CareTrack terdiri daripada **tiga komponen** yang berkongsi satu pangkalan data:

| Komponen | Pengguna | Akses |
|---|---|---|
| **Web (Care Monitor)** | Pentadbir & Penyelia | Pelayar web di komputer/tablet |
| **Mobile (Expo)** | Pekerja & Penyelia | Telefon Android/iOS |
| **Peranti ESP8266** | Pasif (auto) | Buzzer fizikal di rumah penjagaan |

Semua data — pekerja, klien, log penjagaan, laporan, pengumuman, status peranti — disimpan di satu PostgreSQL yang sama dan dikongsi secara serta-merta antara web dan mobile.

---

## 2. Peranan & Hak Akses

| Peranan | Boleh Buat |
|---|---|
| **Super Admin** (`admin`) | Lihat semua institusi, cipta/padam institusi, urus semua pekerja & klien |
| **Pentadbir Institusi** | Lihat & urus hanya institusi sendiri (1 pentadbir per institusi) |
| **Penyelia (Supervisor)** | Sama seperti pentadbir tetapi pada peringkat operasi |
| **Jururawat (Nurse)** | Akses tugasan perubatan & MAR |
| **Pekerja (Worker)** | Log tugas ADL, hantar laporan, terima pengumuman |

---

## 3. Pendaftaran Institusi & Pentadbir

### 3.1 Cipta Institusi (Super Admin sahaja)
1. Log masuk web sebagai `admin` / `1111`.
2. Pergi ke **Institusi** (`/admin/institusi`).
3. Klik **+ Tambah Institusi**, masukkan nama (contoh: *Rumah Seri Kenangan Cheras*).
4. Sistem auto-jana **Kod Institusi** (contoh: `rumah-seri-kenangan-cheras`).
5. Salin pautan pendaftaran untuk dikongsi.

### 3.2 Daftar Pentadbir untuk Institusi
1. Buka halaman log masuk web.
2. Klik pautan **"Daftar pentadbir"**.
3. Masukkan:
   - **Kod Institusi** (dapat dari super admin)
   - **Nama pengguna** pilihan anda
   - **Kata laluan** (minimum 6 aksara)
4. Klik **Daftar**. Anda akan terus log masuk dan hanya nampak data institusi anda sahaja.

> **Nota:** Setiap institusi hanya boleh ada **satu** pentadbir. Untuk tukar pentadbir, super admin perlu padam akaun lama dahulu.

---

## 4. Pengurusan Pekerja

### 4.1 Daftar Pekerja Baharu
1. Pentadbir → **Pekerja** (`/admin/workers`).
2. Klik **+ Tambah Pekerja**.
3. Isi: nama, IC, peranan (Pekerja / Jururawat / Penyelia), nombor telefon.
4. Sistem akan jana **kod pendaftaran** untuk pekerja guna di mobile.

### 4.2 Pekerja Log Masuk Mobile
1. Pekerja muat turun aplikasi CareTrack.
2. Buka aplikasi → masukkan **kod pendaftaran** atau **username/password** yang diberi pentadbir.
3. Aplikasi akan minta kebenaran notifikasi (push notifications).

### 4.3 Aktif/Nyahaktif Pekerja
- Toggle status di senarai pekerja. Pekerja nyahaktif tidak boleh log masuk tetapi sejarah log mereka kekal.

---

## 5. Pengurusan Klien

### 5.1 Daftar Klien
**Pentadbir → Klien** (`/admin/clients`) → **+ Tambah Klien**

Isi maklumat:
- Nama penuh, No. IC
- Nombor bilik
- Diagnosis / nota perubatan
- Tarikh masuk

### 5.2 Konfigurasi Jadual Klien
Buka detail klien (`/admin/clients/:id`):

**a) Jadual ADL (Activities of Daily Living)**
- Mandi, makan, riadah, tukar lampin — masa standard auto-dijana.

**b) Jadual A2PI (Setiap 2 Jam)**
- Pemeriksaan posisi/keadaan setiap 2 jam.

**c) MAR (Medication Administration Record)**
- Pilih kekerapan ubat (1x/2x/3x sehari atau khas).

**d) Tugas Khas (Custom Tasks)**
- Klik **+ Tugas Khas** untuk tambah tugas tidak standard:
  - Contoh: *"Suntikan insulin 2:00 PM oleh jururawat sahaja"*
  - Boleh tetapkan: masa, peranan yang dibenarkan, atau pekerja spesifik.

---

## 6. Pekerja Menggunakan Mobile

### 6.1 Skrin Utama (Senarai Tugas)
- Senarai tugas hari ini, disusun mengikut masa.
- Setiap tugas papar: klien, jenis tugas, masa, status (Belum / Selesai / Terlepas).

### 6.2 Tandakan Tugas Selesai
1. Tap tugas dalam senarai.
2. Pilih **Selesai** atau **Terlepas**.
3. Tambah nota (opsional) — contoh: *"Klien menolak makan, hanya minum air"*.
4. Tap **Hantar**. Log akan terus muncul di dashboard pentadbir.

### 6.3 Hantar Laporan / Aduan
**Tab Laporan** (`/report`):
- Pilih jenis: **Laporan Insiden** atau **Aduan**.
- Pautkan kepada klien (opsional).
- Tulis penerangan, hantar.
- Status akan kemas kini bila pentadbir balas.

### 6.4 Lihat Pengumuman
**Tab Pengumuman** — semua pengumuman dari pentadbir dipapar di sini. Anda akan dapat push notification untuk pengumuman baharu.

---

## 7. Pengumuman (Announcements)

**Pentadbir → Dashboard → Bahagian Pengumuman**:
1. Klik **+ Pengumuman Baharu**.
2. Pilih **sasaran**:
   - Semua kakitangan
   - Syif semasa sahaja
   - Jururawat sahaja
   - Pekerja sahaja
3. Tulis tajuk + mesej.
4. Hantar — semua sasaran terima push notification serta-merta.

---

## 8. Peranti ESP8266 (Buzzer Fizikal)

### 8.1 Kawalan dari Web/Mobile
**Pentadbir → Peranti** (`/admin/peranti`):

| Butang | Fungsi |
|---|---|
| **Bunyikan (Ring)** | Aktifkan buzzer di rumah penjagaan |
| **Senyapkan (Silence)** | Hentikan buzzer serta-merta |
| **Reset** | Pulihkan peranti ke keadaan asal |

### 8.2 Tetapan Buzzer
- **Frekuensi:** Hz nada buzzer (cth: 2000 Hz)
- **Corak:** Berterusan / SOS / Double-beep
- **Pin GPIO:** Tetapan perkakasan (untuk teknisi)

### 8.3 Butang Fizikal di Peranti
- **Tekan pendek:** Akui (silence) amaran berkenaan.
- **Tekan panjang:** Bunyikan amaran kepada pentadbir (panggilan kecemasan).

### 8.4 Status Peranti
Dashboard papar status sambungan WiFi peranti secara real-time. Peranti auto-fail-over ke WiFi backup jika utama putus.

---

## 9. Log Penjagaan & Laporan

### 9.1 Log Penjagaan (`/admin/logs`)
- Semua aktiviti yang dilog oleh pekerja.
- Tapis ikut: tarikh, klien, pekerja, jenis tugas, status.
- Eksport ke CSV (jika diaktifkan).

### 9.2 Laporan Pekerja (`/admin/reports`)
- Senarai laporan insiden & aduan dari pekerja.
- Klik untuk balas, tandakan **Selesai** apabila isu diselesaikan.

### 9.3 Laporan Himpunan (`/admin/laporan-himpunan`)
- Statistik agregat: bilangan tugas selesai vs terlepas, prestasi pekerja, trend mingguan/bulanan.

---

## 10. Aliran Kerja Harian (Contoh)

**Pagi (7:00 AM)**
1. Pekerja log masuk mobile → lihat senarai tugas hari ini.
2. Pentadbir hantar pengumuman: *"Mesyuarat 10:00 AM di bilik staf"*.

**Sepanjang hari**
3. Pekerja log setiap tugas (mandi, makan, ubat) sebaik selesai.
4. Pekerja jumpa klien jatuh → hantar **Laporan Insiden** dengan gambar.
5. Buzzer berbunyi (jadual ubat 2:00 PM) — pekerja akui di peranti fizikal atau mobile.

**Petang (5:00 PM)**
6. Pentadbir semak dashboard: 18 pekerja online, 3 tugas terlepas, 1 laporan baru.
7. Pentadbir balas laporan, tandakan selesai.

**Malam**
8. Penyelia syif malam terima pengumuman bertukar syif.

---

## 11. Penyelesaian Masalah

| Masalah | Penyelesaian |
|---|---|
| Pekerja tak boleh log masuk mobile | Semak status pekerja **Aktif** di web; pastikan kata laluan betul |
| Tidak terima push notification | Buka aplikasi sekali, beri kebenaran notifikasi di tetapan telefon |
| Buzzer tidak berbunyi | Semak status peranti di dashboard; pastikan WiFi rumah penjagaan online |
| Pentadbir nampak data institusi lain | Hanya super admin nampak semua; pentadbir biasa terhad pada institusi sendiri |
| Lupa kata laluan pentadbir | Hubungi super admin untuk reset (atau cipta semula akaun) |
| "Institusi ini sudah ada pentadbir" semasa daftar | Setiap institusi hadkan 1 pentadbir — minta super admin padam yang lama |

---

## 12. Soalan Lazim (FAQ)

**S: Adakah data web dan mobile sama?**
J: Ya. Kedua-duanya guna satu pangkalan data yang sama. Apa yang dilog di mobile, terus muncul di web (dan sebaliknya).

**S: Berapa banyak pekerja boleh didaftar dalam satu institusi?**
J: Tiada had. Anda boleh daftar seramai mana yang perlu.

**S: Boleh satu pekerja kerja di banyak institusi?**
J: Tidak. Setiap pekerja terikat pada satu institusi sahaja.

**S: Bagaimana jika WiFi terputus?**
J: Aplikasi mobile akan papar "Offline". Tugas yang dilog akan diselaraskan apabila sambungan pulih. Peranti ESP8266 akan auto-cuba sambung ke WiFi backup.

**S: Adakah data sulit klien selamat?**
J: Ya. Akses dilindungi dengan kata laluan dan setiap pentadbir hanya nampak data institusi mereka. Pengasingan data dikuatkuasakan di pelayan.

---

## 13. Hubungi Sokongan

Jika ada masalah teknikal atau cadangan penambahbaikan, hubungi pentadbir sistem atau super admin institusi anda.

*Versi dokumen: 1.0 — Mei 2026*
