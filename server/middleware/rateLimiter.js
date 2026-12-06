import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

const noopLimiter = (_req, _res, next) => next();

const makeLimiter = (options) => {
  if (!env.RATE_LIMIT_ENABLED) {
    return noopLimiter;
  }
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: options.message || "Too many requests. Please try again shortly.",
        code: "RATE_LIMIT_EXCEEDED",
      });
    },
    ...options,
  });
};

export const apiLimiter = makeLimiter({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  message: "Too many API requests. Please slow down and try again shortly.",
});

export const authLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many authentication attempts. Please wait 15 minutes before trying again.",
});

export const otpLimiter = makeLimiter({
  windowMs: 10 * 60 * 1000,
  max: 15,
  message: "Too many OTP requests. Please wait a few minutes before retrying.",
});

export const aiInsightsLimiter = makeLimiter({
  windowMs: 5 * 60 * 1000,
  max: 30,
  message: "AI insights rate limit reached. Please wait a moment.",
});
