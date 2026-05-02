/*
 * CareTrack ESP8266 Alarm Device — Admin-Controlled
 * --------------------------------------------------
 * Polls the CareTrack API at:
 *   GET  <SERVER_URL>/api/device/sync
 * Response shape:
 *   {
 *     "control":  { "buzzer": bool, "ack": bool },
 *     "settings": {
 *       "deviceName": str,
 *       "enabled": bool,
 *       "buzzerPin": int,        // GPIO number
 *       "buttonPin": int,        // GPIO number
 *       "buzzerFrequencyHz": int,
 *       "beepOnMs": int,
 *       "beepOffMs": int,
 *       "pollIntervalMs": int,
 *       "alertPattern": "continuous" | "double" | "sos"
 *     }
 *   }
 *
 * Button press (active-LOW, with internal pull-up) sends ACK to:
 *   POST <SERVER_URL>/api/device/control/ack
 *
 * NOTES
 * - Only WiFi credentials and the server URL are hard-coded; everything else
 *   (pin assignments, frequency, beep pattern, polling interval, enable flag)
 *   is fetched from the server every poll, so the admin can change them
 *   from the /admin/peranti page without re-flashing the device.
 * - HTTPS is supported via setInsecure() — fine for a LAN device, but for
 *   production you should pin the server certificate.
 * - Tested on NodeMCU (ESP-12E). Compile with the ESP8266 Arduino core.
 */

#include <ESP8266WiFi.h>
#include <WiFiClient.h>
#include <WiFiClientSecure.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>

// ============== EDIT THESE THREE ONLY ==============
const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
// Use your Replit dev domain or your published .replit.app domain. HTTPS only.
// Example: "https://care-monitor.<your-account>.replit.app"
const char* SERVER_URL = "https://YOUR-APP.replit.app";
// ===================================================

// Defaults used until the first successful sync.
int  buzzerPin        = 14;     // D5
int  buttonPin        = 0;      // D3
int  buzzerFrequency  = 1200;   // Hz
int  beepOnMs         = 120;
int  beepOffMs        = 120;
int  pollIntervalMs   = 1500;
bool deviceEnabled    = true;
String alertPattern   = "continuous";

// Runtime state
bool buzzerOn   = false;
bool ackOn      = false;
unsigned long lastPoll       = 0;
unsigned long lastButtonEdge = 0;
const unsigned long BUTTON_DEBOUNCE_MS = 300;
int currentBuzzerPin = -1;
int currentButtonPin = -1;

// SOS pattern: 3 short, 3 long, 3 short
const int SOS_DOTS[] = { 1,1,1, 3,3,3, 1,1,1 };
const int SOS_LEN    = sizeof(SOS_DOTS) / sizeof(SOS_DOTS[0]);
int sosIndex = 0;
unsigned long sosNextChange = 0;
bool sosBeeping = false;
unsigned long lastBeepToggle = 0;
bool beepState = false;
int doubleBeepCount = 0;
unsigned long doubleBeepRestUntil = 0;

void applyPinConfig(int newBuzzer, int newButton) {
  if (newBuzzer != currentBuzzerPin) {
    if (currentBuzzerPin >= 0) noTone(currentBuzzerPin);
    pinMode(newBuzzer, OUTPUT);
    digitalWrite(newBuzzer, LOW);
    currentBuzzerPin = newBuzzer;
  }
  if (newButton != currentButtonPin) {
    pinMode(newButton, INPUT_PULLUP);
    currentButtonPin = newButton;
  }
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.print("[wifi] connecting to "); Serial.println(WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(400);
    Serial.print(".");
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("[wifi] connected, ip="); Serial.println(WiFi.localIP());
  } else {
    Serial.println("[wifi] failed");
  }
}

bool httpRequest(const String& method, const String& path, const String& body, String& response) {
  if (WiFi.status() != WL_CONNECTED) return false;

  String url = String(SERVER_URL) + path;
  HTTPClient http;
  bool ok = false;

  if (url.startsWith("https://")) {
    static WiFiClientSecure secure;
    secure.setInsecure(); // Skip TLS verification — acceptable for trusted LAN/dev use.
    if (!http.begin(secure, url)) return false;
  } else {
    static WiFiClient plain;
    if (!http.begin(plain, url)) return false;
  }

  http.setTimeout(8000);
  if (body.length() > 0) http.addHeader("Content-Type", "application/json");

  int code = -1;
  if (method == "GET") code = http.GET();
  else if (method == "POST") code = http.POST(body);

  if (code > 0) {
    response = http.getString();
    ok = (code >= 200 && code < 300);
  } else {
    Serial.printf("[http] %s %s failed: %d\n", method.c_str(), path.c_str(), code);
  }
  http.end();
  return ok;
}

