#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>
#include <time.h>

const char* ssid1 = "pkm";
const char* pass1 = "abcd@12345";

const char* ssid2 = "Galaxy A71 7FE2";
const char* pass2 = "1234567890";

const char* serverHost = "b2a38486-fecb-49aa-b6d2-4d6409b67b34-00-2glste1uuu03o.spock.replit.dev";
const char* controlPath = "/api/device/control";
const char* ringPath = "/api/device/control/ring";
const char* ackPath = "/api/device/control/ack";
const char* resetPath = "/api/device/control/reset";

const char* botToken = "MANUAL_ISI_TOKEN_BOT_ANDA";
const char* chatIDs[] = {
  "755267525"
};
const int NUM_CHAT = sizeof(chatIDs) / sizeof(chatIDs[0]);

#define BUZZER D5
#define BUTTON D3

WiFiClientSecure secureClient;
WiFiClientSecure telegramClient;

bool buzzerOn = false;
bool ackOn = false;
bool manualMode = false;
unsigned long lastPoll = 0;
unsigned long lastButton = 0;
unsigned long lastBeep = 0;
unsigned long lastTelegramAlarm = 0;
unsigned long lastStateSync = 0;
const unsigned long pollInterval = 3000;
const unsigned long buttonDebounce = 350;
const unsigned long alarmRepeat = 8000;

struct ControlState {
  bool buzzer;
  bool ack;
  String updatedAt;
};

String urlEncode(const String& input) {
  String out;
  char buf[4];
  for (size_t i = 0; i < input.length(); i++) {
    char c = input[i];
    if (isalnum((unsigned char)c) || c == '-' || c == '_' || c == '.' || c == '~') {
      out += c;
    } else if (c == ' ') {
      out += "+";
    } else {
      sprintf(buf, "%%%02X", (unsigned char)c);
      out += buf;
    }
  }
  return out;
}

void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid1, pass1);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) {
    delay(500);
  }

  if (WiFi.status() != WL_CONNECTED) {
    WiFi.begin(ssid2, pass2);
    start = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) {
      delay(500);
    }
  }
}

void sendTelegramAll(const String& msg) {
  if (WiFi.status() != WL_CONNECTED) return;
  telegramClient.setInsecure();

  for (int i = 0; i < NUM_CHAT; i++) {
    if (!telegramClient.connect("api.telegram.org", 443)) continue;
    String url = String("/bot") + botToken + "/sendMessage?chat_id=" + chatIDs[i] + "&text=" + urlEncode(msg);
    telegramClient.print(String("GET ") + url + " HTTP/1.1\r\nHost: api.telegram.org\r\nConnection: close\r\n\r\n");
    delay(200);
    while (telegramClient.available()) telegramClient.read();
    telegramClient.stop();
  }
}

bool httpRequest(const String& path, const String& method, const String& body, String& response) {
  if (WiFi.status() != WL_CONNECTED) return false;

  secureClient.setInsecure();
  HTTPClient http;
  String url = String("https://") + serverHost + path;

  if (!http.begin(secureClient, url)) return false;
  http.addHeader("Content-Type", "application/json");

  int code = -1;
  if (method == "POST") code = http.POST(body);
  else if (method == "GET") code = http.GET();

  if (code > 0) response = http.getString();
  http.end();
  return code >= 200 && code < 300;
}

bool fetchControl(ControlState& state) {
  String response;
  if (!httpRequest(controlPath, "GET", "", response)) return false;

  DynamicJsonDocument doc(256);
  if (deserializeJson(doc, response)) return false;

  state.buzzer = doc["buzzer"] | false;
  state.ack = doc["ack"] | false;
  state.updatedAt = doc["updatedAt"] | "";
  return true;
}

void setControl(bool buzzer, bool ack) {
  DynamicJsonDocument doc(128);
  doc["buzzer"] = buzzer;
  doc["ack"] = ack;
  String body;
  serializeJson(doc, body);
  String response;
  httpRequest(controlPath, "POST", body, response);
}

void ringServer() {
  String response;
  httpRequest(ringPath, "POST", "{}", response);
}

void ackServer() {
  String response;
  httpRequest(ackPath, "POST", "{}", response);
}

void resetServer() {
  String response;
  httpRequest(resetPath, "POST", "{}", response);
}

void syncDeviceState() {
  ControlState state;
  if (!fetchControl(state)) return;

  buzzerOn = state.buzzer;
  ackOn = state.ack;
  manualMode = buzzerOn && !ackOn;
  lastStateSync = millis();
}

void alarmBeep() {
  if (millis() - lastBeep < 300) return;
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

  if (buzzerOn) {
    buzzerOn = false;
    ackOn = true;
    manualMode = false;
    noTone(BUZZER);
    ackServer();
    sendTelegramAll("ACK manual ditekan pada peranti");
    return;
  }

  manualMode = !manualMode;
  buzzerOn = manualMode;
  ackOn = false;

  if (manualMode) {
    ringServer();
    sendTelegramAll("Alarm manual diaktifkan pada peranti");
  } else {
    resetServer();
    noTone(BUZZER);
  }
}

void setupTime() {
  configTime(28800, 0, "pool.ntp.org", "time.nist.gov");
  struct tm timeinfo;
  unsigned long start = millis();
  while (!getLocalTime(&timeinfo) && millis() - start < 10000) {
    delay(250);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(BUZZER, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  noTone(BUZZER);

  connectWiFi();
  setupTime();
  syncDeviceState();
  sendTelegramAll("Peranti CareTrack disambungkan");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWiFi();

  if (millis() - lastPoll >= pollInterval) {
    lastPoll = millis();
    syncDeviceState();
  }

  handleButton();

  if (buzzerOn && !ackOn) {
    if (millis() - lastTelegramAlarm >= alarmRepeat) {
      lastTelegramAlarm = millis();
      sendTelegramAll("🚨 Alarm aktif pada peranti CareTrack");
    }
    alarmBeep();
  } else {
    noTone(BUZZER);
  }

  delay(10);
}
