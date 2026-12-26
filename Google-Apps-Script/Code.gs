
function doGet(e) {
  return ContentService
    .createTextOutput("BVI3114 Mini Project IoT is running!")
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  const lock = LockService.getScriptLock();

  try {
    lock.waitLock(10000);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName("SensorData");

    if (!sheet) {
      throw new Error("SensorData sheet not found");
    }

    const payload = JSON.parse(e.postData.contents);

    const temperature = Number(payload.temperature);
    const humidity = Number(payload.humidity);

    if (
      !Number.isFinite(temperature) ||
      !Number.isFinite(humidity) ||
      temperature < -40 || temperature > 80 ||
      humidity < 0 || humidity > 100
    ) {
      throw new Error("Invalid sensor readings");
    }

    const timestamp = new Date();

    sheet.appendRow([
      timestamp,
      temperature,
      humidity
    ]);

    logSystemEvent(
  "Sensor",
  "Temperature: " + temperature + "°C, Humidity: " + humidity + "%",
  "Success"
  );

    return ContentService
      .createTextOutput(JSON.stringify({
        status: "success",
        temperature: temperature,
        humidity: humidity,
        timestamp: timestamp
      }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({
        status: "error",
        message: error.message
      }))
      .setMimeType(ContentService.MimeType.JSON);

  } finally {
    lock.releaseLock();
  }
}

function generateForecasts() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sensorSheet = ss.getSheetByName("SensorData");
  let forecastSheet = ss.getSheetByName("Forecasts");

  if (!sensorSheet) {
    throw new Error("SensorData sheet not found.");
  }

  if (!forecastSheet) {
    forecastSheet = ss.insertSheet("Forecasts");
  }

  const WINDOW_SIZE = 36;
  const INTERVAL_MINUTES = 10;
  const FORECAST_STEPS = 144; // 24 hours

  const headers = [
    "Forecast Timestamp",
    "Generated At",
    "Horizon (Hours)",
    "Temperature Forecast (°C)",
    "Temperature Lower Bound",
    "Temperature Upper Bound",
    "Humidity Forecast (%)",
    "Humidity Lower Bound",
    "Humidity Upper Bound"
  ];

  // Read historical sensor data
  const lastRow = sensorSheet.getLastRow();

  if (lastRow < 3) {
    throw new Error("Need at least 2 sensor readings.");
  }

  const data = sensorSheet
    .getRange(2, 1, lastRow - 1, 3)
    .getValues();

  // Keep valid readings only
const validData = data
  .map(row => {
    const timestamp = row[0] instanceof Date
      ? row[0]
      : new Date(row[0]);

    const temperature = Number(row[1]);
    const humidity = Number(row[2]);

    return [
      timestamp,
      temperature,
      humidity
    ];
  })
  .filter(row => {
    return !isNaN(row[0].getTime()) &&
      Number.isFinite(row[1]) &&
      Number.isFinite(row[2]);
  });
  
  if (validData.length < 2) {
    throw new Error("Not enough valid sensor readings.");
  }

  // Sort by timestamp
  validData.sort((a, b) => a[0] - b[0]);

  // Select latest 36 readings (or fewer if unavailable)
  const recentData = validData.slice(-WINDOW_SIZE);

  const temperatures = recentData.map(row => Number(row[1]));
  const humidities = recentData.map(row => Number(row[2]));

  // Calculate SMA
  const tempSMA = calculateSMA(temperatures);
  const humiditySMA = calculateSMA(humidities);

  // Calculate standard deviation
  const tempSD = calculateSD(temperatures);
  const humiditySD = calculateSD(humidities);

  const lastTimestamp = recentData[recentData.length - 1][0];
  const generatedAt = new Date();

  const forecastRows = [];

  // Generate forecast for the next 24 hours
  for (let step = 1; step <= FORECAST_STEPS; step++) {

    const futureTimestamp = new Date(
      lastTimestamp.getTime() +
      step * INTERVAL_MINUTES * 60 * 1000
    );

    const horizonHours =
      step * INTERVAL_MINUTES / 60;

    // Approximate 95% confidence interval
    const tempMargin =
      1.96 * tempSD * Math.sqrt(step);

    const humidityMargin =
      1.96 * humiditySD * Math.sqrt(step);

    const tempLower = tempSMA - tempMargin;
    const tempUpper = tempSMA + tempMargin;

    const humidityLower = Math.max(
      0,
      humiditySMA - humidityMargin
    );

    const humidityUpper = Math.min(
      100,
      humiditySMA + humidityMargin
    );

    forecastRows.push([
      futureTimestamp,
      generatedAt,
      horizonHours,
      tempSMA,
      tempLower,
      tempUpper,
      humiditySMA,
      humidityLower,
      humidityUpper
    ]);
  }

  // Clear previous forecast results
  forecastSheet.clearContents();

  // Insert headers
  forecastSheet
    .getRange(1, 1, 1, headers.length)
    .setValues([headers]);

  // Insert new forecast results
  forecastSheet
    .getRange(2, 1, forecastRows.length, headers.length)
    .setValues(forecastRows);

  // Format columns
  forecastSheet.getRange("A:B")
    .setNumberFormat("dd/MM/yyyy HH:mm:ss");

  forecastSheet.getRange("C:C")
    .setNumberFormat("0.00");

  forecastSheet.getRange("D:I")
    .setNumberFormat("0.00");

  forecastSheet.autoResizeColumns(1, headers.length);

  Logger.log("SMA forecasting completed.");
  Logger.log("Temperature SMA: " + tempSMA);
  Logger.log("Humidity SMA: " + humiditySMA);

  logSystemEvent(
  "Forecast",
  "SMA forecasting completed successfully.",
  "Success"
);
}


