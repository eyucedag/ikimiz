import * as Notifications from "expo-notifications";

import { supabase, type Couple } from "@/lib/supabase";

/*
 * Özel gün hatırlatmaları: telefonda zamanlanmış yerel bildirimler.
 * Sunucu push'u gerektirmez; Expo Go'da (Android dahil) ve uygulama kapalıyken de çalışır.
 * Her açılışta / değişiklikte önümüzdeki 60 gün yeniden planlanır.
 */

import { isOn, type Prefs } from "@/lib/notificationPrefs";
import {
  computeReminders,
  REMINDER_PREFIX as PREFIX,
  type ReminderEvent,
} from "@/lib/reminders";

const WEEKLY_ID = "haftalik-ozet";

/** Bu çiftin özel günlerini ve haftalık özet hatırlatmasını telefona yeniden planlar. */
export async function rescheduleSpecialDays() {
  const { data: auth } = await supabase.auth.getUser();
  const [{ data: couple }, { data: events }, { data: me }] = await Promise.all([
    supabase.from("couples").select("*").maybeSingle(),
    supabase
      .from("events")
      .select(
        "id, title, event_date, repeat, countdown, start_time, reminder_minutes",
      )
      .or("countdown.eq.true,reminder_minutes.not.is.null"),
    supabase
      .from("profiles")
      .select("notification_prefs")
      .eq("id", auth.user?.id ?? "")
      .maybeSingle(),
  ]);
  const prefs = (me?.notification_prefs ?? {}) as Prefs;
  // Özel günler (doğum günü, yıl dönümü, diğer) de geri sayımlı plan gibi hatırlatılır
  const { data: specials } = await supabase
    .from("special_days")
    .select("id, title, day, kind");
  const specialEvents: ReminderEvent[] = (
    (specials ?? []) as {
      id: string;
      title: string;
      day: string;
      kind: string;
    }[]
  ).map((d) => ({
    id: `ozel-${d.id}`,
    title: d.title,
    event_date: d.day,
    repeat: d.kind === "other" ? "none" : "yearly",
    countdown: true,
    start_time: null,
  }));
  const reminders = computeReminders(
    (couple as Couple | null)?.anniversary ?? null,
    [...((events ?? []) as ReminderEvent[]), ...specialEvents],
    new Date(),
    { special: isOn(prefs, "special"), reminder: isOn(prefs, "reminder") },
  );

  // Eskileri temizle (yalnızca bizim planladıklarımız).
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: {
        title: r.title,
        body: r.body,
        data: { type: "ozel-gun" },
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
      },
    });
  }

  // Her pazar 20:00 haftalık özet (1 = Pazar); tercih kapalıysa kaldır.
  const hasWeekly = scheduled.some((n) => n.identifier === WEEKLY_ID);
  if (!isOn(prefs, "weekly")) {
    if (hasWeekly)
      await Notifications.cancelScheduledNotificationAsync(WEEKLY_ID);
  } else if (!hasWeekly) {
    await Notifications.scheduleNotificationAsync({
      identifier: WEEKLY_ID,
      content: {
        title: "💞 Haftanızın özeti hazır",
        body: "Bu hafta neler paylaştığınıza bir bakın.",
        data: { type: "ozet" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 1,
        hour: 20,
        minute: 0,
      },
    });
  }
}

/** Çıkışta ya da eşleşme bitince bu cihazdaki planlı hatırlatmaları sil. */
export async function cancelSpecialDays() {
  const scheduled =
    await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  await Promise.all(
    scheduled
      .filter(
        (n) => n.identifier.startsWith(PREFIX) || n.identifier === WEEKLY_ID,
      )
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}
