const EARTH_RADIUS_KM = 6371;

const toRadians = (deg) => (deg * Math.PI) / 180;

export const haversineDistanceKm = (lat1, lng1, lat2, lng2) => {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

export const roundDistanceKm = (km) => Math.round(Number(km) * 10) / 10;

// Deterministic ~250m-420m fuzzing per donor ID so exact coordinates are never revealed
export const fuzzCoordinates = (lng, lat, seedId = "seed") => {
  let hash = 2166136261;
  for (let i = 0; i < seedId.length; i += 1) {
    hash ^= seedId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const angle = ((hash >>> 0) % 360) * (Math.PI / 180);
  const distanceMeters = 220 + ((hash >>> 8) % 180); // 220m to 399m inside a 500m circle
  const latOffset = (distanceMeters * Math.cos(angle)) / 111320;
  const lngOffset =
    (distanceMeters * Math.sin(angle)) / (111320 * Math.max(0.2, Math.cos(toRadians(lat))));

  return {
    lat: Number((lat + latOffset).toFixed(4)),
    lng: Number((lng + lngOffset).toFixed(4)),
  };
};
