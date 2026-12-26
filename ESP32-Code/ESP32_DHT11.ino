
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <DHT.h>

// WiFi Configuration
const char* ssid = "haikal";
const char* password = "haikal140404";

// Google Apps Script Web App URL
const char* scriptURL = "https://script.google.com/macros/s/AKfycbzwlj9SSyV0vEpUvA3OtH8YE1utqf6cctuUAJOAbX4tbgsWzrKMgV3aadR0lte95s0W/exec";

// DHT11 Configuration
#define DHTPIN 16
#define DHTTYPE DHT11

DHT dht(DHTPIN, DHTTYPE);

// Data sending interval: 10 minutes
const unsigned long sendInterval = 600000;
unsigned long previousMillis = 0;

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println("BVI3114 Mini Project");
  Serial.println("ESP32 DHT11 Data Logger");

  dht.begin();

  // Connect to WiFi
  WiFi.begin(ssid, password);

  Serial.print("Connecting to WiFi");

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi Connected!");
  Serial.println(WiFi.localIP());

  // Send first reading immediately
  previousMillis = millis() - sendInterval;
}

void loop() {
  unsigned long currentMillis = millis();

  if (currentMillis - previousMillis >= sendInterval) {
    previousMillis = currentMillis;

    float temperature = dht.readTemperature();
    float humidity = dht.readHumidity();

    // Validate sensor readings
    if (isnan(temperature) || isnan(humidity)) {
      Serial.println("DHT11 reading failed!");
      return;
    }

    if (temperature < -40 || temperature > 80 ||
        humidity < 0 || humidity > 100) {
      Serial.println("Invalid sensor reading!");
      return;
    }

    Serial.println("----------------------");
    Serial.print("Temperature: ");
    Serial.print(temperature);
    Serial.println(" °C");

    Serial.print("Humidity: ");
    Serial.print(humidity);
    Serial.println(" %");

    sendDataToGoogleSheets(temperature, humidity);
  }
}

void sendDataToGoogleSheets(float temperature, float humidity) {

  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi disconnected. Reconnecting...");
    WiFi.reconnect();
    return;
  }

  WiFiClientSecure client;
  client.setInsecure();

  HTTPClient http;

  http.setFollowRedirects(HTTPC_FORCE_FOLLOW_REDIRECTS);
  http.setTimeout(20000);

  if (http.begin(client, scriptURL)) {

    http.addHeader("Content-Type", "application/json");

    String jsonData = "{";
    jsonData += "\"temperature\":" + String(temperature, 1) + ",";
    jsonData += "\"humidity\":" + String(humidity, 1);
    jsonData += "}";

    Serial.println("Sending data to Google Sheets...");

    int httpCode = http.POST(jsonData);

    if (httpCode > 0) {
      Serial.print("HTTP Response Code: ");
      Serial.println(httpCode);

      Serial.println("Server Response:");
      Serial.println(http.getString());

    } else {
      Serial.print("HTTP Error: ");
      Serial.println(http.errorToString(httpCode));
    }

    http.end();

  } else {
    Serial.println("Unable to connect to Google Apps Script");
  }
}
