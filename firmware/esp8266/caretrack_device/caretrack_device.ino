// =============================================================================
//  CareTrack ESP8266 Firmware  (v2 — single file, verbose diagnostic)
//  Uji & flash: Arduino IDE 2.x, Board "NodeMCU 1.0 (ESP-12E)", 115200 baud
//  Library diperlukan: ArduinoJson 7.x  (Library Manager → cari ArduinoJson)
//
//  CARA UBAH TETAPAN: edit 3 baris #define di bawah, save, klik Upload.
// =============================================================================

#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClientSecureBearSSL.h>
#include <ArduinoJson.h>

// ============================================================================
//                    >>>  ISI 3 BARIS DI BAWAH INI  <<<
// ============================================================================
#define WIFI_SSID      "pkm"
#define WIFI_PASSWORD  "abcd@12345"
#define API_HOST       "client-monitor-system-rsk--eidzal900.replit.app"
// ============================================================================

// Pin lalai (boleh override dari /api/device/sync)
#define DEFAULT_BUZZER_PIN 14   // D5 pada NodeMCU
#define DEFAULT_BUTTON_PIN  0   // D3 / FLASH button

// =============================================================================
struct Cfg {
  uint8_t  buzzerPin       = DEFAULT_BUZZER_PIN;
  uint8_t  buttonPin       = DEFAULT_BUTTON_PIN;
  uint16_t buzzerFrequency = 1200;
  uint16_t beepOnMs        = 120;
  uint16_t beepOffMs       = 120;
  uint32_t pollIntervalMs  = 1500;
  bool     enabled         = true;
  char     pattern[16]     = "continuous";
};
Cfg cfg;

bool      buzzerActive       = false;
bool      buzzerStateOn      = false;
uint32_t  nextBeepToggleAt   = 0;
uint32_t  nextPollAt         = 0;
uint32_t  lastButtonChangeAt = 0;
int       lastButtonReading  = HIGH;
int       buttonStable       = HIGH;
uint32_t  bootMillis         = 0;
uint32_t  successfulPolls    = 0;
uint32_t  failedPolls        = 0;

// =============================================================================
//  HTTPS request — verbose
// =============================================================================
static bool httpJson(const char* method, const char* path,
                     const char* body, String& outResp) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println(F("[http] dilangkau: tiada Wi-Fi"));
    return false;
  }
  std::unique_ptr<BearSSL::WiFiClientSecure> client(new BearSSL::WiFiClientSecure);
  client->setInsecure();
  client->setBufferSizes(512, 512);
  client->setTimeout(10000);

  HTTPClient https;
  https.setTimeout(10000);
  https.setReuse(false);
  https.useHTTP10(true);

  String url = String("https://") + API_HOST + path;
  Serial.printf("[http] %s %s\n", method, url.c_str());

  if (!https.begin(*client, url)) {
    Serial.println(F("[http] begin() gagal — semak API_HOST"));
    return false;
  }
  https.addHeader("User-Agent", "CareTrack-ESP8266/2.0");
  https.addHeader("Accept", "application/json");
  if (body) https.addHeader("Content-Type", "application/json");

  int code = (strcmp(method, "POST") == 0)
               ? https.POST((uint8_t*)body, body ? strlen(body) : 0)
               : https.GET();

  if (code <= 0) {
    Serial.printf("[http] ralat sambungan: %d (%s)\n",
                  code, https.errorToString(code).c_str());
    https.end();
    return false;
  }

  outResp = https.getString();
  https.end();

  if (code < 200 || code >= 300) {
    Serial.printf("[http] HTTP %d — %s\n", code, outResp.c_str());
    return false;
  }
  Serial.printf("[http] OK %d, %u bytes\n", code, (unsigned)outResp.length());
  return true;
}

// =============================================================================
//  Wi-Fi
// =============================================================================
static const char* wifiStatusStr(wl_status_t s) {
  switch (s) {
    case WL_NO_SSID_AVAIL:   return "SSID tidak dijumpai (semak nama Wi-Fi / pastikan 2.4 GHz)";
    case WL_CONNECT_FAILED:  return "Sambungan gagal (kata laluan salah?)";
    case WL_CONNECTION_LOST: return "Sambungan terputus";
    case WL_DISCONNECTED:    return "Tidak bersambung";
    case WL_IDLE_STATUS:     return "Sedang cuba";
    case WL_CONNECTED:       return "OK";
    default:                 return "Lain-lain";
  }
}

