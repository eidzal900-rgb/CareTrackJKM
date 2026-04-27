#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "pkm";
const char* pass = "abcd@12345";

const char* firebaseHost = "smart-elderly-care-syste-63fc2-default-rtdb.asia-southeast1.firebasedatabase.app";
const char* firebaseAuth = "";

#define BUZZER D5
#define BUTTON D3

WiFiClientSecure client;

bool buzzerOn = false;
bool ackOn = false;
unsigned long lastPoll = 0;
unsigned long lastButton = 0;
unsigned long lastBeep = 0;
const unsigned long pollInterval = 1500;
const unsigned long buttonDebounce = 350;

String firebaseUrl(const String& path) {
  String url = "https://";
  url += firebaseHost;
  url += path;
  if (strlen(firebaseAuth) > 0) {
    url += "?auth=";
    url += firebaseAuth;
  }
  return url;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  delay(200);
  WiFi.begin(ssid, pass);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 15000) {
    delay(500);
  }
}

bool firebaseRequest(const String& path, const String& method, const String& body, String& response) {
  if (WiFi.status() != WL_CONNECTED) return false;
  client.setInsecure();
  HTTPClient http;
  if (!http.begin(client, firebaseUrl(path))) return false;
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(8000);

  int code = -1;
  if (method == "GET") code = http.GET();
  else if (method == "PATCH") code = http.PATCH(body);
  else if (method == "POST") code = http.POST(body);
  else if (method == "PUT") code = http.PUT(body);

  if (code > 0) response = http.getString();
  http.end();
  return code >= 200 && code < 300;
}

bool fetchControl() {
  String response;
  if (!firebaseRequest("/control.json", "GET", "", response)) return false;
  DynamicJsonDocument doc(256);
  if (deserializeJson(doc, response)) return false;
  buzzerOn = doc["buzzer"] | false;
  ackOn = doc["ack"] | false;
  return true;
}

bool pushControl(bool buzzer, bool ack) {
  DynamicJsonDocument doc(128);
  doc["buzzer"] = buzzer;
  doc["ack"] = ack;
  String body;
  serializeJson(doc, body);
  String response;
  return firebaseRequest("/control.json", "PATCH", body, response);
}

void beepAlarm() {
  if (millis() - lastBeep < 250) return;
  lastBeep = millis();
  tone(BUZZER, 1200);
  delay(120);
  noTone(BUZZER);
  delay(120);
}

void resetAlarm() {
  buzzerOn = false;
  ackOn = false;
  noTone(BUZZER);
  pushControl(false, false);
}

void handleButton() {
  if (digitalRead(BUTTON) != LOW) return;
  if (millis() - lastButton < buttonDebounce) return;
  lastButton = millis();

  if (buzzerOn && !ackOn) {
    ackOn = true;
    buzzerOn = false;
    noTone(BUZZER);
    pushControl(false, true);
    return;
  }

  buzzerOn = !buzzerOn;
  ackOn = false;
  pushControl(buzzerOn, false);

  if (!buzzerOn) noTone(BUZZER);
}

void syncFromServer() {
  if (!fetchControl()) return;

  if (ackOn) {
    buzzerOn = false;
    noTone(BUZZER);
    return;
  }

  if (!buzzerOn) noTone(BUZZER);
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
  connectWiFi();
  handleButton();

  if (millis() - lastPoll >= pollInterval) {
    lastPoll = millis();
    syncFromServer();
  }

  if (buzzerOn && !ackOn) beepAlarm();
  else noTone(BUZZER);
}
