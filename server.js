const express = require("express");
const http = require("http");
const axios = require("axios");
const fs = require("fs");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

/* ================= CONFIG ================= */

const LOG_FILE = "system.log";

const TELEGRAM_TOKEN = "8742336357:AAEIfn6Hx4BkYAqZGfXoF2RZnvtX3yahGUM";  // 🔁 replace
const CHAT_ID = "1721235074";              // 🔁 replace

/* ================= TELEGRAM ALERT ================= */

async function sendAlert(message) {
  try {
    const res = await axios.post(
      `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`,
      {
        chat_id: CHAT_ID,
        text: message
      }
    );
    console.log("✅ Alert sent:", res.data.ok);
  } catch (err) {
    console.error("❌ Alert error:", err.response?.data || err.message);
  }
}

/* ================= LOG WATCHER ================= */

fs.watch(LOG_FILE, async (eventType) => {
  if (eventType === "change") {
    console.log("📡 Log file updated!");

    try {
      const logs = fs.readFileSync(LOG_FILE, "utf-8");

      // Get last 5 lines
      const lastLines = logs.split("\n").slice(-5).join("\n");

      console.log("📄 Logs:\n", lastLines);

      /* ===== AI ANALYSIS ===== */
      const aiResponse = await axios.post("http://localhost:11434/api/generate", {
        model: "llama3",
        prompt: `
You are a system administrator.
Analyze this log and provide:
- Issue
- Cause
- Solution

Logs:
${lastLines}
        `,
        stream: false
      });

      const analysis = aiResponse.data.response || "No AI response";

      console.log("🧠 AI Analysis:\n", analysis);

      /* ===== ALERT DETECTION ===== */
      const lowerLogs = lastLines.toLowerCase();

      const isCritical =
        lowerLogs.includes("error") ||
        lowerLogs.includes("failed") ||
        lowerLogs.includes("critical");

      console.log("🚨 Is Critical:", isCritical);

      if (isCritical) {
        await sendAlert(`🚨 ALERT!\n\n${lastLines}`);
      }

      /* ===== SEND TO FRONTEND ===== */
      io.emit("logUpdate", {
        logs: lastLines,
        analysis: analysis
      });

    } catch (err) {
      console.error("❌ Error processing logs:", err.message);
    }
  }
});

/* ================= SOCKET.IO ================= */

io.on("connection", (socket) => {
  console.log("🟢 Client connected");
});

/* ================= START SERVER ================= */

server.listen(3000, () => {
  console.log("🚀 Server running on http://localhost:3000");
});

/* ================= INITIAL TRIGGER ================= */
// Forces first update (important)
setTimeout(() => {
  fs.appendFileSync(LOG_FILE, "\nSystem initialized");
}, 2000);



const os = require("os");

// Send metrics every 2 seconds
setInterval(() => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();

  const memoryUsage = ((totalMem - freeMem) / totalMem) * 100;

  const cpuLoad = os.loadavg()[0] * 100; // approximate

  io.emit("metrics", {
    cpu: cpuLoad.toFixed(2),
    memory: memoryUsage.toFixed(2),
    time: new Date().toLocaleTimeString()
  });

}, 2000);