static void wifiConnect() {
  WiFi.persistent(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.hostname("caretrack-esp8266");

  Serial.printf("[wifi] cuba sambung ke \"%s\"\n", WIFI_SSID);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  uint32_t start = millis();
  wl_status_t s = WiFi.status();
  while (s != WL_CONNECTED && millis() - start < 30000) {
    delay(500);
    Serial.print(".");
    s = WiFi.status();
    // Status WL_CONNECT_FAILED bermakna kata laluan salah — keluar awal
    if (s == WL_CONNECT_FAILED || s == WL_NO_SSID_AVAIL) break;
  }
  Serial.println();

  s = WiFi.status();
  if (s == WL_CONNECTED) {
    Serial.printf("[wifi] BERJAYA  IP=%s  Gateway=%s  RSSI=%d dBm\n",
                  WiFi.localIP().toString().c_str(),
                  WiFi.gatewayIP().toString().c_str(),
                  WiFi.RSSI());
  } else {
    Serial.printf("[wifi] GAGAL — status: %s\n", wifiStatusStr(s));
    Serial.println(F("[wifi] *** PASTIKAN: ***"));
    Serial.println(F("[wifi]   - SSID/password betul (case-sensitive)"));
    Serial.println(F("[wifi]   - Wi-Fi adalah 2.4 GHz (ESP8266 TIDAK sokong 5 GHz)"));
    Serial.println(F("[wifi]   - Router benarkan peranti baharu"));
  }
}

// =============================================================================
//  Self-test bila boot
// =============================================================================
static void selfTest() {
  Serial.println(F("\n[test] === SELF-TEST ==="));
  Serial.printf("[test] heap bebas: %u bytes\n", ESP.getFreeHeap());
  Serial.printf("[test] domain pelayan: %s\n", API_HOST);

  IPAddress ip;
  if (WiFi.hostByName(API_HOST, ip)) {
    Serial.printf("[test] DNS OK -> %s\n", ip.toString().c_str());
  } else {
    Serial.println(F("[test] DNS GAGAL — tiada internet, atau API_HOST salah"));
    return;
  }

  String resp;
  Serial.println(F("[test] cuba GET /api/device/sync ..."));
  if (httpJson("GET", "/api/device/sync", nullptr, resp)) {
    Serial.println(F("[test] PELAYAN BERTINDAK BALAS — sambungan OK!"));
    if (resp.length() < 300) Serial.println(resp);
  } else {
    Serial.println(F("[test] PELAYAN TIDAK BALAS — semak API_HOST + pastikan app PUBLISHED"));
  }
  Serial.println(F("[test] === TAMAT ===\n"));
}

// =============================================================================
//  Buzzer pattern
// =============================================================================
const uint16_t SOS[] = {200,200,200,200,200,600, 600,200,600,200,600,600, 200,200,200,200,200,1200};
uint8_t patternStep = 0;

static void buzzerOff() { noTone(cfg.buzzerPin); digitalWrite(cfg.buzzerPin, LOW); buzzerStateOn = false; }
static void buzzerOn()  { tone(cfg.buzzerPin, cfg.buzzerFrequency); buzzerStateOn = true; }

static void runBuzzer() {
  if (!buzzerActive || !cfg.enabled) {
    if (buzzerStateOn) buzzerOff();
    patternStep = 0;
    return;
  }
  uint32_t now = millis();
  if ((int32_t)(now - nextBeepToggleAt) < 0) return;

  if (strcmp(cfg.pattern, "sos") == 0) {
    if ((patternStep % 2) == 0) buzzerOn(); else buzzerOff();
    nextBeepToggleAt = now + SOS[patternStep];
    patternStep = (patternStep + 1) % (sizeof(SOS)/sizeof(SOS[0]));
    return;
  }
  if (strcmp(cfg.pattern, "double") == 0) {
    switch (patternStep % 4) {
      case 0: buzzerOn();  nextBeepToggleAt = now + cfg.beepOnMs; break;
      case 1: buzzerOff(); nextBeepToggleAt = now + cfg.beepOffMs; break;
      case 2: buzzerOn();  nextBeepToggleAt = now + cfg.beepOnMs; break;
      case 3: buzzerOff(); nextBeepToggleAt = now + cfg.beepOffMs * 4; break;
    }
    patternStep = (patternStep + 1) % 4;
    return;
  }
  // continuous
  if (buzzerStateOn) { buzzerOff(); nextBeepToggleAt = now + cfg.beepOffMs; }
  else               { buzzerOn();  nextBeepToggleAt = now + cfg.beepOnMs; }
}

// =============================================================================
//  Status LED (LED_BUILTIN, active-LOW)
// =============================================================================
static void runLed() {
  static uint32_t nextBlink = 0;
  static bool on = false;
  uint32_t now = millis();
  if (buzzerActive) { digitalWrite(LED_BUILTIN, LOW); return; }
  if (WiFi.status() != WL_CONNECTED) {
    if ((int32_t)(now - nextBlink) >= 0) {
      on = !on;
      digitalWrite(LED_BUILTIN, on ? LOW : HIGH);
      nextBlink = now + 250;
    }
    return;
  }
  digitalWrite(LED_BUILTIN, HIGH); // mati = idle online
}

// =============================================================================
//  Butang loceng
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
    if (buttonStable == LOW) {
      Serial.println(F("[btn] BUTANG DITEKAN -> /control/ring"));
      String resp;
      if (httpJson("POST", "/api/device/control/ring", "{}", resp)) {
        Serial.println(F("[btn] berjaya — push notifikasi ke admin"));
        buzzerActive = true;
        nextBeepToggleAt = 0;
        patternStep = 0;
      }
    }
  }
}

