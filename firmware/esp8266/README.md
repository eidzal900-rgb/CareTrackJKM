# CareTrack ESP8266 Firmware

Firmware untuk peranti loceng penjaga (NodeMCU / Wemos D1 Mini) yang berkomunikasi dengan pelayan CareTrack melalui HTTPS.

## Fungsi

- Butang fizikal → menghantar `POST /api/device/control/ring` → push notifikasi ke semua admin + buzzer berbunyi.
- Polling `GET /api/device/sync` setiap beberapa saat untuk dapatkan tetapan terkini (frekuensi, corak loceng, pin GPIO) dan status loceng (`buzzer: true/false`).
- Bila admin tekan **Acknowledge / Reset** dalam app, server set `buzzer=false`, firmware diam.
- LED dalaman: kelip = tiada Wi-Fi, malap = idle online, terang = loceng aktif.

## Perkakasan

| Komponen | Nilai cadangan | Catatan |
|---|---|---|
| Modul | NodeMCU ESP-12E atau Wemos D1 Mini | 80 MHz, 4 MB flash |
| Buzzer | Pasif 3-5 V (atau aktif) | GPIO5 / D1 (default) |
| Butang | Momentari, satu hujung ke GND | GPIO0 / D3 (default) — guna `INPUT_PULLUP` |
| Bekalan | 5 V USB | |

> Pin boleh diubah dari menu **Lagi → Peranti & Loceng** dalam app admin (firmware akan terima dari `/api/device/sync`).

## Cara flash (Arduino IDE 2.x)

1. **Pasang ESP8266 board package**
   - Buka *Preferences*, masukkan URL berikut dalam *Additional boards manager URLs*:
     ```
     https://arduino.esp8266.com/stable/package_esp8266com_index.json
     ```
   - *Boards Manager* → cari "esp8266" → install (versi 3.1.x ke atas).
2. **Pilih board:** *Tools → Board → ESP8266 Boards → NodeMCU 1.0 (ESP-12E Module)*.
3. **Pasang library:** *Tools → Manage Libraries* → cari & install **ArduinoJson** versi 7.x.
4. **Konfigurasi:** Edit `caretrack_device/config.h` dan isi:
   - `WIFI_SSID`, `WIFI_PASSWORD`
   - `API_HOST` — domain pelayan CareTrack tanpa `https://` (cth. `caretrack-prod.replit.app`)
5. **Pilih port USB**, klik **Upload**.
6. Buka *Serial Monitor* @ **115200 baud** untuk lihat log sambungan.

## Verifikasi

- Selepas boot, log Serial sepatutnya menunjukkan `[wifi] OK, IP=...` dalam 10 saat.
- Setiap `pollIntervalMs` (default 3 s), satu permintaan `/api/device/sync` dihantar — admin akan nampak **"Terakhir dilihat"** dikemaskini di skrin *Peranti & Loceng*.
- Tekan butang fizikal → semua admin yang log masuk patut dapat push notifikasi *"Loceng penjaga ditekan"*.
- Buka skrin admin → tekan **Acknowledge** → buzzer akan diam dalam masa polling seterusnya.

## API yang diguna

| Method | Path | Catatan |
|---|---|---|
| `GET` | `/api/device/sync` | Kembalikan `{control, settings}` & kemaskini `lastSeenAt` |
| `POST` | `/api/device/control/ring` | Cetuskan loceng + push ke admin |

`/api/device/control/reset` & `/ack` adalah admin-only, hanya dipanggil dari app — firmware tidak perlu memanggilnya sendiri (ia akan tahu untuk berhenti apabila polling seterusnya menunjukkan `buzzer=false`).

## Kerosakan biasa

| Gejala | Penyelesaian |
|---|---|
| LED kelip tak henti | Wi-Fi salah; semak SSID/password dalam `config.h` |
| `[http] ... gagal: connection refused` | Salah `API_HOST`, atau pelayan tidak berjalan |
| Butang dilepaskan tetapi loceng tak berbunyi | Polling sahaja yang tahu status; tunggu `pollIntervalMs` (atau kurangkan dalam app) |
| Buzzer aktif tapi tiada bunyi | Untuk **buzzer aktif**, gantikan `tone()` dengan `digitalWrite(HIGH)` — atau guna pin yang sokong PWM |
