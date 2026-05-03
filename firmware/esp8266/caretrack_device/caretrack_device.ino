// =============================================================================
//  CareTrack ESP8266 Firmware
//  -----------------------------------------------------------------------------
//  Sambungan ke pelayan CareTrack:
//    GET  /api/device/sync              -> { control:{buzzer,ack}, settings:{...} }
//    POST /api/device/control/ring      -> dihantar bila butang loceng ditekan
//
//  Tingkah laku:
//    - Sambung Wi-Fi guna kelayakan dalam config.h
//    - Setiap `pollIntervalMs` ms, panggil /api/device/sync untuk dapatkan
//      tetapan terkini + status loceng (buzzer on/off).
//    - Bila admin ack/reset di app, server set buzzer=false; firmware berhenti.
//    - Butang fizikal (default GPIO0 / D3) menghantar /control/ring → push
//      notifikasi ke semua admin + buzzer berbunyi sehingga di-ack.
//    - LED dalaman (LED_BUILTIN) menunjukkan status sambungan (kelip = offline,
//      malap = online idle, terang = buzzer aktif).
//
//  Perkakasan dicadangkan:
//    - NodeMCU ESP8266 (ESP-12E) atau Wemos D1 Mini
//    - Buzzer aktif/pasif pada GPIO yang ditetapkan (default GPIO5 / D1)
//    - Butang momentari ke GND pada GPIO yang ditetapkan (default GPIO0 / D3)
//    - Bekalan 5V USB
//
//  Perpustakaan diperlukan (Arduino Library Manager):
//    - ESP8266WiFi          (terbina dengan ESP8266 board package)
//    - ESP8266HTTPClient    (terbina)
//    - WiFiClientSecureBearSSL (terbina)
//    - ArduinoJson 7.x      (Benoit Blanchon)
//
//  Board package URL (Arduino IDE → Preferences):
//    https://arduino.esp8266.com/stable/package_esp8266com_index.json
//
//  Tetapan papan: "NodeMCU 1.0 (ESP-12E Module)", Flash 4MB, CPU 80MHz.
// =============================================================================

#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecureBearSSL.h>
#include <ArduinoJson.h>
#include "config.h"

// ----- Default device config (boleh diubah dari admin app) -------------------
struct DeviceCfg {
  uint8_t  buzzerPin       = 5;        // D1
  uint8_t  buttonPin       = 0;        // D3 (FLASH button on NodeMCU)
  uint16_t buzzerFrequency = 2000;     // Hz (untuk buzzer pasif)
  uint16_t beepOnMs        = 200;
  uint16_t beepOffMs       = 200;
  uint32_t pollIntervalMs  = 3000;
  bool     enabled         = true;
  char     pattern[16]     = "continuous"; // continuous | double | sos
};

DeviceCfg cfg;

// ----- Runtime state ---------------------------------------------------------
bool      buzzerActive       = false;   // server kata bunyikan loceng
bool      buzzerStateOn      = false;   // toggle pin semasa
uint32_t  nextBeepToggleAt   = 0;
uint32_t  nextPollAt         = 0;
uint32_t  lastButtonChangeAt = 0;
int       lastButtonReading  = HIGH;
int       buttonStable       = HIGH;
uint8_t   patternStep        = 0;
uint32_t  ledNextBlinkAt     = 0;
bool      ledOn              = false;

// SOS pattern: 3 pendek, 3 panjang, 3 pendek (dot=200ms, dash=600ms, gap=200ms)
const uint16_t SOS_DURATIONS[] = {
  200,200, 200,200, 200,600,    // S
  600,200, 600,200, 600,600,    // O
  200,200, 200,200, 200,1200    // S + jeda panjang
};
const uint8_t SOS_LEN = sizeof(SOS_DURATIONS)/sizeof(SOS_DURATIONS[0]);