void applySettings(JsonObject s) {
  int newBuzzerPin       = s["buzzerPin"]         | buzzerPin;
  int newButtonPin       = s["buttonPin"]         | buttonPin;
  buzzerFrequency        = s["buzzerFrequencyHz"] | buzzerFrequency;
  beepOnMs               = s["beepOnMs"]          | beepOnMs;
  beepOffMs              = s["beepOffMs"]         | beepOffMs;
  pollIntervalMs         = s["pollIntervalMs"]    | pollIntervalMs;
  deviceEnabled          = s["enabled"]           | deviceEnabled;
  const char* pat        = s["alertPattern"];
  if (pat) alertPattern  = String(pat);

  // Sanity clamps mirror the server-side validation.
  if (buzzerFrequency < 200 || buzzerFrequency > 5000) buzzerFrequency = 1200;
  if (beepOnMs        < 30  || beepOnMs        > 5000) beepOnMs        = 120;
  if (beepOffMs       < 30  || beepOffMs       > 5000) beepOffMs       = 120;
  if (pollIntervalMs  < 500 || pollIntervalMs  > 60000) pollIntervalMs = 1500;
  buzzerPin = newBuzzerPin;
  buttonPin = newButtonPin;
  applyPinConfig(buzzerPin, buttonPin);
}

bool syncFromServer() {
  String response;
  if (!httpRequest("GET", "/api/device/sync", "", response)) return false;

  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, response);
  if (err) {
    Serial.print("[json] parse failed: "); Serial.println(err.c_str());
    return false;
  }

  applySettings(doc["settings"].as<JsonObject>());

  JsonObject control = doc["control"].as<JsonObject>();
  bool prevBuzzer = buzzerOn;
  buzzerOn = control["buzzer"] | false;
  ackOn    = control["ack"]    | false;

  // If admin disabled the device, force quiet.
  if (!deviceEnabled) buzzerOn = false;
  if (ackOn)          buzzerOn = false;

  if (prevBuzzer != buzzerOn) {
    sosIndex = 0; sosNextChange = 0; sosBeeping = false;
    doubleBeepCount = 0; doubleBeepRestUntil = 0;
  }
  return true;
}

void postAck() {
  String response;
  httpRequest("POST", "/api/device/control/ack", "{}", response);
}

void handleButton() {
  if (currentButtonPin < 0) return;
  if (digitalRead(currentButtonPin) != LOW) return;
  if (millis() - lastButtonEdge < BUTTON_DEBOUNCE_MS) return;
  lastButtonEdge = millis();

  Serial.println("[button] pressed → ACK");
  buzzerOn = false;
  ackOn    = true;
  noTone(currentBuzzerPin);
  postAck();
}

// ---- Beep pattern handlers ----
void runContinuous() {
  if (millis() - lastBeepToggle < (unsigned long)(beepState ? beepOnMs : beepOffMs)) return;
  lastBeepToggle = millis();
  beepState = !beepState;
  if (beepState) tone(currentBuzzerPin, buzzerFrequency);
  else           noTone(currentBuzzerPin);
}

void runDouble() {
  // Pattern: bip(on) - off - bip(on) - long rest - repeat
  if (millis() < doubleBeepRestUntil) {
    noTone(currentBuzzerPin);
    return;
  }
  if (millis() - lastBeepToggle < (unsigned long)(beepState ? beepOnMs : beepOffMs)) return;
  lastBeepToggle = millis();
  beepState = !beepState;
  if (beepState) {
    tone(currentBuzzerPin, buzzerFrequency);
    doubleBeepCount++;
  } else {
    noTone(currentBuzzerPin);
    if (doubleBeepCount >= 2) {
      doubleBeepCount = 0;
      doubleBeepRestUntil = millis() + (beepOffMs * 4);
    }
  }
}

void runSOS() {
  if (millis() < sosNextChange) return;
  if (sosBeeping) {
    noTone(currentBuzzerPin);
    sosBeeping = false;
    sosIndex++;
    if (sosIndex >= SOS_LEN) {
      sosIndex = 0;
      sosNextChange = millis() + (beepOnMs * 6); // long inter-message gap
      return;
    }
    sosNextChange = millis() + beepOffMs;
  } else {
    int unitMs = SOS_DOTS[sosIndex] * beepOnMs;
    tone(currentBuzzerPin, buzzerFrequency);
    sosBeeping = true;
    sosNextChange = millis() + unitMs;
  }
}

void runAlertPattern() {
  if (currentBuzzerPin < 0) return;
  if (alertPattern == "double")    runDouble();
  else if (alertPattern == "sos")  runSOS();
  else                             runContinuous();
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println();
  Serial.println("[boot] CareTrack ESP8266 admin-controlled");

  applyPinConfig(buzzerPin, buttonPin);
  connectWiFi();
  syncFromServer();
}

void loop() {
  connectWiFi();
  handleButton();

  if (millis() - lastPoll >= (unsigned long)pollIntervalMs) {
    lastPoll = millis();
    syncFromServer();
  }

  if (deviceEnabled && buzzerOn && !ackOn) {
    runAlertPattern();
  } else {
    if (currentBuzzerPin >= 0) noTone(currentBuzzerPin);
  }
}
