import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { colors } from "@/components/ui";
import { moodInfo } from "@/lib/moods";
import { supabase } from "@/lib/supabase";
import { Text } from "@/components/Text";

type Summary = {
  kissesSent: number;
  kissesReceived: number;
  notes: number;
  plans: number;
  done: number;
  memories: number;
  myMood: string | null;
  partnerMood: string | null;
};

function mostCommon(values: string[]): string | null {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Son 7 günün özeti; pazar ve pazartesi Bugün ekranında görünür. */
export function WeeklySummary({
  me,
  partnerName,
}: {
  me: string;
  partnerName: string;
}) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const day = new Date().getDay(); // 0 = Pazar, 1 = Pazartesi
  const visible = day === 0 || day === 1;

  useEffect(() => {
    if (!visible) return;
    const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const count = (table: string, column = "created_at") =>
      supabase
        .from(table)
        .select("id", { count: "exact", head: true })
        .gte(column, since);
    Promise.all([
      supabase.from("kisses").select("sender_id").gte("created_at", since),
      count("notes"),
      count("events"),
      count("list_items", "done_at"),
      count("memories"),
      supabase.from("moods").select("user_id, mood").gte("created_at", since),
    ]).then(([kisses, notes, plans, done, memories, moods]) => {
      const k = (kisses.data ?? []) as { sender_id: string }[];
      const m = (moods.data ?? []) as { user_id: string; mood: string }[];
      setSummary({
        kissesSent: k.filter((x) => x.sender_id === me).length,
        kissesReceived: k.filter((x) => x.sender_id !== me).length,
        notes: notes.count ?? 0,
        plans: plans.count ?? 0,
        done: done.count ?? 0,
        memories: memories.count ?? 0,
        myMood: mostCommon(
          m.filter((x) => x.user_id === me).map((x) => x.mood),
        ),
        partnerMood: mostCommon(
          m.filter((x) => x.user_id !== me).map((x) => x.mood),
        ),
      });
    });
  }, [visible, me]);

  if (!visible || !summary) return null;

  const items = [
    {
      emoji: "💋",
      value: summary.kissesSent + summary.kissesReceived,
      label: "jest",
    },
    { emoji: "💌", value: summary.notes, label: "not" },
    { emoji: "📅", value: summary.plans, label: "yeni plan" },
    { emoji: "✅", value: summary.done, label: "tamamlanan" },
    { emoji: "📸", value: summary.memories, label: "yeni anı" },
  ];

  return (
    <View style={styles.card}>
      <Text style={styles.title}>💞 Bu hafta ikiniz</Text>
      <View style={styles.grid}>
        {items.map((i) => (
          <View
            key={i.label}
            style={styles.stat}
            accessible
            accessibilityLabel={`${i.value} ${i.label}`}
          >
            <Text style={styles.value}>
              {i.emoji} {i.value}
            </Text>
            <Text style={styles.label}>{i.label}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.line}>
        Sen {summary.kissesSent} jest gönderdin, {partnerName}{" "}
        {summary.kissesReceived}.
      </Text>
      {summary.myMood || summary.partnerMood ? (
        <Text style={styles.line}>
          Haftanın ruh hâli: sen{" "}
          {summary.myMood ? moodInfo(summary.myMood).emoji : "—"} ·{" "}
          {partnerName}{" "}
          {summary.partnerMood ? moodInfo(summary.partnerMood).emoji : "—"}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  title: { fontSize: 17, fontWeight: "700", color: colors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: {
    minWidth: "30%",
    flexGrow: 1,
    backgroundColor: colors.bg,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  value: { fontSize: 18, fontWeight: "800", color: colors.text },
  label: { fontSize: 12, color: colors.muted },
  line: { fontSize: 14, color: colors.text },
});
