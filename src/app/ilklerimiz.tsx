import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Photo } from "@/components/Photo";
import { Body, Button, colors, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { formatFullDate } from "@/lib/dates";
import { agoText } from "@/lib/recurrence";
import type { Memory } from "@/lib/supabase";
import { Text } from "@/components/Text";

/** İlklerimiz: "ilk" olarak işaretlenmiş anılar, eskiden yeniye zaman tüneli. */
export default function IlklerimizEkrani() {
  const { rows: memories, loading } = useCoupleTable<Memory>("memories", {
    orderBy: "memory_date",
    match: { is_milestone: "true" },
  });
  const firsts = useMemo(
    () => memories.filter((m) => m.is_milestone),
    [memories],
  );

  return (
    <Screen>
      <Body muted>
        Birlikte yaşadığınız ilkler: ilk buluşma, ilk tatil, ilk ev… Bir anıyı
        “İlklerimizden biri” olarak işaretleyince burada görünür.
      </Body>
      <Button
        title="+ İlk ekle"
        onPress={() =>
          router.push({
            pathname: "/anilar/duzenle",
            params: { milestone: "1" },
          })
        }
      />

      {!loading && firsts.length === 0 ? (
        <Body muted>Henüz ilk yok.</Body>
      ) : null}

      <View>
        {firsts.map((m, i) => (
          <View key={m.id} style={styles.row}>
            <View style={styles.rail}>
              <View style={styles.dot} />
              {i < firsts.length - 1 ? <View style={styles.line} /> : null}
            </View>
            <Pressable
              onPress={() =>
                router.push({ pathname: "/anilar/[id]", params: { id: m.id } })
              }
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.card,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Text style={styles.date}>
                {formatFullDate(m.memory_date)} · {agoText(m.memory_date)}
              </Text>
              <Text style={styles.title}>{m.title}</Text>
              {m.photo_path ? (
                <Photo path={m.photo_path} style={styles.photo} />
              ) : null}
              {m.note ? (
                <Text style={styles.note} numberOfLines={3}>
                  {m.note}
                </Text>
              ) : null}
            </Pressable>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  rail: { width: 16, alignItems: "center" },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.primary,
    marginTop: 16,
  },
  line: { flex: 1, width: 2, backgroundColor: colors.border, marginTop: 4 },
  card: {
    flex: 1,
    gap: 6,
    padding: 14,
    marginBottom: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  date: { fontSize: 13, color: colors.primary, fontWeight: "600" },
  title: { fontSize: 17, fontWeight: "700", color: colors.text },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 10 },
  note: { fontSize: 14, color: colors.text, lineHeight: 20 },
});