// =============================================================================
// Helper: HTTPS GET / POST yang bersih, dengan timeout
// =============================================================================
static bool httpJsonRequest(const char* method, const String& path,
                            const char* postBody, String& outBody) {
  std::unique_ptr<BearSSL::WiFiClientSecure> client(new BearSSL::WiFiClientSecure);
  client->setInsecure();              // CareTrack guna sijil sah; tiada PSK
  client->setBufferSizes(1024, 1024); // jimatkan RAM

  HTTPClient https;
  https.setTimeout(8000);
  https.setReuse(false);

  String url = String("https://") + API_HOST + path;
  if (!https.begin(*client, url)) {
    Serial.println(F("[http] begin() gagal"));
    return false;
  }
  https.addHeader("User-Agent", "CareTrack-ESP8266/1.0");
  if (postBody) https.addHeader("Content-Type", "application/json");

  int code = (strcmp(method, "POST") == 0)
               ? https.POST((uint8_t*)postBody, strlen(postBody))
               : https.GET();

  if (code <= 0) {
    Serial.printf("[http] %s %s gagal: %s\n", method, path.c_str(),
                  https.errorToString(code).c_str());
    https.end();
    return false;
  }
  outBody = https.getString();
  https.end();
  if (code < 200 || code >= 300) {
    Serial.printf("[http] %s %s -> HTTP %d: %s\n", method, path.c_str(),
                  code, outBody.c_str());
    return false;
  }
  return true;
}

// =============================================================================
// Sambungan Wi-Fi
// =============================================================================
static void wifiConnect() {
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.hostname("caretrack-esp8266");
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("[wifi] menyambung ke \"%s\"", WIFI_SSID);
  uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 30000) {
    delay(500); Serial.print(".");
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print(F("[wifi] OK, IP="));
    Serial.println(WiFi.localIP());
  } else {
    Serial.println(F("[wifi] gagal — akan cuba semula"));
  }
}

// =============================================================================
// Buzzer control (pattern engine, non-blocking)
// =============================================================================
static void buzzerOff() {
  noTone(cfg.buzzerPin);
  digitalWrite(cfg.buzzerPin, LOW);
  buzzerStateOn = false;
}
static void buzzerOn() {
  // tone() berfungsi untuk buzzer pasif. Untuk buzzer aktif, paksa HIGH sahaja.
  tone(cfg.buzzerPin, cfg.buzzerFrequency);
  buzzerStateOn = true;
}

static void runBuzzerPattern() {
  if (!buzzerActive || !cfg.enabled) {
    if (buzzerStateOn) buzzerOff();
    patternStep = 0;
    return;
  }
  uint32_t now = millis();
  if ((int32_t)(now - nextBeepToggleAt) < 0) return;

  if (strcmp(cfg.pattern, "sos") == 0) {
    // Indeks ganjil = senyap, genap = bunyi
    bool soundOn = (patternStep % 2) == 0;
    if (soundOn) buzzerOn(); else buzzerOff();
    nextBeepToggleAt = now + SOS_DURATIONS[patternStep];
    patternStep = (patternStep + 1) % SOS_LEN;
    return;
  }

  if (strcmp(cfg.pattern, "double") == 0) {
    // beep beep ......... beep beep
    // langkah 0:on 1:off 2:on 3:off-jeda
    switch (patternStep % 4) {
      case 0: buzzerOn();  nextBeepToggleAt = now + cfg.beepOnMs; break;
      case 1: buzzerOff(); nextBeepToggleAt = now + cfg.beepOffMs; break;
      case 2: buzzerOn();  nextBeepToggleAt = now + cfg.beepOnMs; break;
      case 3: buzzerOff(); nextBeepToggleAt = now + (cfg.beepOffMs * 4); break;
    }
    patternStep = (patternStep + 1) % 4;
    return;
  }

  // continuous (default): on/off konsisten
  if (buzzerStateOn) {
    buzzerOff();
    nextBeepToggleAt = now + cfg.beepOffMs;
  } else {
    buzzerOn();
    nextBeepToggleAt = now + cfg.beepOnMs;
  }
}

// =============================================================================
// LED status: kelip cepat = offline, mati = online idle, terang = loceng
// =============================================================================
static void runStatusLed() {
  // LED_BUILTIN pada ESP8266 adalah active-LOW
  uint32_t now = millis();
  if (buzzerActive) {
    digitalWrite(LED_BUILTIN, LOW);   // terang
    return;
  }
  if (WiFi.status() != WL_CONNECTED) {
    if ((int32_t)(now - ledNextBlinkAt) >= 0) {
      ledOn = !ledOn;
      digitalWrite(LED_BUILTIN, ledOn ? LOW : HIGH);
      ledNextBlinkAt = now + 250;
    }
    return;
  }
  digitalWrite(LED_BUILTIN, HIGH); // mati = idle online
}

