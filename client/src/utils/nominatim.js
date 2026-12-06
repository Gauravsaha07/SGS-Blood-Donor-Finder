const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";
const MIN_REQUEST_INTERVAL_MS = 1050;
const MAX_CACHE_SIZE = 150;

const searchCache = new Map();
const reverseCache = new Map();

let lastRequestAt = 0;
let queueTail = Promise.resolve();

const setBoundedCache = (cache, key, value) => {
  if (cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    cache.delete(oldestKey);
  }
  cache.set(key, value);
};

// Serialize and throttle all Nominatim requests to <= 1 request per second
const scheduleNominatimFetch = (url, signal) => {
  const run = async () => {
    const now = Date.now();
    const waitMs = Math.max(0, MIN_REQUEST_INTERVAL_MS - (now - lastRequestAt));
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
    if (signal?.aborted) {
      throw new DOMException("Aborted", "AbortError");
    }
    lastRequestAt = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    const onAbort = () => controller.abort();
    if (signal) signal.addEventListener("abort", onAbort, { once: true });

    try {
      const headers = {
        Accept: "application/json",
        "Accept-Language": "en-IN,en;q=0.9",
      };
      if (typeof window === "undefined") {
        headers["User-Agent"] = "BloodConnect/1.0 (Emergency Blood Donor Finder)";
      }
      const response = await fetch(url, {
        signal: controller.signal,
        headers,
      });
      if (response.status === 429) {
        throw new Error("Location search is busy. Please wait a moment and try again.");
      }
      if (!response.ok) {
        throw new Error("Unable to fetch location suggestions right now.");
      }
      return await response.json();
    } finally {
      clearTimeout(timeoutId);
      if (signal) signal.removeEventListener("abort", onAbort);
    }
  };

  const task = queueTail.then(run, run);
  queueTail = task.catch(() => {});
  return task;
};

export const extractAddressLabels = (item) => {
  const addr = item?.address || {};
  const city =
    addr.city ||
    addr.town ||
    addr.municipality ||
    addr.city_district ||
    addr.state_district ||
    addr.county ||
    addr.state ||
    "";

  const localityParts = [
    item?.name && item.name !== city ? item.name : null,
    addr.neighbourhood || addr.suburb || addr.quarter || addr.road || addr.village || addr.hamlet,
    city || null,
  ].filter(Boolean);

  // Deduplicate adjacent identical parts
  const uniqueParts = [...new Set(localityParts)];
  const localityLabel =
    uniqueParts.join(", ").slice(0, 140) ||
    String(item?.display_name || "").split(",").slice(0, 3).join(",").trim().slice(0, 140);

  return {
    localityLabel,
    city: String(city).slice(0, 80),
    displayName: item?.display_name || localityLabel,
  };
};

export const searchPlacesNominatim = async (
  query,
  { worldwide = false, signal } = {}
) => {
  const trimmed = String(query || "").trim();
  if (trimmed.length < 3) return [];

  const cacheKey = `${worldwide ? "all" : "in"}:${trimmed.toLowerCase()}`;
  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey);
  }

  const params = new URLSearchParams({
    q: trimmed,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
  });
  if (!worldwide) {
    params.set("countrycodes", "in");
  }

  const data = await scheduleNominatimFetch(`${NOMINATIM_BASE}/search?${params.toString()}`, signal);
  const results = (Array.isArray(data) ? data : []).slice(0, 5).map((item) => {
    const labels = extractAddressLabels(item);
    return {
      id: String(item.place_id),
      lat: Number(Number(item.lat).toFixed(5)),
      lng: Number(Number(item.lon).toFixed(5)),
      ...labels,
    };
  });

  setBoundedCache(searchCache, cacheKey, results);
  return results;
};

export const reverseGeocodeNominatim = async (lat, lng, { signal } = {}) => {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (Number.isNaN(latNum) || Number.isNaN(lngNum)) return null;

  const cacheKey = `${latNum.toFixed(4)},${lngNum.toFixed(4)}`;
  if (reverseCache.has(cacheKey)) {
    return reverseCache.get(cacheKey);
  }

  const params = new URLSearchParams({
    lat: String(latNum),
    lon: String(lngNum),
    format: "jsonv2",
    addressdetails: "1",
    zoom: "16",
  });

  const data = await scheduleNominatimFetch(`${NOMINATIM_BASE}/reverse?${params.toString()}`, signal);
  const labels = extractAddressLabels(data);
  setBoundedCache(reverseCache, cacheKey, labels);
  return labels;
};
