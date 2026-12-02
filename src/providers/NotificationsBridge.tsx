import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { getCalendars } from "expo-localization";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { onTableChange } from "@/lib/db";
import { moodInfo } from "@/lib/moods";
import { setupNotifications, showLocalNotification } from "@/lib/notifications";
import {
  supabase,
  type CalendarEvent,
  type Mood,
  type Note,
} from "@/lib/supabase";
import { rescheduleSpecialDays } from "@/lib/specialDays";
import { useAuth } from "@/providers/AuthProvider";

function routeFor(type: unknown) {
  if (type === "event") return "/takvim" as const;
  if (type === "ozel-gun" || type === "ozet") return "/" as const;
  return "/biz" as const;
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
      channel = supabase
        .channel(`yerel-bildirim:${coupleId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "kisses" },
          ({ new: k }) => {
            if (k.sender_id !== userId)
              showLocalNotification(
                "💋 Öpücük!",
                `${name()} sana bir öpücük gönderdi`,
                { type: "kiss" },
              );
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notes" },
          ({ new: n }) => {
            const note = n as Note;
            if (note.author_id !== userId)
              showLocalNotification(
                `💌 ${name()} not bıraktı`,
                note.body.slice(0, 140),
                { type: "note" },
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
            showLocalNotification(
              `${name()} bugün ${info.emoji} ${info.label.toLowerCase()}`,
              mood.note || "Ruh hâlini güncelledi",
              { type: "mood" },
            );
          },
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "events" },
          ({ new: e }) => {
            const ev = e as CalendarEvent;
            if (ev.created_by !== userId)
              showLocalNotification(
                `📅 Yeni plan: ${ev.title}`,
                `${name()} takvime ekledi`,
                { type: "event" },
              );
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
    const sub = AppState.addEventListener(
      "change",
      (s) => s === "active" && later(),
    );
    return () => {
      if (timer) clearTimeout(timer);
      offEvents();
      offCouples();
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
