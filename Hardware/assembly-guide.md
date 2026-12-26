# Hardware Assembly Guide

## 1. Components Required
1. ESP32 Development Board
2. DHT11 Temperature and Humidity Sensor (3-pin)
3. Breadboard
4. Jumper Wires
5. USB Cable

## 2. Wiring Connections

| DHT11 Sensor | ESP32 |
|---|---|
| VCC | 3V3 |
| DATA | GPIO 16 |
| GND | GND |

## 3. Assembly Steps
1. Place the ESP32 development board and DHT11 sensor on the breadboard.
2. Connect the DHT11 VCC pin to the ESP32 3V3 pin.
3. Connect the DHT11 DATA pin to ESP32 GPIO 16.
4. Connect the DHT11 GND pin to ESP32 GND.
5. Check all wiring connections.
6. Connect the ESP32 to a computer using a USB cable.
7. Upload the ESP32 program using Arduino IDE.

## 4. Testing
Open the Arduino IDE Serial Monitor to check the temperature and humidity readings from the DHT11 sensor.

## 5. Hardware Documentation
Hardware setup photographs and the circuit diagram are provided in this folder.
