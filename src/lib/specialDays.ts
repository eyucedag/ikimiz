import * as Notifications from "expo-notifications";

import { supabase, type CalendarEvent, type Couple } from "@/lib/supabase";

/*
 * Özel gün hatırlatmaları: telefonda zamanlanmış yerel bildirimler.
 * Sunucu push'u gerektirmez; Expo Go'da (Android dahil) ve uygulama kapalıyken de çalışır.
 * Her açılışta / değişiklikte önümüzdeki 60 gün yeniden planlanır.
 */

import { computeReminders, REMINDER_PREFIX as PREFIX } from "@/lib/reminders";

const WEEKLY_ID = "haftalik-ozet";

/** Bu çiftin özel günlerini ve haftalık özet hatırlatmasını telefona yeniden planlar. */
export async function rescheduleSpecialDays() {
  const [{ data: couple }, { data: events }] = await Promise.all([
    supabase.from("couples").select("*").maybeSingle(),
    supabase
      .from("events")
      .select("id, title, event_date, repeat, countdown")
      .eq("countdown", true),
  ]);
  const reminders = computeReminders(
    (couple as Couple | null)?.anniversary ?? null,
    (events ?? []) as CalendarEvent[],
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

  // Her pazar 20:00 haftalık özet (1 = Pazar)
  if (!scheduled.some((n) => n.identifier === WEEKLY_ID)) {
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
