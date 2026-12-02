/* Konum hesapları: mesafe, yön, güvercin uçuş süresi. */

export type LatLng = { lat: number; lng: number };

const R = 6371; // km
const rad = (d: number) => (d * Math.PI) / 180;

/** İki nokta arası büyük daire mesafesi (km). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** a'dan b'ye pusula yönü (0 = kuzey, saat yönünde derece). */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** "350 m", "4,2 km", "1.250 km"; çok yakınsa null (yan yanasınız). */
export function formatDistance(km: number): string | null {
  if (km < 0.05) return null;
  if (km < 1) return `${Math.round((km * 1000) / 10) * 10} m`;
  if (km < 10) return `${km.toFixed(1).replace(".", ",")} km`;
  return `${Math.round(km).toLocaleString("tr-TR")} km`;
}

/** Ekrandaki ok açısı: partnerin yönü, telefonun baktığı yöne göre. Pusula yoksa kuzeye göre. */
export function arrowAngle(bearing: number, heading: number | null): number {
  return (((bearing - (heading ?? 0)) % 360) + 360) % 360;
}

export const DEFAULT_FLIGHT_MINUTES = 30;
const PIGEON_KMH = 80;

/**
 * Güvercin uçuş süresi (dakika): ~80 km/sa, en az 5 dakika, en fazla 2 gün.
 * Mesafe bilinmiyorsa varsayılan 30 dakika.
 */
export function flightMinutes(km: number | null): number {
  if (km === null || !Number.isFinite(km)) return DEFAULT_FLIGHT_MINUTES;
  return Math.max(5, Math.min(48 * 60, Math.round((km / PIGEON_KMH) * 60)));
}

/** "25 dakika", "3 saat 10 dakika", "1 gün 2 saat" */
export function formatDuration(minutes: number): string {
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d} gün`);
  if (h) parts.push(`${h} saat`);
  if (m && !d) parts.push(`${m} dakika`);
  return parts.join(" ") || "1 dakika";
}
