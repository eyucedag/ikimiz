import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Photo } from "@/components/Photo";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { formatFullDate } from "@/lib/dates";
import type { Memory } from "@/lib/supabase";
import { Text } from "@/components/Text";

const PAGE = 30;

export default function AnilarEkrani() {
  // Sayfalı yükleme: önce 30 anı, "Daha fazla" ile 30'ar 30'ar.
  const [limit, setLimit] = useState(PAGE);
  const {
    rows: memories,
    loading,
    error,
  } = useCoupleTable<Memory>("memories", {
    orderBy: "memory_date",
    descending: true,
    limit,
  });
  const hasMore = memories.length === limit;

  // Yıllara göre grupla (en yeni yıl önce).
  const byYear = useMemo(() => {
    const groups: { year: string; items: Memory[] }[] = [];
    for (const m of memories) {
      const year = m.memory_date.slice(0, 4);
      const last = groups[groups.length - 1];
      if (last?.year === year) last.items.push(m);
      else groups.push({ year, items: [m] });
    }
    return groups;
  }, [memories]);

  return (
    <Screen>
      <Button
        title="+ Anı ekle"
        onPress={() => router.push("/anilar/duzenle")}
      />
      <Message text={error} />
      {!loading && memories.length === 0 ? (
        <Body muted>
          Henüz anı yok. İlk buluşmanız, bir tatil, sıradan ama güzel bir akşam…
          Fotoğrafla ya da fotoğrafsız ekleyebilirsiniz.
        </Body>
      ) : null}

      {byYear.map((g) => (
        <View key={g.year} style={{ gap: 10 }}>
          <Text style={styles.year}>{g.year}</Text>
          <View style={styles.grid}>
            {g.items.map((m) => (
              <Pressable
                key={m.id}
                onPress={() =>
                  router.push({
                    pathname: "/anilar/[id]",
                    params: { id: m.id },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={`${m.title}, ${formatFullDate(m.memory_date)}`}
                style={({ pressed }) => [
                  styles.tile,
                  pressed && { opacity: 0.8 },
                ]}
              >
                {m.photo_path ? (
                  <Photo path={m.photo_path} style={styles.tilePhoto} />
                ) : (
                  <View style={[styles.tilePhoto, styles.noPhoto]}>
                    <Text style={{ fontSize: 32 }}>
                      {m.is_milestone ? "🌟" : "💭"}
                    </Text>
                  </View>
                )}
                <View style={styles.tileText}>
                  <Text style={styles.tileTitle} numberOfLines={1}>
                    {m.is_milestone ? "🌟 " : ""}
                    {m.title}
                  </Text>
                  <Text style={styles.tileDate}>
                    {formatFullDate(m.memory_date)}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      {hasMore ? (
        <Button
          title="Daha fazla anı göster"
          variant="secondary"
          onPress={() => setLimit((l) => l + PAGE)}
          loading={loading}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  year: { fontSize: 20, fontWeight: "800", color: colors.text, marginTop: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    width: "47%",
    flexGrow: 1,
    maxWidth: "48.5%",
    backgroundColor: colors.card,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  tilePhoto: { width: "100%", aspectRatio: 1 },
  noPhoto: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  tileText: { padding: 10, gap: 2 },
  tileTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  tileDate: { fontSize: 12, color: colors.muted },
});
