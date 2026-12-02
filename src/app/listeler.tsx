import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import {
  Body,
  Button,
  Card,
  colors,
  Field,
  Message,
  Screen,
} from "@/components/ui";
import { RequirePartner } from "@/components/RequirePartner";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { insertRow, newId } from "@/lib/db";
import { type List, type ListItem } from "@/lib/supabase";
import { Text } from "@/components/Text";

const EMOJIS = ["🛒", "🏠", "✈️", "🎬", "🎁", "🍽️", "💡", "📝"];

export default function ListelerEkrani() {
  return (
    <RequirePartner title="Listeler" icon="🛒">
      <Listeler />
    </RequirePartner>
  );
}

function Listeler() {
  const { rows: lists, error: listsError } = useCoupleTable<List>("lists", {
    orderBy: "created_at",
  });
  // İlerleme (tamamlanan / toplam) için maddeler
  const { rows: items } = useCoupleTable<ListItem>("list_items", {
    orderBy: "created_at",
  });

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [error, setError] = useState<string | null>(null);

  const progress = useMemo(() => {
    const m = new Map<string, { done: number; total: number }>();
    for (const i of items) {
      const p = m.get(i.list_id) ?? { done: 0, total: 0 };
      p.total++;
      if (i.done) p.done++;
      m.set(i.list_id, p);
    }
    return m;
  }, [items]);

  async function listeOlustur() {
    setError(null);
    if (!title.trim()) return setError("Listeye bir ad verin.");
    const id = newId();
    const { error } = await insertRow("lists", {
      id,
      title: title.trim(),
      emoji,
    });
    if (error) return setError(error);
    setTitle("");
    setAdding(false);
    router.push({ pathname: "/liste/[id]", params: { id } });
  }

  return (
    <Screen>
      <Message text={listsError} />

      {lists.length === 0 && !adding ? (
        <Body muted>
          Henüz liste yok. Market, yapılacaklar, izlenecek filmler… ilk
          listenizi oluşturun.
        </Body>
      ) : null}

      <View style={{ gap: 8 }}>
        {lists.map((l) => {
          const p = progress.get(l.id) ?? { done: 0, total: 0 };
          const complete = p.total > 0 && p.done === p.total;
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
                style={[styles.count, complete && { color: colors.muted }]}
                accessibilityLabel={`${p.total} maddeden ${p.done} tamamlandı`}
              >
                {p.total === 0
                  ? "Boş"
                  : complete
                    ? `${p.done}/${p.total} ✓`
                    : `${p.done}/${p.total}`}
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
    backgroundColor: colors.primarySoft,
  },
});
