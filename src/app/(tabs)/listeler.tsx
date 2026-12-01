import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  Body,
  Button,
  Card,
  colors,
  Field,
  Message,
  Screen,
  Title,
} from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { useAuth } from "@/providers/AuthProvider";
import { newId, offlineInsert } from "@/lib/offline";
import { type List, type ListItem } from "@/lib/supabase";

const EMOJIS = ["🛒", "🏠", "✈️", "🎬", "🎁", "🍽️", "💡", "📝"];

export default function ListelerEkrani() {
  const { profile } = useAuth();
  const { rows: lists, error: listsError } = useCoupleTable<List>("lists", {
    orderBy: "created_at",
  });
  const { rows: items } = useCoupleTable<ListItem>("list_items", {
    orderBy: "created_at",
  });

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [error, setError] = useState<string | null>(null);

  const openCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items)
      if (!i.done) m.set(i.list_id, (m.get(i.list_id) ?? 0) + 1);
    return m;
  }, [items]);

  async function listeOlustur() {
    setError(null);
    if (!title.trim()) return setError("Listeye bir ad verin.");
    // Kimlik cihazda üretilir; liste çevrimdışıyken de hemen açılır.
    const id = newId();
    setTitle("");
    setAdding(false);
    router.push({ pathname: "/liste/[id]", params: { id } });
    const { error } = await offlineInsert(
      "lists",
      { id, title: title.trim(), emoji },
      { created_by: profile?.id },
    );
    if (error) setError(error);
  }

  return (
    <Screen>
      <Title>Listeler</Title>
      <Message text={listsError} />

      {lists.length === 0 && !adding ? (
        <Body muted>
          Henüz liste yok. Market, yapılacaklar, izlenecek filmler… ilk
          listenizi oluşturun.
        </Body>
      ) : null}

      <View style={{ gap: 8 }}>
        {lists.map((l) => {
          const open = openCounts.get(l.id) ?? 0;
          return (
            <Pressable
              key={l.id}
              accessibilityRole="button"
              onPress={() =>
                router.push({ pathname: "/liste/[id]", params: { id: l.id } })
              }
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.emoji}>{l.emoji}</Text>
              <Text style={styles.title} numberOfLines={1}>
                {l.title}
              </Text>
              <Text
                style={[styles.count, open === 0 && { color: colors.muted }]}
              >
                {open === 0 ? "Tamam ✓" : `${open} madde`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {adding ? (
        <Card>
          <Field
            label="Liste adı"
            value={title}
            onChangeText={setTitle}
            placeholder="Market"
            maxLength={60}
            autoFocus
            onSubmitEditing={listeOlustur}
          />
          <View style={styles.emojiRow}>
            {EMOJIS.map((e) => (
              <Pressable
                key={e}
                onPress={() => setEmoji(e)}
                accessibilityRole="button"
                accessibilityState={{ selected: e === emoji }}
                style={[styles.emojiChip, e === emoji && styles.emojiChipOn]}
              >
                <Text style={{ fontSize: 22 }}>{e}</Text>
              </Pressable>
            ))}
          </View>
          <Message text={error} />
          <Button title="Oluştur" onPress={listeOlustur} />
          <Button
            title="Vazgeç"
            variant="link"
            onPress={() => setAdding(false)}
          />
        </Card>
      ) : (
        <Button title="+ Yeni liste" onPress={() => setAdding(true)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emoji: { fontSize: 24 },
  title: { flex: 1, fontSize: 17, fontWeight: "600", color: colors.text },
  count: { fontSize: 14, color: colors.primary, fontWeight: "600" },
  emojiRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  emojiChip: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  emojiChipOn: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: "#FCE8ED",
  },
});