// =============================================================================
//  Polling sync
// =============================================================================
static void pollSync() {
  String body;
  if (!httpJson("GET", "/api/device/sync", nullptr, body)) {
    failedPolls++;
    return;
  }
  successfulPolls++;

  JsonDocument doc;
  if (deserializeJson(doc, body)) {
    Serial.println(F("[sync] JSON tidak sah"));
    return;
  }

  bool newBuzzer = doc["control"]["buzzer"] | false;
  if (newBuzzer != buzzerActive) {
    buzzerActive = newBuzzer;
    nextBeepToggleAt = 0;
    patternStep = 0;
    if (!buzzerActive) buzzerOff();
    Serial.printf("[sync] buzzer => %s\n", buzzerActive ? "ON" : "OFF");
  }

  JsonObject st = doc["settings"];
  if (!st.isNull()) {
    uint8_t newBp = st["buzzerPin"] | cfg.buzzerPin;
    uint8_t newBn = st["buttonPin"] | cfg.buttonPin;
    if (newBp != cfg.buzzerPin || newBn != cfg.buttonPin) {
      buzzerOff();
      cfg.buzzerPin = newBp;
      cfg.buttonPin = newBn;
      pinMode(cfg.buzzerPin, OUTPUT);
      pinMode(cfg.buttonPin, INPUT_PULLUP);
      Serial.printf("[cfg] pin: buzzer=%u button=%u\n", cfg.buzzerPin, cfg.buttonPin);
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
//  setup() / loop()
// =============================================================================
void setup() {
  Serial.begin(115200);
  delay(2000);                  // beri masa Serial Monitor anda buka
  Serial.println();
  Serial.println();
  Serial.println(F("=========================================="));
  Serial.println(F("  CareTrack ESP8266 Firmware v2.0"));
  Serial.println(F("=========================================="));
  Serial.printf("Wi-Fi SSID: %s\n", WIFI_SSID);
  Serial.printf("Pelayan   : %s\n", API_HOST);
  Serial.printf("Buzzer pin: %u   Butang pin: %u\n", cfg.buzzerPin, cfg.buttonPin);
  Serial.println();

  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, HIGH);
  pinMode(cfg.buzzerPin, OUTPUT);
  pinMode(cfg.buttonPin, INPUT_PULLUP);
  buzzerOff();

  bootMillis = millis();
  wifiConnect();
  if (WiFi.status() == WL_CONNECTED) selfTest();
}

void loop() {
  // Reconnect
  static uint32_t lastReconnect = 0;
  if (WiFi.status() != WL_CONNECTED && millis() - lastReconnect > 10000) {
    lastReconnect = millis();
    Serial.println(F("[wifi] tidak bersambung, cuba semula..."));
    WiFi.reconnect();
  }

  // Status setiap 30 saat
  static uint32_t nextStatus = 30000;
  if (millis() > nextStatus) {
    nextStatus = millis() + 30000;
    Serial.printf("[stat] uptime=%lus  poll OK=%u gagal=%u  RSSI=%d  heap=%u\n",
                  (millis() - bootMillis) / 1000,
                  (unsigned)successfulPolls, (unsigned)failedPolls,
                  WiFi.RSSI(), ESP.getFreeHeap());
  }

  // Poll
  uint32_t now = millis();
  if ((int32_t)(now - nextPollAt) >= 0) {
    nextPollAt = now + cfg.pollIntervalMs;
    pollSync();
  }

  handleButton();
  runBuzzer();
  runLed();
  delay(5);
}
