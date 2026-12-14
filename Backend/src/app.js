import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import timelineRoutes from "./routes/timelineRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

const allowedOrigins = String(env.clientUrl || "")
  .split(",")
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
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
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", service: "ChronoBox API" });
});

app.use("/api/sessions", sessionRoutes);
app.use("/api/timeline", timelineRoutes);

app.use(errorHandler);

export default app;