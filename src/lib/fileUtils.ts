/* Dosya, ses ve yer kayıtları için saf yardımcılar (birim testli). */

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_VOICE_MS = 3 * 60 * 1000;

/** Ortak dosyalarda kabul edilen türler (depo kuralıyla aynı). */
export const DOCUMENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/gif",
];

const EXT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
  gif: "image/gif",
};

/** Seçicinin verdiği tür boş ya da genelse uzantıdan tahmin eder; desteklenmiyorsa null. */
export function resolveMime(name: string, mime?: string | null): string | null {
  if (mime && DOCUMENT_TYPES.includes(mime)) return mime;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TYPES[ext] ?? null;
}

/** "application/pdf" → "PDF", Word → "Word", görsel → "Görsel" */
export function fileTypeLabel(mime: string | null | undefined): string {
  if (!mime) return "Dosya";
  if (mime === "application/pdf") return "PDF";
  if (mime.includes("word")) return "Word";
  if (mime.startsWith("image/")) return "Görsel";
  return "Dosya";
}

export function fileTypeIcon(mime: string | null | undefined): string {
  const l = fileTypeLabel(mime);
  return l === "PDF" ? "📕" : l === "Word" ? "📘" : l === "Görsel" ? "🖼️" : "📄";
}

/** 532 → "532 B", 1536 → "1,5 KB", 2_400_000 → "2,3 MB" */
export function formatBytes(n: number | null | undefined): string {
  if (n === null || n === undefined) return "";
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} KB`;
  return `${(kb / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB`;
}

/** Depo yolu için güvenli dosya adı: Türkçe harfler sadeleşir, boşluk "-" olur, uzantı korunur. */
export function safeFileName(name: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "I", ö: "o", ş: "s", ü: "u", Ç: "C", Ğ: "G", Ö: "O", Ş: "S", Ü: "U" };
  const cleaned = name
    .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => map[c] ?? c)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/-\./g, ".")
    .replace(/^[-.]+|[-.]+$/g, "")
    .replace(/\.{2,}/g, ".");
  return (cleaned || "dosya").slice(-80);
}

/** Görünen ad önerisi: uzantısız dosya adı. */
export function displayNameFromFile(name: string): string {
  const base = name.replace(/\.[A-Za-z0-9]{1,5}$/, "").trim();
  return (base || name).slice(0, 120);
}

/** 65_000 ms → "1:05" */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** "41.0082, 28.9784" ya da "41,0082 28,9784" → { lat, lng }; boşsa null; geçersizse undefined. */
export function parseLatLng(input: string): { lat: number; lng: number } | null | undefined {
  const t = input.trim();
  if (!t) return null;
  const m = t.match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return undefined;
  const lat = Number(m[1].replace(",", "."));
  const lng = Number(m[2].replace(",", "."));
  if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) return undefined;
  return { lat, lng };
}

/** Haritada tüm noktaları içine alan bölge (biraz pay bırakarak). */
export function regionFor(points: { lat: number; lng: number }[]) {
  if (!points.length) return { latitude: 39.0, longitude: 35.0, latitudeDelta: 12, longitudeDelta: 18 }; // Türkiye
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.05, (maxLat - minLat) * 1.4),
    longitudeDelta: Math.max(0.05, (maxLng - minLng) * 1.4),
  };
}

/** Android'de adım sayacı yalnızca uygulama açıkken sayar: gün içinde biriken sayıyı tutar. */
export function addSteps(stored: { date: string; steps: number } | null, today: string, delta: number) {
  const base = stored && stored.date === today ? stored.steps : 0;
  return { date: today, steps: Math.min(200000, base + Math.max(0, Math.round(delta))) };
}
