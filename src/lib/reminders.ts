import { addDays, fromISODate, toISODate } from "@/lib/dates";
import { daysBetween, nextOccurrence } from "@/lib/recurrence";
import type { CalendarEvent } from "@/lib/supabase";

/* Özel gün hatırlatmalarının saf hesabı (test edilebilir; bildirim paketine bağlı değil). */

export const REMINDER_PREFIX = "ozel-gun:";
const PREFIX = REMINDER_PREFIX;
const HORIZON_DAYS = 60;
// iOS en fazla 64 bekleyen bildirime izin verir; haftalık özete de yer kalsın.
const MAX_SCHEDULED = 40;

export type Reminder = { id: string; at: Date; title: string; body: string };

function at(iso: string, hour: number, minute = 0): Date {
  const d = fromISODate(iso);
  d.setHours(hour, minute, 0, 0);
  return d;
}

/** Saf hesap (test edilebilir): önümüzdeki günlerdeki hatırlatmalar. */
export function computeReminders(
  anniversary: string | null,
  events: Pick<
    CalendarEvent,
    "id" | "title" | "event_date" | "repeat" | "countdown"
  >[],
  now = new Date(),
): Reminder[] {
  const today = toISODate(now);
  const horizon = addDays(today, HORIZON_DAYS);
  const list: Reminder[] = [];
  const add = (
    id: string,
    iso: string,
    hour: number,
    title: string,
    body: string,
  ) => {
    const when = at(iso, hour);
    if (when > now && iso <= horizon)
      list.push({ id: PREFIX + id, at: when, title, body });
  };

  if (anniversary) {
    const next = nextOccurrence(
      { event_date: anniversary, repeat: "yearly" },
      today,
    );
    if (next && next !== anniversary) {
      const years =
        fromISODate(next).getFullYear() -
        fromISODate(anniversary).getFullYear();
      add(
        `yildonumu-${next}-once`,
        addDays(next, -1),
        20,
        "💞 Yarın yıl dönümünüz",
        `Yarın ${years}. yıl dönümünüz. Bir sürpriz için son fırsat!`,
      );
      add(
        `yildonumu-${next}`,
        next,
        9,
        `💍 Bugün ${years}. yıl dönümünüz!`,
        "Nice yıllara 💞",
      );
    }
    // 100'ün katı günler
    const passed = daysBetween(anniversary, today);
    for (
      let n = Math.ceil((passed + 1) / 100) * 100;
      n - passed <= HORIZON_DAYS;
      n += 100
    ) {
      const iso = addDays(anniversary, n - 1); // birliktelik günü 1. gün sayılır
      add(
        `gun-${n}`,
        iso,
        9,
        `✨ Bugün ${n}. gününüz!`,
        "Birlikte nice günlere 💞",
      );
    }
  }

  for (const e of events) {
    if (!e.countdown) continue;
    const next = nextOccurrence(e, today);
    if (!next) continue;
    add(
      `etkinlik-${e.id}-${next}-once`,
      addDays(next, -1),
      20,
      `⏳ Yarın: ${e.title}`,
      "Geri sayımın son günü!",
    );
    add(
      `etkinlik-${e.id}-${next}`,
      next,
      9,
      `🎉 Bugün: ${e.title}`,
      "Beklenen gün geldi!",
    );
  }

  return list
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}
