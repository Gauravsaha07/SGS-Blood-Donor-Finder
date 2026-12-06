const SCRIPT_TAG_REGEX = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi;
const EVENT_HANDLER_REGEX = /\son\w+\s*=\s*(['"]).*?\1/gi;
const ANGLE_BRACKETS_REGEX = /[<>]/g;

export const sanitizeText = (value) => {
  if (typeof value !== "string") return value;
  return value
    .replace(SCRIPT_TAG_REGEX, "")
    .replace(EVENT_HANDLER_REGEX, "")
    .replace(ANGLE_BRACKETS_REGEX, "")
    .trim();
};

export const sanitizeObjectInPlace = (target) => {
  if (!target || typeof target !== "object") return target;

  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i += 1) {
      if (typeof target[i] === "string") {
        target[i] = target[i].replace(SCRIPT_TAG_REGEX, "");
      } else if (target[i] && typeof target[i] === "object") {
        sanitizeObjectInPlace(target[i]);
      }
    }
    return target;
  }

  for (const key of Object.keys(target)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete target[key];
      continue;
    }
    const val = target[key];
    if (typeof val === "string") {
      // Preserve password characters untouched; strip script tags elsewhere
      if (!key.toLowerCase().includes("password")) {
        target[key] = val.replace(SCRIPT_TAG_REGEX, "");
      }
    } else if (val && typeof val === "object") {
      sanitizeObjectInPlace(val);
    }
  }
  return target;
};

export const sanitizeRequestMiddleware = (req, _res, next) => {
  if (req.body && typeof req.body === "object") {
    sanitizeObjectInPlace(req.body);
  }
  if (req.params && typeof req.params === "object") {
    sanitizeObjectInPlace(req.params);
  }
  if (req.query && typeof req.query === "object") {
    sanitizeObjectInPlace(req.query);
  }
  next();
};
