import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { colors } from "@/components/ui";
import { formatLongDate, fromISODate, toISODate } from "@/lib/dates";
import { daysBetween, nextOccurrence } from "@/lib/recurrence";
import type { CalendarEvent, Couple } from "@/lib/supabase";

type Card = {
  key: string;
  emoji: string;
  title: string;
  days: number;
  date: string;
  onPress: () => void;
};

/** Bugün ekranının üstündeki birliktelik sayacı ve geri sayım kartları. */
export function Countdowns({
  events,
  couple,
  today,
}: {
  events: CalendarEvent[];
  couple: Couple | null;
  today: string;
}) {
  const anniversary = couple?.anniversary ?? null;

  const together = anniversary ? daysBetween(anniversary, today) : null;

  const cards = useMemo(() => {
    const list: Card[] = [];

    if (anniversary) {
      const next = nextOccurrence(
        { event_date: anniversary, repeat: "yearly" },
        today,
      );
      if (next && next !== anniversary) {
        const years =
          fromISODate(next).getFullYear() -
          fromISODate(anniversary).getFullYear();
        list.push({
          key: "yildonumu",
          emoji: "💍",
          title: `${years}. yıl dönümü`,
          days: daysBetween(today, next),
          date: next,
          onPress: () => router.push("/profil"),
        });
      }
      // Yaklaşan yuvarlak gün (100, 200, … 1000.) — 30 gün içindeyse
      const passed = daysBetween(anniversary, today);
      const milestone = Math.ceil((passed + 1) / 100) * 100;
      const left = milestone - passed;
      if (left <= 30) {
        const d = fromISODate(anniversary);
        d.setDate(d.getDate() + milestone);
        list.push({
          key: "kilometre-tasi",
          emoji: "✨",
          title: `${milestone}. günümüz`,
          days: left,
          date: toISODate(d),
          onPress: () => router.push("/profil"),
        });
      }
    }

    for (const e of events) {
      if (!e.countdown) continue;
      const next = nextOccurrence(e, today);
      if (!next) continue;
      list.push({
        key: e.id,
        emoji: e.repeat === "yearly" ? "🎂" : "⏳",
        title: e.title,
        days: daysBetween(today, next),
        date: next,
        onPress: () =>
          router.push({ pathname: "/etkinlik", params: { id: e.id } }),
      });
    }

    return list.sort((a, b) => a.days - b.days).slice(0, 6);
  }, [events, anniversary, today]);

  if (together === null && cards.length === 0) return null;

  return (
    <View style={{ gap: 10 }}>
      {together !== null && together >= 0 ? (
        <View
          style={styles.together}
          accessible
          accessibilityLabel={`${together + 1}. gününüz`}
        >
          <Text style={styles.togetherNumber}>
            {(together + 1).toLocaleString("tr-TR")}
          </Text>
          <Text style={styles.togetherText}>gündür birlikteyiz 💞</Text>
        </View>
      ) : null}

      {cards.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10 }}
        >
          {cards.map((c) => (
            <Pressable
              key={c.key}
              onPress={c.onPress}
              accessibilityRole="button"
              accessibilityLabel={`${c.title}, ${c.days === 0 ? "bugün" : `${c.days} gün kaldı`}`}
              style={({ pressed }) => [
                styles.card,
                c.days === 0 && styles.cardToday,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={{ fontSize: 22 }}>{c.emoji}</Text>
              <Text
                style={[
                  styles.days,
                  c.days === 0 && { color: colors.primaryText },
                ]}
              >
                {c.days === 0
                  ? "Bugün!"
                  : c.days === 1
                    ? "Yarın"
                    : `${c.days} gün`}
              </Text>
              <Text
                style={[
                  styles.cardTitle,
                  c.days === 0 && { color: colors.primaryText },
                ]}
                numberOfLines={2}
              >
                {c.title}
              </Text>
              <Text
                style={[
                  styles.cardDate,
                  c.days === 0 && { color: colors.primaryText },
                ]}
              >
                {formatLongDate(c.date)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  together: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  togetherNumber: { fontSize: 30, fontWeight: "800", color: colors.primary },
  togetherText: { fontSize: 16, color: colors.text },
  card: {
    width: 128,
    gap: 2,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardToday: { backgroundColor: colors.primary, borderColor: colors.primary },
  days: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.primary,
    marginTop: 4,
  },
  cardTitle: { fontSize: 14, fontWeight: "600", color: colors.text },
  cardDate: { fontSize: 12, color: colors.muted },
});
