import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Countdowns } from "@/components/Countdowns";
import { PartnerClockLine } from "@/components/PartnerClock";
import { Photo } from "@/components/Photo";
import { WeeklySummary } from "@/components/WeeklySummary";
import { EventRow, sortEvents } from "@/components/EventRow";
import { Body, Button, colors, Screen, Title } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import {
  addDays,
  dueLabel,
  formatLongDate,
  timeAgo,
  todayISO,
} from "@/lib/dates";
import { moodInfo } from "@/lib/moods";
import { agoText, occursOn } from "@/lib/recurrence";
import type {
  CalendarEvent,
  Couple,
  List,
  ListItem,
  Mood,
  Note,
  Memory,
} from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

export default function BugunEkrani() {
  const { profile, partner } = useAuth();
  const today = todayISO();
  const tomorrow = addDays(today, 1);

  // Bugün, yarın, geri sayım kartları ve tekrarlayanlar
  const { rows: events } = useCoupleTable<CalendarEvent>("events", {
    orderBy: "event_date",
    or: `repeat.neq.none,and(event_date.gte.${today},event_date.lte.${tomorrow}),and(countdown.eq.true,event_date.gte.${today})`,
  });
  const { rows: lists } = useCoupleTable<List>("lists", {
    orderBy: "created_at",
  });
  const { rows: items } = useCoupleTable<ListItem>("list_items", {
    orderBy: "created_at",
    match: { done: "false" },
  });
  const { rows: moods } = useCoupleTable<Mood>("moods", {
    orderBy: "created_at",
    descending: true,
    limit: 10,
  });
  const { rows: notes } = useCoupleTable<Note>("notes", {
    orderBy: "created_at",
    descending: true,
    limit: 10,
  });
  const partnerMood = moods.find((m) => m.user_id === partner?.id);
  const partnerNote = notes.find((n) => n.author_id === partner?.id);

  const { rows: couples } = useCoupleTable<Couple>("couples", {
    orderBy: "created_at",
  });
  // Yalnızca geçmiş yıllarda bugüne denk gelen anılar
  const { rows: memories } = useCoupleTable<Memory>("memories", {
    orderBy: "memory_date",
    descending: true,
    match: { memory_md: today.slice(5) },
  });
  const couple = couples[0] ?? null;

  // Geçen yıllarda bugüne denk gelen anılar (fotoğraflı olan önce).
  // Hafif hesaplar; React Compiler kendisi önbelleğe alır.
  const onThisDay = memories
    .filter((m) => m.memory_date < today)
    .sort(
      (a, b) => Number(Boolean(b.photo_path)) - Number(Boolean(a.photo_path)),
    );
  const todays = sortEvents(events.filter((e) => occursOn(e, today)));
  const tomorrowCount = events.filter((e) => occursOn(e, tomorrow)).length;

  // Bana atanmış açık görevler (son tarihi olanlar önce)
  const { rows: myTasks } = useCoupleTable<ListItem>("list_items", {
    orderBy: "due_date",
    match: { assigned_to: profile?.id ?? "", done: "false" },
    limit: 20,
  });

  const openLists = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items)
      if (!i.done) counts.set(i.list_id, (counts.get(i.list_id) ?? 0) + 1);
    return lists
      .filter((l) => counts.has(l.id))
      .map((l) => ({ ...l, open: counts.get(l.id)! }));
  }, [lists, items]);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={{ gap: 4, flex: 1 }}>
          <Body muted>{formatLongDate(today)}</Body>
          <Title>
            {greeting()}, {profile?.display_name}
          </Title>
          <Body muted>
            {partner ? `${partner.display_name} ile birlikte 💞` : ""}
          </Body>
          {partner ? (
            <PartnerClockLine
              name={partner.display_name}
              timezone={partner.timezone}
            />
          ) : null}
        </View>
        {couple?.photo_path ? (
          <Pressable
            onPress={() => router.push("/profil")}
            accessibilityRole="button"
            accessibilityLabel="Çift fotoğrafı"
          >
            <Photo path={couple.photo_path} style={styles.couplePhoto} />
          </Pressable>
        ) : null}
      </View>

      <Countdowns events={events} couple={couple} today={today} />

      {profile && partner ? (
        <WeeklySummary me={profile.id} partnerName={partner.display_name} />
      ) : null}

      {onThisDay.length > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/anilar/[id]",
              params: { id: onThisDay[0].id },
            })
          }
          style={({ pressed }) => [
            styles.memoryCard,
            pressed && { opacity: 0.85 },
          ]}
        >
          {onThisDay[0].photo_path ? (
            <Photo path={onThisDay[0].photo_path} style={styles.memoryPhoto} />
          ) : null}
          <View style={{ padding: 14, gap: 2 }}>
            <Text style={styles.memoryKicker}>
              📸{" "}
              {agoText(onThisDay[0].memory_date).replace("önce", "önce bugün")}
            </Text>
            <Text style={styles.memoryTitle}>{onThisDay[0].title}</Text>
            {onThisDay.length > 1 ? (
              <Text style={styles.partnerMeta}>
                ve {onThisDay.length - 1} anı daha
              </Text>
            ) : null}
          </View>
        </Pressable>
      )}

      {(partnerMood || partnerNote) && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/biz")}
          style={({ pressed }) => [
            styles.partnerCard,
            pressed && { opacity: 0.8 },
          ]}
        >
          {partnerMood && (
            <Text style={styles.partnerLine}>
              {moodInfo(partnerMood.mood).emoji} {partner?.display_name} bugün{" "}
              {moodInfo(partnerMood.mood).label.toLowerCase()}
              <Text style={styles.partnerMeta}>
                {" "}
                · {timeAgo(partnerMood.created_at)}
              </Text>
            </Text>
          )}
          {partnerNote && (
            <Text style={styles.partnerNote} numberOfLines={3}>
              💌 “{partnerNote.body}”{" "}
              <Text style={styles.partnerMeta}>
                · {timeAgo(partnerNote.created_at)}
              </Text>
            </Text>
          )}
        </Pressable>
      )}

      <Section
        title="Bugünün planı"
        action="Takvim"
        onAction={() => router.push("/takvim")}
      >
        {todays.length ? (
          todays.map((e) => <EventRow key={e.id} event={e} />)
        ) : (
          <Body muted>Bugün için plan yok.</Body>
        )}
        {tomorrowCount > 0 && (
          <Body muted>Yarın {tomorrowCount} etkinlik var.</Body>
        )}
        <Button
          title="+ Plan ekle"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: "/etkinlik", params: { date: today } })
          }
        />
      </Section>

      {myTasks.length > 0 && (
        <Section
          title="Görevlerin"
          action="Listeler"
          onAction={() => router.push("/listeler")}
        >
          {myTasks.slice(0, 5).map((t) => {
            const due = t.due_date ? dueLabel(t.due_date, today) : null;
            const list = lists.find((l) => l.id === t.list_id);
            return (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/liste/[id]",
                    params: { id: t.list_id },
                  })
                }
                style={({ pressed }) => [
                  styles.listRow,
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={{ fontSize: 18 }}>{list?.emoji ?? "📝"}</Text>
                <Text style={styles.listTitle} numberOfLines={1}>
                  {t.text}
                </Text>
                {due ? (
                  <Text
                    style={[
                      styles.taskDue,
                      due.overdue && { color: colors.danger },
                    ]}
                  >
                    {due.text}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </Section>
      )}

      <Section
        title="Açık listeler"
        action="Tümü"
        onAction={() => router.push("/listeler")}
      >
        {openLists.length ? (
          openLists.map((l) => (
            <Pressable
              key={l.id}
              accessibilityRole="button"
              onPress={() =>
                router.push({ pathname: "/liste/[id]", params: { id: l.id } })
              }
              style={({ pressed }) => [
                styles.listRow,
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={{ fontSize: 20 }}>{l.emoji}</Text>
              <Text style={styles.listTitle} numberOfLines={1}>
                {l.title}
              </Text>
              <Text style={styles.listCount}>{l.open}</Text>
            </Pressable>
          ))
        ) : (
          <Body muted>Bekleyen madde yok 🎉</Body>
        )}
      </Section>
    </Screen>
  );
}

function Section({
  title,
  action,
  onAction,
  children,
}: {
  title: string;
  action: string;
  onAction: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.sectionAction}>{action} ›</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  taskDue: { fontSize: 13, fontWeight: "700", color: colors.muted },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  couplePhoto: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  memoryCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  memoryPhoto: { width: "100%", aspectRatio: 16 / 9 },
  memoryKicker: { fontSize: 13, fontWeight: "700", color: colors.primary },
  memoryTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  partnerCard: {
    backgroundColor: "#FCE8ED",
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  partnerLine: { fontSize: 16, fontWeight: "600", color: colors.text },
  partnerNote: { fontSize: 15, color: colors.text, lineHeight: 21 },
  partnerMeta: { fontSize: 13, fontWeight: "400", color: colors.muted },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  sectionAction: { fontSize: 15, color: colors.primary, fontWeight: "600" },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  listTitle: { flex: 1, fontSize: 16, color: colors.text },
  listCount: {
    minWidth: 26,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    color: colors.primaryText,
    backgroundColor: colors.primary,
    borderRadius: 13,
    paddingHorizontal: 8,
    paddingVertical: 3,
    overflow: "hidden",
  },
});
