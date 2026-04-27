#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid1 = "pkm";
const char* pass1 = "abcd@12345";
const char* ssid2 = "Galaxy A71 7FE2";
const char* pass2 = "1234567890";

const char* controlUrl = "https://b2a38486-fecb-49aa-b6d2-4d6409b67b34-00-2glste1uuu03o.spock.replit.dev/api/device/control";
const char* ringUrl = "https://b2a38486-fecb-49aa-b6d2-4d6409b67b34-00-2glste1uuu03o.spock.replit.dev/api/device/control/ring";
const char* ackUrl = "https://b2a38486-fecb-49aa-b6d2-4d6409b67b34-00-2glste1uuu03o.spock.replit.dev/api/device/control/ack";
const char* resetUrl = "https://b2a38486-fecb-49aa-b6d2-4d6409b67b34-00-2glste1uuu03o.spock.replit.dev/api/device/control/reset";

#define BUZZER D5
#define BUTTON D3

WiFiClientSecure secureClient;

bool buzzerOn = false;
bool ackOn = false;
bool localManual = false;
unsigned long lastPoll = 0;
unsigned long lastButton = 0;
unsigned long lastBeep = 0;
const unsigned long pollInterval = 2000;
const unsigned long buttonDebounce = 350;

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid1, pass1);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) delay(500);
  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ssid2, pass2);
    start = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) delay(500);
  }
}

bool httpJson(const String& url, const String& method, const String& body, String& response) {
  if (WiFi.status() != WL_CONNECTED) return false;
  secureClient.setInsecure();
  HTTPClient http;
  if (!http.begin(secureClient, url)) return false;
  http.addHeader("Content-Type", "application/json");
  int code = method == "POST" ? http.POST(body) : http.GET();
  if (code > 0) response = http.getString();
  http.end();
  return code >= 200 && code < 300;
}

bool fetchControl(bool& buzzer, bool& ack) {
  String response;
  if (!httpJson(controlUrl, "GET", "", response)) return false;
  DynamicJsonDocument doc(256);
  if (deserializeJson(doc, response)) return false;
  buzzer = doc["buzzer"] | false;
  ack = doc["ack"] | false;
  return true;
}

void pushControl(bool buzzer, bool ack, const String& url) {
  DynamicJsonDocument doc(128);
  doc["buzzer"] = buzzer;
  doc["ack"] = ack;
  String body;
  serializeJson(doc, body);
  String response;
  httpJson(url, "POST", body, response);
}

void syncFromServer() {
  bool serverBuzzer = buzzerOn;
  bool serverAck = ackOn;
  if (!fetchControl(serverBuzzer, serverAck)) return;
  buzzerOn = serverBuzzer;
  ackOn = serverAck;
  if (buzzerOn && !ackOn) localManual = true;
  if (!buzzerOn && !ackOn) localManual = false;
}

void beepAlarm() {
  if (millis() - lastBeep < 250) return;
  lastBeep = millis();
  tone(BUZZER, 1200);
  delay(120);
  noTone(BUZZER);
  delay(120);
}

void handleButton() {
  if (digitalRead(BUTTON) != LOW) return;
  if (millis() - lastButton < buttonDebounce) return;
  lastButton = millis();

  if (buzzerOn && !ackOn) {
    buzzerOn = false;
    ackOn = true;
    localManual = false;
    noTone(BUZZER);
    pushControl(false, true, ackUrl);
    return;
  }

  localManual = !localManual;
  buzzerOn = localManual;
  ackOn = false;

  if (localManual) {
    pushControl(true, false, ringUrl);
  } else {
    pushControl(false, false, resetUrl);
    noTone(BUZZER);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  noTone(BUZZER);
  connectWiFi();
  syncFromServer();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  handleButton();

  if (millis() - lastPoll >= pollInterval) {
    lastPoll = millis();
    syncFromServer();
  }

  if (buzzerOn && !ackOn) beepAlarm();
  else noTone(BUZZER);
}
