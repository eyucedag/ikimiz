import { addDays, fromISODate, toISODate, todayISO } from "@/lib/dates";
import type { CalendarEvent } from "@/lib/supabase";

export type Repeat = "none" | "daily" | "weekly" | "monthly" | "yearly";

export const REPEAT_OPTIONS: { key: Repeat; label: string }[] = [
  { key: "none", label: "Tekrar yok" },
  { key: "daily", label: "Her gün" },
  { key: "weekly", label: "Her hafta" },
  { key: "monthly", label: "Her ay" },
  { key: "yearly", label: "Her yıl" },
];

export function repeatLabel(r: string): string {
  return REPEAT_OPTIONS.find((o) => o.key === r)?.label ?? "";
}

/**
 * Etkinlik verilen günde gerçekleşiyor mu?
 * Aylık: başlangıç gününün ay içindeki günü (o gün olmayan aylar atlanır, ör. 31'i).
 * Yıllık: aynı ay ve gün; 29 Şubat, artık olmayan yıllarda 28 Şubat'ta.
 */
export function occursOn(
  event: Pick<CalendarEvent, "event_date" | "repeat">,
  iso: string,
): boolean {
  if (iso < event.event_date) return false;
  if (iso === event.event_date) return true;
  const start = fromISODate(event.event_date);
  const day = fromISODate(iso);
  switch (event.repeat) {
    case "daily":
      return true;
    case "weekly":
      return start.getDay() === day.getDay();
    case "monthly":
      return start.getDate() === day.getDate();
    case "yearly":
      if (
        start.getMonth() === 1 &&
        start.getDate() === 29 &&
        !isLeapYear(day.getFullYear())
      ) {
        // 29 Şubat, şubatın 28 gün çektiği yıllarda 28 Şubat'ta görünür.
        return day.getMonth() === 1 && day.getDate() === 28;
      }
      return (
        start.getDate() === day.getDate() && start.getMonth() === day.getMonth()
      );
    default:
      return false;
  }
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** [from, to] aralığındaki her gün için o güne düşen etkinlikler. */
export function expandRange(
  events: CalendarEvent[],
  fromIso: string,
  toIso: string,
): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (let iso = fromIso; iso <= toIso; iso = addDays(iso, 1)) {
    const list = events.filter((e) => occursOn(e, iso));
    if (list.length) map.set(iso, list);
  }
  return map;
}

/** Bugün ya da sonrasındaki ilk gerçekleşme (yoksa null). */
export function nextOccurrence(
  event: Pick<CalendarEvent, "event_date" | "repeat">,
  fromIso: string,
): string | null {
  if (event.repeat === "none")
    return event.event_date >= fromIso ? event.event_date : null;
  if (event.event_date >= fromIso) return event.event_date;
  // En uzun döngü yıllık (artı payı).
  const limit = toISODate(
    new Date(fromISODate(fromIso).getFullYear() + 8, 11, 31),
  );
  for (let iso = fromIso; iso <= limit; iso = addDays(iso, 1)) {
    if (occursOn(event, iso)) return iso;
  }
  return null;
}

/** İki tarih arasındaki gün farkı (b - a). */
export function daysBetween(aIso: string, bIso: string): number {
  const a = fromISODate(aIso);
  const b = fromISODate(bIso);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** "bugün", "12 gün önce", "5 ay önce", "3 yıl önce" */
export function agoText(iso: string, today = todayISO()): string {
  const days = daysBetween(iso, today);
  if (days <= 0) return "bugün";
  if (days < 31) return `${days} gün önce`;
  const years = Math.floor(days / 365.25);
  if (years >= 1) return `${years} yıl önce`;
  return `${Math.floor(days / 30.44)} ay önce`;
}

/**
 * Birlikteliğin bir sonraki "yuvarlak" günü (100., 200., … ). Birliktelik günü 1. gün sayılır,
 * yani N. gün = tarih + (N - 1). daysLeft = 0 ise bugün.
 */
export function nextMilestone(anniversary: string, today: string, step = 100) {
  const passed = daysBetween(anniversary, today);
  const n = Math.max(step, Math.ceil((passed + 1) / step) * step);
  return { n, date: addDays(anniversary, n - 1), daysLeft: n - 1 - passed };
}
