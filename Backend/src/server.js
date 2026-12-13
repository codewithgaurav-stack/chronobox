import express from "express";
import cors from "cors";

const app = express();

const DEFAULT_CLIENT_URL = "https://chronobox-frontend.onrender.com";

const rawClientUrls = process.env.CLIENT_URL || DEFAULT_CLIENT_URL;
const allowedOrigins = rawClientUrls
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server / Postman / curl requests without Origin header
      if (!origin) return callback(null, true);

      const normalizedOrigin = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json());

// ...baaki routes yahan rahenge

export default app;