#include <ESP8266WiFi.h>
#include <WiFiClientSecure.h>
#include <ESP8266HTTPClient.h>
#include <ArduinoJson.h>
#include <NTPClient.h>
#include <WiFiUdp.h>

// ================= WIFI FAILOVER =================
struct WiFiNetwork {
  const char* ssid;
  const char* pass;
};

WiFiNetwork networks[] = {
  {"pkm", "abcd@12345"},     // MAIN
  {"Galaxy A71 7FE2", "1234567890"}, // BACKUP
  {"Open_WiFi", ""}          // LAST OPTION
};

const int totalNetworks = sizeof(networks) / sizeof(networks[0]);

int currentNetwork = 0;
unsigned long lastReconnectAttempt = 0;
const long reconnectInterval = 10000;


// ================= CARETRACK SERVER =================
const char* apiHost = "client-monitor-system-rsk--eidzal900.replit.app";

// ================= PIN =================
#define BUZZER D5
#define BUTTON D3

WiFiClientSecure client;

// ================= TIME =================
WiFiUDP ntpUDP;
NTPClient timeClient(ntpUDP, "pool.ntp.org", 28800, 60000);

// ================= STATE =================
bool buzzerOn = false;
bool ackOn = false;

unsigned long lastPoll = 0;
unsigned long lastButton = 0;
unsigned long lastBeep = 0;

const unsigned long pollInterval = 1500;
const unsigned long buttonDebounce = 350;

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
  {7, 0, "adl", "Morning Routine", false},
  {8, 0, "med", "Terlentang & Morning Medication 1", false},
  {12, 0, "adl", "Mengiring Kanan", false},
  {12, 0, "med", "Lunch Medication", false},
  {15, 0, "med", "Medication 2", false},
  {16, 0, "adl", "Terlentang Afternoon Position", false},
  {20, 0, "med", "Night Medication", false},
  {20, 0, "adl", "Mengiring kiri (Comfort Position)", false},
  {23, 0, "med", "Medication 3", false}
};

String lastTimeKey = "";

// ================= URL =================
String apiUrl(const String& path) {
  String url = "https://";
  url += apiHost;
  url += path;
  return url;
}

// ================= WIFI =================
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
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("WIFI OK  IP=");
    Serial.print(WiFi.localIP());
    Serial.print("  RSSI=");
    Serial.println(WiFi.RSSI());
  } else {
    Serial.println("WIFI FAIL (semak SSID/password & pastikan 2.4 GHz)");
  }
}

// ================= API =================
bool apiRequest(const String& path, const String& method, const String& body, String& response) {
  if (WiFi.status() != WL_CONNECTED) return false;

  client.setInsecure();
  HTTPClient http;

  if (!http.begin(client, apiUrl(path))) return false;

  http.addHeader("Content-Type", "application/json");
  http.addHeader("User-Agent", "CareTrack-ESP8266/1.0");
  http.setTimeout(8000);

  int code = -1;

  if (method == "GET")        code = http.GET();
  else if (method == "POST")  code = http.POST(body);
  else if (method == "PATCH") code = http.PATCH(body);
  else if (method == "PUT")   code = http.PUT(body);

  if (code > 0) response = http.getString();

  http.end();
  return code >= 200 && code < 300;
}

// ================= CONTROL =================
bool fetchControl() {
  String response;
  if (!apiRequest("/api/device/sync", "GET", "", response)) return false;

  DynamicJsonDocument doc(1024);
  if (deserializeJson(doc, response)) return false;

  buzzerOn = doc["control"]["buzzer"] | false;
  ackOn    = doc["control"]["ack"]    | false;

  if (ackOn) {
    buzzerOn = false;
  }

  return true;
}

bool ringBuzzer() {
  String response;
  return apiRequest("/api/device/control/ring", "POST", "{}", response);
}

bool silenceBuzzer() {
  String response;
  return apiRequest("/api/device/control/silence", "POST", "{}", response);
}

// ================= BUZZER =================
void beepAlarm() {
  if (millis() - lastBeep < 250) return;
  lastBeep = millis();

  tone(BUZZER, 1200);
  delay(120);
  noTone(BUZZER);
  delay(120);
}

void stopBuzzer() {
  noTone(BUZZER);
}

// ================= BUTTON =================
void handleButton() {
  if (digitalRead(BUTTON) != LOW) return;
  if (millis() - lastButton < buttonDebounce) return;

  lastButton = millis();

  // Jika loceng sedang berbunyi -> butang berfungsi sebagai senyapkan (ack).
  // Jika tidak -> butang hantar isyarat ring ke pelayan (push notif ke admin).
  if (buzzerOn && !ackOn) {
    buzzerOn = false;
    ackOn = true;
    stopBuzzer();

    if (silenceBuzzer()) {
      Serial.println("BUTTON: loceng disenyapkan");
    } else {
      Serial.println("BUTTON: gagal hantar senyap (tiada Wi-Fi/server)");
    }
    return;
  }

  buzzerOn = true;
  ackOn = false;

  if (ringBuzzer()) {
    Serial.println("BUTTON: ring dihantar");
  } else {
    Serial.println("BUTTON: gagal hantar (tiada Wi-Fi/server)");
  }
}

// ================= SCHEDULE =================
void checkSchedule() {
  if (!timeClient.isTimeSet()) return;

  int h = timeClient.getHours();
  int m = timeClient.getMinutes();

  String key = String(h) + ":" + String(m);

  if (key == lastTimeKey) return;

  lastTimeKey = key;

  for (size_t i = 0; i < sizeof(schedule) / sizeof(schedule[0]); i++) {
    if (!schedule[i].done &&
        schedule[i].hour == h &&
        schedule[i].minute == m) {

      schedule[i].done = true;

      buzzerOn = true;
      ackOn = false;

      ringBuzzer();

      Serial.println("TASK TRIGGER: " + schedule[i].name);
    }
  }

  if (h == 0 && m == 0) {
    for (size_t i = 0; i < sizeof(schedule) / sizeof(schedule[0]); i++) {
      schedule[i].done = false;
    }
  }
}

// ================= SYNC =================
void syncFromServer() {
  if (!fetchControl()) return;

  if (ackOn) {
    stopBuzzer();
    return;
  }

  if (!buzzerOn) {
    stopBuzzer();
  }
}

// ================= SETUP =================
void setup() {
  Serial.begin(115200);
  delay(1500);
  Serial.println();
  Serial.println("=== CareTrack ESP8266 ===");
  Serial.print("Server: ");
  Serial.println(apiHost);

  pinMode(BUZZER, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);

  stopBuzzer();

  connectWiFi();
  timeClient.begin();
  syncFromServer();
}

// ================= LOOP =================
void loop() {
  connectWiFi();
  timeClient.update();

  handleButton();
  checkSchedule();

  if (millis() - lastPoll >= pollInterval) {
    lastPoll = millis();
    syncFromServer();
  }

  if (buzzerOn && !ackOn) beepAlarm();
  else stopBuzzer();
}