// =============================================================================
// Butang loceng (debounced)
// =============================================================================
static void handleButton() {
  int reading = digitalRead(cfg.buttonPin);
  uint32_t now = millis();
  if (reading != lastButtonReading) {
    lastButtonChangeAt = now;
    lastButtonReading = reading;
  }
  if (now - lastButtonChangeAt > 50 && reading != buttonStable) {
    buttonStable = reading;
    if (buttonStable == LOW) {        // ditekan (pull-up)
      Serial.println(F("[btn] loceng ditekan -> /control/ring"));
      String body;
      if (httpJsonRequest("POST", "/api/device/control/ring", "{}", body)) {
        Serial.println(F("[btn] berjaya"));
        buzzerActive = true;          // mula bunyi serta-merta
        nextBeepToggleAt = 0;
        patternStep = 0;
      }
    }
  }
}

// =============================================================================
// Polling /api/device/sync
// =============================================================================
static void pollSync() {
  if (WiFi.status() != WL_CONNECTED) return;
  String body;
  if (!httpJsonRequest("GET", "/api/device/sync", nullptr, body)) return;

  JsonDocument doc;
  DeserializationError err = deserializeJson(doc, body);
  if (err) {
    Serial.printf("[sync] JSON ralat: %s\n", err.c_str());
    return;
  }

  // Control state
  bool newBuzzer = doc["control"]["buzzer"] | false;
  if (newBuzzer != buzzerActive) {
    buzzerActive = newBuzzer;
    nextBeepToggleAt = 0;
    patternStep = 0;
    if (!buzzerActive) buzzerOff();
    Serial.printf("[sync] buzzer => %s\n", buzzerActive ? "ON" : "OFF");
  }

  // Settings — kemaskini hanya bila berubah
  JsonObject st = doc["settings"];
  if (!st.isNull()) {
    uint8_t newBuzzerPin = st["buzzerPin"] | cfg.buzzerPin;
    uint8_t newButtonPin = st["buttonPin"] | cfg.buttonPin;
    if (newBuzzerPin != cfg.buzzerPin || newButtonPin != cfg.buttonPin) {
      buzzerOff();
      cfg.buzzerPin = newBuzzerPin;
      cfg.buttonPin = newButtonPin;
      pinMode(cfg.buzzerPin, OUTPUT);
      pinMode(cfg.buttonPin, INPUT_PULLUP);
      Serial.printf("[cfg] pin buzzer=%u button=%u\n", cfg.buzzerPin, cfg.buttonPin);
    }
    cfg.buzzerFrequency = st["buzzerFrequencyHz"] | cfg.buzzerFrequency;
    cfg.beepOnMs        = st["beepOnMs"]          | cfg.beepOnMs;
    cfg.beepOffMs       = st["beepOffMs"]         | cfg.beepOffMs;
    cfg.pollIntervalMs  = st["pollIntervalMs"]    | cfg.pollIntervalMs;
    cfg.enabled         = st["enabled"]           | cfg.enabled;
    const char* p = st["alertPattern"] | "continuous";
    strncpy(cfg.pattern, p, sizeof(cfg.pattern) - 1);
    cfg.pattern[sizeof(cfg.pattern) - 1] = '\0';
  }
}

// =============================================================================
// setup() / loop()
// =============================================================================
void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println();
  Serial.println(F("=== CareTrack ESP8266 firmware ==="));

  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH);
  pinMode(cfg.buzzerPin, OUTPUT);
  pinMode(cfg.buttonPin, INPUT_PULLUP);
  buzzerOff();

  wifiConnect();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    static uint32_t lastReconnect = 0;
    if (millis() - lastReconnect > 10000) {
      lastReconnect = millis();
      Serial.println(F("[wifi] cuba sambung semula"));
      WiFi.reconnect();
    }
  }

  uint32_t now = millis();
  if ((int32_t)(now - nextPollAt) >= 0) {
    nextPollAt = now + cfg.pollIntervalMs;
    pollSync();
  }

  handleButton();
  runBuzzerPattern();
  runStatusLed();
  delay(5);
}
