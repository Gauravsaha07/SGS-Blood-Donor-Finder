import axios from "axios";
import { env } from "../config/env.js";
import { haversineDistanceKm, roundDistanceKm } from "../utils/geo.js";

const AVERAGE_CITY_SPEED_KMH = 26;

const estimateEtaMinutes = (distanceKm) => {
  return Math.max(3, Math.round((distanceKm / AVERAGE_CITY_SPEED_KMH) * 60));
};

export const getDistanceEstimates = async (originLat, originLng, destinations) => {
  const fallback = destinations.map((dest) => {
    const straightKm = haversineDistanceKm(originLat, originLng, dest.lat, dest.lng);
    return {
      id: dest.id,
      distanceKm: roundDistanceKm(straightKm),
      etaMinutes: estimateEtaMinutes(straightKm),
      source: "haversine",
    };
  });

  if (!env.MAPS_ENABLED || destinations.length === 0) {
    return fallback;
  }

  try {
    const batch = destinations.slice(0, 25);
    const destParam = batch.map((d) => `${d.lat},${d.lng}`).join("|");
    const response = await axios.get("https://maps.googleapis.com/maps/api/distancematrix/json", {
      params: {
        origins: `${originLat},${originLng}`,
        destinations: destParam,
        mode: "driving",
        key: env.GOOGLE_MAPS_API_KEY,
      },
      timeout: 4000,
    });

    const elements = response.data?.rows?.[0]?.elements;
    if (response.data?.status !== "OK" || !Array.isArray(elements)) {
      return fallback;
    }

    return fallback.map((item, idx) => {
      const el = elements[idx];
      if (el && el.status === "OK" && el.distance?.value >= 0 && el.duration?.value >= 0) {
        return {
          id: item.id,
          distanceKm: roundDistanceKm(el.distance.value / 1000),
          etaMinutes: Math.max(1, Math.round(el.duration.value / 60)),
          source: "google_distance_matrix",
        };
      }
      return item;
    });
  } catch {
    return fallback;
  }
};
