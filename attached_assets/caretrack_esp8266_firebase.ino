#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <ESP8266HTTPClient.h>
#include <NTPClient.h>
#include <WiFiUdp.h>
#include <ArduinoJson.h>
#include <ctype.h>

// ================= WIFI =================
const char* ssid1 = "pkm";
const char* pass1 = "abcd@12345";
const char* ssid2 = "Galaxy A71 7FE2";
const char* pass2 = "1234567890";

// ================= FIREBASE =================
const char* firebaseHost =
  "smart-elderly-care-syste-63fc2-default-rtdb.asia-southeast1.firebasedatabase.app";
const char* firebaseAuth = "";

// ================= TELEGRAM =================
const char* botToken = "";
const char* chatIDs[] = { "755267525" };
const int NUM_CHAT = sizeof(chatIDs) / sizeof(chatIDs[0]);

// ================= PIN =================
#define BUZZER D5
#define BUTTON D3

// ================= STATE =================
enum DeviceState { IDLE, MANUAL, ALARM, ACK };
DeviceState state = IDLE;

bool manualBuzz = false;
bool serverBuzzer = false;
bool serverAck = false;

unsigned long lastButton = 0;
unsigned long lastPoll = 0;
unsigned long lastBeep = 0;
unsigned long lastTelegram = 0;
const unsigned long pollInterval = 2500;
const unsigned long buttonDebounce = 350;
const unsigned long telegramRepeat = 10000;

// ================= TASK =================
struct Task {
  int hour;
  int minute;
  String type;
  String name;
  bool done;
};

Task schedule[] = {
  {0, 0, "adl", "Terlentang (Midnight Position)", false},
  {4, 0, "adl", "Mengiring Kiri", false},
  {6, 30, "adl", "Morning Routine", false},
  {8, 0, "med", "Terlentang & Morning Medication 1", false},
  {12, 0, "adl", "Mengiring Kanan", false},
  {12, 0, "med", "Lunch Medication", false},
  {15, 0, "med", "Medication 2", false},
  {16, 0, "adl", "Terlentang Afternoon Position", false},
  {20, 0, "med", "Night Medication", false},
  {20, 0, "adl", "Mengiring Kiri (Comfort Position)", false},
  {21, 0, "adl", "Sleep", false},
  {23, 0, "med", "Medication 3", false}
};
const int NUM_TASKS = sizeof(schedule) / sizeof(schedule[0]);
String lastKey = "";

// ================= TIME =================
WiFiUDP ntpUDP;
NTPClient timeClient(ntpUDP, "pool.ntp.org", 28800, 60000);

// ================= CLIENTS =================
WiFiClientSecure firebaseClient;
WiFiClientSecure telegramClient;

// ================= WIFI =================
void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;

  Serial.println("Connecting WiFi...");
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  delay(200);

  WiFi.begin(ssid1, pass1);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nConnected SSID1");
    return;
  }

  WiFi.begin(ssid2, pass2);
  start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 12000) {
    delay(500);
    Serial.print(".");
  }

  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("\nConnected SSID2");
  } else {
    Serial.println("\nWiFi failed");
  }
}

// ================= FIREBASE =================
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

bool firebaseRequest(const String& path, const String& method, const String& body, String& response) {
  if (WiFi.status() != WL_CONNECTED) return false;
  firebaseClient.setInsecure();
  HTTPClient http;
  if (!http.begin(firebaseClient, firebaseUrl(path))) return false;
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(8000);

  int code = -1;
  if (method == "GET") code = http.GET();
  else if (method == "PUT") code = http.PUT(body);
  else if (method == "PATCH") code = http.PATCH(body);
  else if (method == "POST") code = http.POST(body);

  if (code > 0) response = http.getString();
  http.end();

  if (code < 200 || code >= 300) {
    Serial.print("Firebase ");
    Serial.print(method);
    Serial.print(" ");
    Serial.print(path);
    Serial.print(" -> ");
    Serial.println(code);
    return false;
  }
  return true;
}

bool fetchControl() {
  String response;
  if (!firebaseRequest("/control.json", "GET", "", response)) return false;
  DynamicJsonDocument doc(384);
  if (deserializeJson(doc, response)) return false;
  serverBuzzer = doc["buzzer"] | false;
  serverAck = doc["ack"] | false;
  return true;
}

bool pushControl(bool buzzer, bool ack) {
  DynamicJsonDocument doc(192);
  doc["buzzer"] = buzzer;
  doc["ack"] = ack;
  doc["updatedAt"] = (uint32_t)timeClient.getEpochTime();
  String body;
  serializeJson(doc, body);
  String response;
  return firebaseRequest("/control.json", "PATCH", body, response);
}

bool pushHeartbeat() {
  DynamicJsonDocument doc(128);
  doc["online"] = true;
  doc["updatedAt"] = (uint32_t)timeClient.getEpochTime();
  String body;
  serializeJson(doc, body);
  String response;
  return firebaseRequest("/device/esp8266.json", "PATCH", body, response);
}

