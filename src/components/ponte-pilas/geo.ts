/** Distances and map links. Plain functions, no map library involved. */

export type LatLng = { lat: number; lng: number };

/** Center of Santa Cruz de la Sierra (Plaza 24 de Septiembre). */
export const SANTA_CRUZ_CENTER: LatLng = { lat: -17.7834, lng: -63.1821 };

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in kilometers (haversine). Straight line, not the road distance. */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** "350 m", "1,2 km", "12 km". */
/** "350 m", "1,2 km" (Spanish) or "1.2 km" (English), "13 km". */
export function formatDistance(km: number, lang: "es" | "en" = "es"): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)} m`;
  if (km < 10) return `${lang === "es" ? km.toFixed(1).replace(".", ",") : km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Sorts by distance from `from`, nearest first. Keeps the order when there is no location. */
export function sortByDistance<T extends { location: LatLng }>(items: T[], from: LatLng | null): T[] {
  if (!from) return items;
  return [...items].sort((a, b) => distanceKm(from, a.location) - distanceKm(from, b.location));
}

/** Opens directions in Google Maps (app or web). No API key needed. */
export function directionsUrl(to: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${to.lat},${to.lng}`;
}

/** A pin on OpenStreetMap, for showing a saved pickup location. */
export function mapPinUrl(at: LatLng): string {
  return `https://www.openstreetmap.org/?mlat=${at.lat}&mlon=${at.lng}#map=17/${at.lat}/${at.lng}`;
}

/** True for coordinates inside the greater Santa Cruz area, to catch bad GPS readings. */
export function isNearSantaCruz(at: LatLng): boolean {
  return distanceKm(at, SANTA_CRUZ_CENTER) <= 60;
}
