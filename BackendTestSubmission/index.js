// BackendTestSubmission/index.js
require("dotenv").config();
const express = require("express");
const { loggerMiddleware, Log } = require("../LoggingMiddleware/logger");

const app = express();
app.use(express.json());

// MUST be the first middleware per requirement
app.use(loggerMiddleware);

// In-memory store
// map: shortcode -> { url, createdAt, expiry, shortLink, clicks: [ { timestamp, ip, referrer, ua } ] }
const store = new Map();

// Helpers
function isValidURL(s) {
  try {
    new URL(s);
    return true;
  } catch (e) {
    return false;
  }
}
function generateShortcode(len = 6) {
  return Math.random()
    .toString(36)
    .substring(2, 2 + len);
}
function nowISO() {
  return new Date().toISOString();
}

// CREATE short url
app.post("/shorturls", async (req, res) => {
  try {
    const { url, validity, shortcode } = req.body;
    if (!url || typeof url !== "string" || !isValidURL(url)) {
      await Log("backend", "error", "handler", "create_invalid_url");
      return res.status(400).json({ error: "Invalid url" });
    }

    const validityMins = Number.isInteger(validity)
      ? validity
      : typeof validity === "number"
      ? Math.floor(validity)
      : 30;
    const expiryDate = new Date(Date.now() + validityMins * 60000);

    let code = shortcode && String(shortcode).trim();
    if (code) {
      // validate allowed pattern
      if (!/^[A-Za-z0-9_-]{3,30}$/.test(code)) {
        await Log("backend", "error", "handler", "create_invalid_shortcode");
        return res.status(400).json({ error: "Invalid shortcode format" });
      }
      if (store.has(code)) {
        await Log(
          "backend",
          "warn",
          "handler",
          `create_shortcode_conflict:${code}`
        );
        return res.status(409).json({ error: "shortcode already exists" });
      }
    } else {
      // generate unique
      let tries = 0;
      do {
        code = generateShortcode(6 + Math.floor(tries / 10));
        tries++;
      } while (store.has(code) && tries < 100);
      if (store.has(code)) {
        await Log("backend", "fatal", "handler", "create_shortcode_collision");
        return res
          .status(500)
          .json({ error: "Could not generate unique shortcode" });
      }
    }

    const shortLink = `${req.protocol}://${req.get("host")}/${code}`;
    const record = {
      url,
      createdAt: nowISO(),
      expiry: expiryDate.toISOString(),
      shortLink,
      clicks: [],
    };
    store.set(code, record);

    await Log("backend", "info", "handler", `shorturl_created:${code}`);
    return res.status(201).json({ shortLink, expiry: record.expiry });
  } catch (err) {
    await Log(
      "backend",
      "fatal",
      "handler",
      `create_error:${err && err.message}`
    );
    return res.status(500).json({ error: "internal_server_error" });
  }
});

// STATS endpoint: retrieve short URL statistics
app.get("/shorturls/:code", async (req, res) => {
  try {
    const code = req.params.code;
    if (!code) return res.status(400).json({ error: "code required" });
    const rec = store.get(code);
    if (!rec) {
      await Log("backend", "warn", "handler", `stats_not_found:${code}`);
      return res.status(404).json({ error: "Not found" });
    }
    return res.json({
      shortcode: code,
      originalUrl: rec.url,
      createdAt: rec.createdAt,
      expiry: rec.expiry,
      totalClicks: rec.clicks.length,
      clicks: rec.clicks,
    });
  } catch (err) {
    await Log(
      "backend",
      "error",
      "handler",
      `stats_error:${err && err.message}`
    );
    return res.status(500).json({ error: "internal_server_error" });
  }
});

// REDIRECT route: must be after /shorturls to avoid collision
app.get("/:code", async (req, res) => {
  try {
    const code = req.params.code;
    const rec = store.get(code);
    if (!rec) {
      await Log("backend", "warn", "handler", `redirect_not_found:${code}`);
      return res.status(404).json({ error: "Not found" });
    }
    if (new Date(rec.expiry) < new Date()) {
      await Log("backend", "warn", "handler", `redirect_expired:${code}`);
      return res.status(410).json({ error: "Expired" });
    }

    // record click
    const click = {
      timestamp: nowISO(),
      ip:
        req.headers["x-forwarded-for"] ||
        req.ip ||
        req.connection.remoteAddress,
      referrer: req.get("referer") || null,
      userAgent: req.get("user-agent") || null,
    };
    rec.clicks.push(click);
    await Log("backend", "info", "handler", `redirect_click:${code}`);

    return res.redirect(rec.url);
  } catch (err) {
    await Log(
      "backend",
      "fatal",
      "handler",
      `redirect_error:${err && err.message}`
    );
    return res.status(500).json({ error: "internal_server_error" });
  }
});

// generic error handler
app.use(async (err, req, res, next) => {
  await Log(
    "backend",
    "error",
    "handler",
    `unhandled_error:${err && err.message}`
  );
  res.status(500).json({ error: "internal_server_error" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