// ================= TELEGRAM =================
String urlEncode(const String& str) {
  String out;
  char buf[6];
  for (size_t i = 0; i < str.length(); i++) {
    char c = str[i];
    if (isalnum((unsigned char)c) || c == '-' || c == '_' || c == '.' || c == '~') out += c;
    else if (c == ' ') out += '+';
    else {
      sprintf(buf, "%%%02X", (unsigned char)c);
      out += buf;
    }
  }
  return out;
}

void sendTelegramAll(const String& msg) {
  if (WiFi.status() != WL_CONNECTED) return;
  if (strlen(botToken) < 10 || botToken[0] == 'Y') return;
  telegramClient.setInsecure();
  for (int i = 0; i < NUM_CHAT; i++) {
    if (!telegramClient.connect("api.telegram.org", 443)) continue;
    String url = String("/bot") + botToken +
                 "/sendMessage?chat_id=" + chatIDs[i] +
                 "&text=" + urlEncode(msg);
    telegramClient.print(String("GET ") + url + " HTTP/1.1\r\n" +
                         "Host: api.telegram.org\r\n" +
                         "Connection: close\r\n\r\n");
    unsigned long t = millis();
    while (telegramClient.connected() && millis() - t < 1500) {
      while (telegramClient.available()) telegramClient.read();
    }
    telegramClient.stop();
  }
}

// ================= BUZZER =================
void alarmSound() {
  if (millis() - lastBeep < 250) return;
  lastBeep = millis();
  tone(BUZZER, 1200);
  delay(120);
  noTone(BUZZER);
  delay(120);
}

void manualBeep() {
  if (millis() - lastBeep < 400) return;
  lastBeep = millis();
  tone(BUZZER, 800);
  delay(180);
  noTone(BUZZER);
}

// ================= TASK =================
void triggerTask(Task &t) {
  if (t.done) return;
  t.done = true;
  state = ALARM;
  pushControl(true, false);
  sendTelegramAll("ALARM: " + t.name);
  Serial.println("TASK: " + t.name);
}

// ================= SYNC =================
void syncFromServer() {
  if (!fetchControl()) return;
  pushHeartbeat();

  if (serverAck) {
    state = ACK;
    manualBuzz = false;
    noTone(BUZZER);
    return;
  }

  if (!serverBuzzer) {
    if (state == MANUAL || state == ALARM) {
      state = IDLE;
      manualBuzz = false;
      noTone(BUZZER);
      Serial.println("FORCE STOP FROM WEB");
    }
    return;
  }

  if (serverBuzzer && state != ALARM) {
    state = MANUAL;
    manualBuzz = true;
  }
}

// ================= BUTTON =================
void handleButton() {
  if (digitalRead(BUTTON) != LOW) return;
  if (millis() - lastButton < buttonDebounce) return;
  lastButton = millis();

  if (state == ALARM || (state == MANUAL && manualBuzz)) {
    state = ACK;
    manualBuzz = false;
    noTone(BUZZER);
    pushControl(false, true);
    sendTelegramAll("ACK BUTTON");
    Serial.println("ACK BY BUTTON");
    return;
  }

  manualBuzz = !manualBuzz;
  if (manualBuzz) {
    state = MANUAL;
    pushControl(true, false);
  } else {
    state = IDLE;
    noTone(BUZZER);
    pushControl(false, false);
  }
}

// ================= SETUP =================
void setup() {
  Serial.begin(115200);
  pinMode(BUZZER, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  noTone(BUZZER);

  connectWiFi();
  timeClient.begin();
  timeClient.update();
  syncFromServer();
}

// ================= LOOP =================
void loop() {
  connectWiFi();
  timeClient.update();
  handleButton();

  if (millis() - lastPoll >= pollInterval) {
    lastPoll = millis();
    syncFromServer();
  }

  int h = timeClient.getHours();
  int m = timeClient.getMinutes();
  String key = String(h) + ":" + String(m);

  if (key != lastKey) {
    for (int i = 0; i < NUM_TASKS; i++) {
      if (!schedule[i].done && schedule[i].hour == h && schedule[i].minute == m) {
        triggerTask(schedule[i]);
      }
    }
    lastKey = key;
  }

  if (h == 0 && m == 0) {
    for (int i = 0; i < NUM_TASKS; i++) schedule[i].done = false;
  }

  switch (state) {
    case ALARM:
      alarmSound();
      if (millis() - lastTelegram >= telegramRepeat) {
        lastTelegram = millis();
        sendTelegramAll("Alarm masih aktif pada peranti CareTrack");
      }
      break;
    case MANUAL:
      if (manualBuzz) manualBeep();
      else noTone(BUZZER);
      break;
    case ACK:
    case IDLE:
    default:
      noTone(BUZZER);
      break;
  }
}
