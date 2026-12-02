import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text, TextInput } from "@/components/Text";
import { Body, colors, Screen, Title, useContentWidth } from "@/components/ui";
import { CATEGORIES, matchesSearch, type Category } from "@/lib/categories";
import { useAuth } from "@/providers/AuthProvider";

/** Uygulamadaki bütün içerik alanları: aramalı, renkli dairesel ikonlu ızgara. */
export default function KategorilerEkrani() {
  const contentWidth = useContentWidth(true);
  const { paired } = useAuth();
  const [query, setQuery] = useState("");

  // Telefonda 3 sütun, geniş ekranda daha fazla
  const columns = contentWidth >= 850 ? 6 : contentWidth >= 550 ? 4 : 3;
  const gap = 12;
  const tileWidth =
    (contentWidth - gap * (columns - 1)) / columns;
  const list = CATEGORIES.filter((c) => matchesSearch(c, query));

  function ac(c: Category) {
    if (!c.href) return;
    if (c.needsPartner && !paired) return router.push("/eslestir");
    router.push(c.href);
  }

  return (
    <Screen wide>
      <Title>Kategoriler</Title>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Kategori ara…"
        placeholderTextColor={colors.muted}
        style={styles.search}
        accessibilityLabel="Kategori ara"
        clearButtonMode="while-editing"
      />
      {list.length === 0 ? (
        <Body muted>“{query}” ile eşleşen kategori yok.</Body>
      ) : null}
      <View style={[styles.grid, { gap }]}>
        {list.map((c) => {
          const soon = !c.href;
          return (
            <Pressable
              key={c.key}
              onPress={() => ac(c)}
              disabled={soon}
              accessibilityRole="button"
              accessibilityLabel={soon ? `${c.title}, yakında` : c.title}
              style={({ pressed }) => [
                styles.tile,
                { width: tileWidth },
                soon && { opacity: 0.45 },
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.circle, { backgroundColor: c.color }]}>
                <Text style={styles.icon}>{c.icon}</Text>
              </View>
              <Text style={styles.title} numberOfLines={2}>
                {c.title}
              </Text>
              {soon ? <Text style={styles.soon}>Yakında</Text> : null}
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    color: colors.text,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  tile: { alignItems: "center", gap: 6, paddingVertical: 8 },
  circle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  icon: { fontSize: 28 },
  title: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
  },
  soon: { fontSize: 11, color: colors.muted },
});
