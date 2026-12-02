import { addDays, fromISODate, toISODate } from "@/lib/dates";
import { daysBetween, nextOccurrence, occursOn } from "@/lib/recurrence";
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
export type ReminderEvent = Pick<
  CalendarEvent,
  "id" | "title" | "event_date" | "repeat" | "countdown" | "start_time"
> & { reminder_minutes?: number | null };

export function computeReminders(
  anniversary: string | null,
  events: ReminderEvent[],
  now = new Date(),
  opts: { special?: boolean; reminder?: boolean } = {},
): Reminder[] {
  const special = opts.special !== false;
  const reminder = opts.reminder !== false;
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

  if (special && anniversary) {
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
    if (!special || !e.countdown) continue;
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

  // Plan hatırlatıcıları: her plan için sonraki en fazla 7 tekrar
  if (reminder) {
    for (const e of events) {
      if (!e.reminder_minutes) continue;
      let found = 0;
      for (
        let iso = today;
        iso <= horizon && found < 7;
        iso = addDays(iso, 1)
      ) {
        if (!occursOn(e, iso)) continue;
        found++;
        let when: Date;
        let body: string;
        if (e.start_time) {
          const [h, m] = e.start_time.split(":").map(Number);
          when = at(iso, h, m);
          when = new Date(when.getTime() - e.reminder_minutes * 60_000);
          body =
            e.reminder_minutes === 15
              ? `15 dakika sonra · ${e.start_time.slice(0, 5)}`
              : e.reminder_minutes === 60
                ? `1 saat sonra · ${e.start_time.slice(0, 5)}`
                : `Yarın ${e.start_time.slice(0, 5)}`;
        } else if (e.reminder_minutes === 1440) {
          when = at(addDays(iso, -1), 20);
          body = "Yarın (tüm gün)";
        } else {
          when = at(iso, 9);
          body = "Bugün (tüm gün)";
        }
        if (when > now)
          list.push({
            id: `${PREFIX}hatirlat-${e.id}-${iso}`,
            at: when,
            title: `⏰ ${e.title}`,
            body,
          });
      }
    }
  }

  return list
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_SCHEDULED);
}
