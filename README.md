# URL Shortener Microservice

## Roll Number
2201641690052

## Overview
This repository contains two parts:
- **LoggingMiddleware/** → A reusable logging module that captures and sends structured logs to an external evaluation API.
- **BackendTestSubmission/** → A backend microservice that implements URL shortening functionality.

The service allows creating short URLs, redirecting them to the original long URLs, and retrieving statistics (total clicks, timestamps, etc.). It is integrated with the logging middleware.

---

## Features
- Create short URLs with optional custom shortcode.
- Redirect shortened URLs to the original long URL.
- Expiry support (default 30 minutes if not provided).
- Retrieve statistics for a shortcode (click count, timestamps, referrer, user agent).
- Logging middleware integrated for request/response logging.

---

## Tech Stack
- **Node.js** with **Express.js** for backend service.
- **dotenv** for environment configuration.
- **Postman/Browser** for testing and evidence capture.

---

## How to Run
```bash
# go to backend folder
cd BackendTestSubmission

# install dependencies
npm install

# configure .env file with token (not committed)
PORT=3000
EVAL_TOKEN=<your_token_here>

# start server
node index.js
