/* Yılımız: ilişki yıllarına (ya da takvim yıllarına) göre dönemler ve küçük hesaplar. */

import { addDays } from "@/lib/dates";

export type YearRange = { key: string; label: string; start: string; end: string; current: boolean };

function addYears(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  // 29 Şubat → artık olmayan yılda 28 Şubat
  const year = y + n;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const day = m === 2 && d === 29 && !leap ? 28 : d;
  return `${year}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Birliktelik tarihi varsa: "1. yılımız" (14.02.2021 – 13.02.2022), … bugünü içeren yıla kadar; en yenisi başta.
 * Yoksa takvim yılları (ilk kaydın yılından bu yıla).
 */
export function yearRanges(anniversary: string | null, today: string, firstYear?: number): YearRange[] {
  const out: YearRange[] = [];
  if (anniversary && anniversary <= today) {
    for (let i = 0; ; i++) {
      const start = addYears(anniversary, i);
      if (start > today) break;
      const end = addDays(addYears(anniversary, i + 1), -1);
      out.push({ key: start, label: `${i + 1}. yılımız`, start, end, current: today <= end });
    }
  } else {
    const thisYear = Number(today.slice(0, 4));
    for (let y = Math.min(firstYear ?? thisYear, thisYear); y <= thisYear; y++) {
      out.push({ key: String(y), label: String(y), start: `${y}-01-01`, end: `${y}-12-31`, current: y === thisYear });
    }
  }
  return out.reverse();
}

/** En çok tekrar eden değer ve sayısı (ör. günün şarkılarında en sevilen sanatçı). */
export function topValue(values: (string | null | undefined)[]): { value: string; count: number } | null {
  const m = new Map<string, { value: string; count: number }>();
  for (const v of values) {
    if (!v?.trim()) continue;
    const k = v.trim().toLocaleLowerCase("tr");
    const cur = m.get(k) ?? { value: v.trim(), count: 0 };
    cur.count++;
    m.set(k, cur);
  }
  let best: { value: string; count: number } | null = null;
  for (const x of m.values()) if (!best || x.count > best.count) best = x;
  return best;
}

/** Dönemin gün sayısı (bitişi bugünü geçiyorsa bugüne kadar). */
export function daysIn(range: YearRange, today: string) {
  const end = range.end < today ? range.end : today;
  const a = Date.UTC(+range.start.slice(0, 4), +range.start.slice(5, 7) - 1, +range.start.slice(8, 10));
  const b = Date.UTC(+end.slice(0, 4), +end.slice(5, 7) - 1, +end.slice(8, 10));
  return Math.max(0, Math.round((b - a) / 86_400_000) + 1);
}