// Calculate Simple Moving Average
function calculateSMA(values) {
  const total = values.reduce((sum, value) => sum + value, 0);
  return total / values.length;
}


// Calculate sample standard deviation
function calculateSD(values) {
  if (values.length < 2) return 0;

  const mean = calculateSMA(values);

  const squaredDifferences = values.map(value =>
    Math.pow(value - mean, 2)
  );

  const variance =
    squaredDifferences.reduce((sum, value) => sum + value, 0) /
    (values.length - 1);

  return Math.sqrt(variance);
}

function testGeminiConnection() {
  const apiKey = PropertiesService
    .getScriptProperties()
    .getProperty("GEMINI_API_KEY");

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY tidak dijumpai.");
  }

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

  const payload = {
    contents: [{
      parts: [{
        text: "Reply exactly: Gemini AI connection successful."
      }]
    }]
  };

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: {
      "x-goog-api-key": apiKey
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const status = response.getResponseCode();
  const result = response.getContentText();

  Logger.log("HTTP Status: " + status);

  if (status !== 200) {
    throw new Error(result);
  }

  const data = JSON.parse(result);
  const answer = data.candidates[0].content.parts
    .map(part => part.text || "")
    .join("");

  Logger.log(answer);
}

function generateAIInsights() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const sensorSheet = ss.getSheetByName("SensorData");
  const forecastSheet = ss.getSheetByName("Forecasts");
  let aiSheet = ss.getSheetByName("AI_Insights");

  if (!sensorSheet || !forecastSheet) {
    throw new Error("SensorData atau Forecasts sheet tidak dijumpai.");
  }

  if (!aiSheet) {
    aiSheet = ss.insertSheet("AI_Insights");
  }

  const sensorData = sensorSheet.getDataRange().getValues();
  const forecastData = forecastSheet.getDataRange().getValues();

  if (sensorData.length < 2) {
    throw new Error("Tiada data sensor untuk dianalisis.");
  }

  // Get latest 12 sensor readings
  const readings = sensorData.slice(1)
    .filter(row =>
      row[0] && !isNaN(Number(row[1])) &&
      !isNaN(Number(row[2]))
    )
    .slice(-12);

  if (readings.length === 0) {
    throw new Error("Data sensor tidak sah.");
  }

  const latest = readings[readings.length - 1];

  const temperature = Number(latest[1]);
  const humidity = Number(latest[2]);

  const avgTemp = readings.reduce(
    (sum, row) => sum + Number(row[1]), 0
  ) / readings.length;

  const avgHumidity = readings.reduce(
    (sum, row) => sum + Number(row[2]), 0
  ) / readings.length;

  // Get forecast for 1, 6 and 24 hours
  function getForecast(hour) {
    const row = forecastData.slice(1).find(
      r => Math.abs(Number(r[2]) - hour) < 0.001
    );

    if (!row) return "Not available";

    return "Temperature: " + row[3] +
      " °C, Humidity: " + row[6] + " %";
  }

  const forecast1h = getForecast(1);
  const forecast6h = getForecast(6);
  const forecast24h = getForecast(24);

  const prompt = `
You are an AI assistant for an IoT Temperature and Humidity Monitoring System.

Analyze the following sensor data.

LATEST SENSOR READING:
Temperature: ${temperature} °C
Humidity: ${humidity} %

AVERAGE OF LAST 12 READINGS:
Average Temperature: ${avgTemp.toFixed(2)} °C
Average Humidity: ${avgHumidity.toFixed(2)} %

SMA FORECAST:
1 Hour: ${forecast1h}
6 Hours: ${forecast6h}
24 Hours: ${forecast24h}

Provide the analysis in simple Bahasa Melayu.

Include these sections:
1. Current Condition
2. Temperature Trend
3. Humidity Trend
4. Forecast Analysis
5. Recommendations

Give practical observations and recommendations.
Do not invent sensor readings.
Mention that forecasts are estimates based on Simple Moving Average (SMA).
`;

  const apiKey = PropertiesService
    .getScriptProperties()
    .getProperty("GEMINI_API_KEY");

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY tidak dijumpai.");
  }

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

  const payload = {
    contents: [{
      parts: [{ text: prompt }]
    }]
  };

  const response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    headers: {
      "x-goog-api-key": apiKey
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  const status = response.getResponseCode();
  const result = JSON.parse(response.getContentText());

  if (status !== 200) {
    throw new Error(JSON.stringify(result));
  }

  const analysis = result.candidates[0].content.parts
    .map(part => part.text || "")
    .join("");

  // Create headers if sheet is empty
  if (aiSheet.getLastRow() === 0) {
    aiSheet.appendRow([
      "Generated At",
      "Temperature (°C)",
      "Humidity (%)",
      "AI Analysis"
    ]);
  }

  aiSheet.appendRow([
    new Date(),
    temperature,
    humidity,
    analysis
  ]);

  logSystemEvent(
  "AI Analysis",
  "Gemini AI analysis completed successfully.",
  "Success"
);

  Logger.log("Gemini AI analysis completed.");
  Logger.log(analysis);
}

function logSystemEvent(eventType, details, status) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("SystemLog");

  if (!sheet) {
    throw new Error("SystemLog sheet not found.");
  }

  sheet.appendRow([
    new Date(),
    eventType,
    details,
    status
  ]);
}
