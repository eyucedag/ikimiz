import { addDays, fromISODate } from "@/lib/dates";
import { daysBetween, expandRange, nextOccurrence } from "@/lib/recurrence";
import {
  kindInfo,
  nextSpecial,
  ordinalOn,
  type SpecialDay,
} from "@/lib/specialDayUtils";
import type { CalendarEvent } from "@/lib/supabase";

export type UpcomingItem = {
  key: string;
  date: string;
  daysLeft: number;
  title: string;
  emoji: string;
  time: string | null;
  location: string | null;
  kind: "event" | "special" | "anniversary";
  id?: string;
};

/**
 * Yaklaşanlar (doküman 4): bugün ve sonraki 6 gün. Takvim etkinlikleri (tekrarlar dahil),
 * doğum günleri / özel günler ve ilişki yıl dönümü birlikte; en yakın önce, aynı günde
 * tüm gün olanlar saatlilerden önce.
 */
export function upcomingItems(
  events: CalendarEvent[],
  specials: SpecialDay[],
  anniversary: string | null,
  today: string,
  days = 7,
): UpcomingItem[] {
  const end = addDays(today, days - 1);
  const items: UpcomingItem[] = [];

  for (const [date, list] of expandRange(events, today, end)) {
    for (const e of list) {
      items.push({
        key: `e:${e.id}:${date}`,
        date,
        daysLeft: daysBetween(today, date),
        title: e.title,
        emoji: "📅",
        time: e.start_time ? e.start_time.slice(0, 5) : null,
        location: e.location ?? null,
        kind: "event",
        id: e.id,
      });
    }
  }

  for (const s of specials) {
    const date = nextSpecial(s, today);
    if (!date || date > end) continue;
    const n = ordinalOn(s, date);
    items.push({
      key: `s:${s.id}:${date}`,
      date,
      daysLeft: daysBetween(today, date),
      title: n
        ? `${s.title} (${n}. ${s.kind === "birthday" ? "yaş" : "yıl"})`
        : s.title,
      emoji: kindInfo(s.kind).emoji,
      time: null,
      location: null,
      kind: "special",
      id: s.id,
    });
  }

  if (anniversary) {
    const date = nextOccurrence(
      { event_date: anniversary, repeat: "yearly" },
      today,
    );
    if (date && date !== anniversary && date <= end) {
      const years =
        fromISODate(date).getFullYear() -
        fromISODate(anniversary).getFullYear();
      items.push({
        key: `a:${date}`,
        date,
        daysLeft: daysBetween(today, date),
        title: `${years}. yıl dönümünüz`,
        emoji: "💍",
        time: null,
        location: null,
        kind: "anniversary",
      });
    }
  }

  return items.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.time ?? "").localeCompare(b.time ?? ""),
  );
}

/** Açık ekranda güncellenen ilişki sayacı: gün, saat, dakika, saniye. */
export function elapsedSince(anniversary: string, now = new Date()) {
  const start = fromISODate(anniversary).getTime();
  const total = Math.max(0, Math.floor((now.getTime() - start) / 1000));
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
  };
}
