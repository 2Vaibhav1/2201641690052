// LoggingMiddleware/logger.js
require("dotenv").config();
const axios = require("axios");

const EVAL_BASE = process.env.EVAL_BASE_URL || "http://20.244.56.144";
const LOG_ENDPOINT = `${EVAL_BASE}/evaluation-service/logs`;

let token = process.env.EVAL_TOKEN || null;

// send log to evaluation server
async function sendLog(stack, level, pkg, message) {
  try {
    if (!token) return;
    await axios.post(
      LOG_ENDPOINT,
      {
        stack,
        level,
        package: pkg,
        message,
      },
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
  } catch (err) {
    // don't crash app if logging fails
  }
}

// Express middleware: log every request
function loggerMiddleware(req, res, next) {
  sendLog("backend", "info", "route", `${req.method} ${req.url}`);
  next();
}

// helper function to log manually
async function Log(stack, level, pkg, message) {
  return await sendLog(stack, level, pkg, message);
}

module.exports = { loggerMiddleware, Log };
