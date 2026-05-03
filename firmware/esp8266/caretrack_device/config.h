// -----------------------------------------------------------------------------
//  config.h — Tetapan peribadi peranti CareTrack ESP8266
//  Salin fail ini, isi WIFI_SSID/WIFI_PASSWORD/API_HOST anda, dan flash.
//  JANGAN commit kelayakan sebenar ke repository awam.
// -----------------------------------------------------------------------------
#pragma once

// --- Wi-Fi ----
#define WIFI_SSID      "NamaWifiAnda"
#define WIFI_PASSWORD  "KataLaluanWifi"

// --- Pelayan CareTrack (tanpa "https://", tanpa "/api") ----
// Contoh: "caretrack.replit.app"  atau  "your-app-xxxx.replit.app"
// Boleh dapat dari $REPLIT_DOMAINS pada deployment anda.
#define API_HOST       "your-app.replit.app"
