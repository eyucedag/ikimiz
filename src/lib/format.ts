/* Bağlantı, fiyat ve fotoğraf tarihi yardımcıları. */

/** Kullanıcının yazdığı adresi düzenler: boşsa null, "www.x.com" → "https://www.x.com"; geçersizse undefined. */
export function normalizeUrl(input: string): string | null | undefined {
  const t = input.trim();
  if (!t) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  if (!/^https?:\/\/[^\s/$.?#][^\s]*$/i.test(withScheme)) return undefined;
  try {
    const u = new URL(withScheme);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".")) return undefined;
    return withScheme;
  } catch {
    return undefined;
  }
}

/** "500", "1.250", "1.250,50", "499,9" → sayı; boşsa null; geçersizse undefined. */
export function parsePrice(input: string): number | null | undefined {
  const t = input.replace(/\s|tl|₺/gi, "");
  if (!t) return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$|^\d+(\.\d{1,2})?$/.test(t)) return undefined;
  // Türkçe: nokta binlik, virgül ondalık. Tek nokta + 1-2 hane ise ondalık say.
  let n: string;
  if (t.includes(",")) n = t.replace(/\./g, "").replace(",", ".");
  else if (/^\d+\.\d{1,2}$/.test(t)) n = t;
  else n = t.replace(/\./g, "");
  const v = Number(n);
  return Number.isFinite(v) && v >= 0 ? v : undefined;
}

/** 1250.5 → "1.250,50 TL", 500 → "500 TL" */
export function formatPrice(v: number): string {
  const hasCents = Math.round(v * 100) % 100 !== 0;
  return `${v.toLocaleString("tr-TR", { minimumFractionDigits: hasCents ? 2 : 0, maximumFractionDigits: 2 })} TL`;
}

/**
 * Fotoğrafın EXIF çekim tarihi ("2021:02:14 18:30:05") → "2021-02-14".
 * DateTimeOriginal yoksa DateTimeDigitized / DateTime denenir; geçersizse null.
 */
export function exifDate(exif: Record<string, unknown> | null | undefined): string | null {
  if (!exif) return null;
  const nested = (exif["{Exif}"] ?? {}) as Record<string, unknown>;
  const raw = [exif.DateTimeOriginal, nested.DateTimeOriginal, exif.DateTimeDigitized, nested.DateTimeDigitized, exif.DateTime].find(
    (v) => typeof v === "string",
  ) as string | undefined;
  const m = raw?.match(/^(\d{4})[:-](\d{2})[:-](\d{2})/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}
