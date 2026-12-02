import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { getCalendars } from "expo-localization";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { isRecentLocalChange, onTableChange } from "@/lib/db";
import { moodInfo } from "@/lib/moods";
import {
  inQuietHours,
  isOn,
  type PrefKey,
  type Prefs,
} from "@/lib/notificationPrefs";
import { setupNotifications, showLocalNotification } from "@/lib/notifications";
import {
  supabase,
  type CalendarEvent,
  type ListItem,
  type Mood,
  type Note,
} from "@/lib/supabase";
import { rescheduleSpecialDays } from "@/lib/specialDays";
import { useAuth } from "@/providers/AuthProvider";

function routeFor(type: unknown) {
  switch (type) {
    case "event":
      return "/takvim" as const;
    case "task":
    case "list":
      return "/listeler" as const;
    case "note":
      return "/notlar" as const;
    case "mood":
      return "/ruh-halim" as const;
    case "kiss":
      return "/jestler" as const;
    case "invite":
      return "/ayarlar" as const;
    case "letter":
      return "/mektup" as const;
    case "locate":
      return "/nerdesin" as const;
    default:
      return "/" as const; // özel gün, haftalık özet, diğerleri
  }
}

/**
 * Eşleşmiş kullanıcı için bildirimleri yönetir:
 * - izin ister, push jetonunu kaydeder;
 * - push alınamayan ortamlarda (Expo Go Android) eşin etkinliklerini canlı senkrondan
 *   yakalayıp yerel bildirim gösterir;
 * - bildirime dokununca ilgili sekmeyi açar.
 */
export function NotificationsBridge() {
  const { profile, partner } = useAuth();
  const partnerRef = useRef(partner);
  const prefsRef = useRef<Prefs>(profile?.notification_prefs ?? {});
  useEffect(() => {
    prefsRef.current = profile?.notification_prefs ?? {};
  }, [profile?.notification_prefs]);
  useEffect(() => {
    partnerRef.current = partner;
  }, [partner]);

  const userId = profile?.id;
  const coupleId = profile?.couple_id;

  // Dokunulan bildirime göre yönlendir (uygulama kapalıyken açıldıysa da).
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!lastResponse) return;
    router.navigate(
      routeFor(lastResponse.notification.request.content.data?.type),
    );
    Notifications.clearLastNotificationResponse();
  }, [lastResponse]);

  useEffect(() => {
    if (!userId || !coupleId) return;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    setupNotifications().then((mode) => {
      if (cancelled || mode === "off") return;
      // Özel gün hatırlatmaları her ortamda yerel bildirimle planlanır.
      rescheduleSpecialDays().catch(() => {});
      if (mode !== "local") return;

      const name = () => partnerRef.current?.display_name ?? "Eşin";
      // Kendi tercihlerine ve sessiz saatlerine uy (push'ta bunu sunucu yapar).
      const notify = (
        key: PrefKey,
        title: string,
        body: string,
        data: Record<string, unknown>,
      ) => {
        const prefs = prefsRef.current;
        if (!isOn(prefs, key) || inQuietHours(prefs)) return;
        showLocalNotification(title, body, { type: key, ...data });
      };
      const GESTURES: Record<string, [string, string]> = {
        kiss: ["💋 Öpücük!", "sana bir öpücük gönderdi"],
        hug: ["🤗 Sarılma!", "sana sarıldı"],
        miss: ["🥺 Özlendin", "seni özledi"],
        thinking: ["💭 Aklında", "seni düşünüyor"],
      };
      channel = supabase
        .channel(`yerel-bildirim:${coupleId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "kisses" },
          ({ new: k }) => {
            if (k.sender_id === userId) return;
            const [title, verb] = GESTURES[k.kind as string] ?? GESTURES.kiss;
            notify("kiss", title, `${name()} ${verb}`, {});
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notes" },
          ({ new: n }) => {
            const note = n as Note;
            if (note.author_id !== userId)
              notify(
                "note",
                `💌 ${name()} not bıraktı`,
                note.body.slice(0, 140),
                {},
              );
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "moods" },
          ({ new: m }) => {
            const mood = m as Mood;
            if (mood.user_id === userId) return;
            const info = moodInfo(mood.mood);
            notify(
              "mood",
              `${name()} bugün ${info.emoji} ${info.label.toLowerCase()}`,
              mood.note || "Ruh hâlini güncelledi",
              {},
            );
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "events" },
          ({ new: e }) => {
            const ev = e as CalendarEvent;
            if (ev.created_by !== userId)
              notify(
                "event",
                `📅 Yeni plan: ${ev.title}`,
                `${name()} takvime ekledi`,
                {},
              );
          },
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "list_items" },
          (payload) => {
            const item = payload.new as ListItem;
            const old = payload.old as Partial<ListItem>;
            if (!item?.assigned_to || item.assigned_to !== userId) return;
            if (
              payload.eventType === "UPDATE" &&
              old?.assigned_to === item.assigned_to
            )
              return;
            if (item.created_by === userId && payload.eventType === "INSERT")
              return;
            if (isRecentLocalChange(item.id)) return; // kendi yaptığım atama
            notify("task", `📝 ${name()} sana bir görev verdi`, item.text, {
              list_id: item.list_id,
            });
          },
        )
        .subscribe();
    });

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [userId, coupleId]);

  // Takvim / birliktelik tarihi değişince ya da uygulama öne gelince hatırlatmaları güncelle.
  useEffect(() => {
    if (!coupleId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const later = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => rescheduleSpecialDays().catch(() => {}), 1000);
    };
    const offEvents = onTableChange("events", later);
    const offCouples = onTableChange("couples", later);
    const offSpecials = onTableChange("special_days", later);
    // Eşin yaptığı değişiklikler (canlı senkron)
    const live = supabase
      .channel(`hatirlatma:${coupleId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "events" },
        later,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "couples" },
        later,
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "special_days" },
        later,
      )
      .subscribe();
    const sub = AppState.addEventListener(
      "change",
      (s) => s === "active" && later(),
    );
    return () => {
      if (timer) clearTimeout(timer);
      offEvents();
      offCouples();
      offSpecials();
      supabase.removeChannel(live);
      sub.remove();
    };
  }, [coupleId]);

  // Uzak mesafe modu: cihazın saat dilimini profile yaz (değiştiyse).
  const timezone = profile?.timezone;
  useEffect(() => {
    if (!userId) return;
    const tz = getCalendars()[0]?.timeZone;
    if (tz && tz !== timezone) {
      supabase
        .from("profiles")
        .update({ timezone: tz })
        .eq("id", userId)
        .then(() => {});
    }
  }, [userId, timezone]);

  return null;
}
