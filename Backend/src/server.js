import express from "express";
import cors from "cors";

const app = express();

const rawClientUrl =
  process.env.CLIENT_URL || "https://chronobox-frontend.onrender.com";
const allowedOrigin = rawClientUrl.replace(/\/$/, "");

app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

app.use(express.json());

// ...baaki routes yahan rahenge

export default app;