import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect, useRef } from "react";

import { moodInfo } from "@/lib/moods";
import { setupNotifications, showLocalNotification } from "@/lib/notifications";
import {
  supabase,
  type CalendarEvent,
  type Mood,
  type Note,
} from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

function routeFor(type: unknown) {
  if (type === "event") return "/takvim" as const;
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
      if (cancelled || mode !== "local") return;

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

  return null;
}
