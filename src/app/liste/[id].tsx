import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { offlineDelete, offlineInsert, offlineUpdate } from "@/lib/offline";
import type { List, ListItem } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

function confirm(
  title: string,
  message: string,
  action: string,
): Promise<boolean> {
  if (Platform.OS === "web")
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
      { text: action, style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

export default function ListeEkrani() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, partner } = useAuth();
  // Liste bilgisi de çevrimdışı önbellekten/giden kutusundan gelir (yeni oluşturulmuş olabilir).
  const { rows: lists } = useCoupleTable<List>("lists", {
    orderBy: "created_at",
  });
  const list = lists.find((l) => l.id === id) ?? null;
  const { rows: items, error: itemsError } = useCoupleTable<ListItem>(
    "list_items",
    {
      orderBy: "created_at",
      match: { list_id: id },
    },
  );

  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const open = useMemo(() => items.filter((i) => !i.done), [items]);
  const done = useMemo(() => items.filter((i) => i.done), [items]);

  const whoName = (userId: string | null) =>
    userId === profile?.id
      ? "Sen"
      : userId === partner?.id
        ? partner.display_name
        : null;

  async function ekle() {
    const clean = text.trim();
    if (!clean) return;
    setError(null);
    setText("");
    inputRef.current?.focus();
    const { error } = await offlineInsert(
      "list_items",
      { list_id: id, text: clean },
      { done: false, done_by: null, created_by: profile?.id },
    );
    if (error) setError(error);
  }

  async function degistir(item: ListItem) {
    // Ekranda hemen değişir; işaretleyeni ve zamanı sunucu yazar.
    const { error } = await offlineUpdate("list_items", item.id, {
      done: !item.done,
      ...(item.done ? { done_by: null } : { done_by: profile?.id ?? null }),
    });
    if (error) setError(error);
  }

  async function maddeSil(item: ListItem) {
    if (!(await confirm("Maddeyi sil", `"${item.text}" silinsin mi?`, "Sil")))
      return;
    const { error } = await offlineDelete("list_items", [item.id]);
    if (error) setError(error);
  }

  async function tamamlananlariTemizle() {
    if (
      !(await confirm(
        "Tamamlananları temizle",
        `${done.length} tamamlanmış madde silinecek.`,
        "Temizle",
      ))
    )
      return;
    const { error } = await offlineDelete(
      "list_items",
      done.map((d) => d.id),
    );
    if (error) setError(error);
  }

  async function listeyiSil() {
    if (
      !(await confirm(
        "Listeyi sil",
        `"${list?.title}" ve içindeki tüm maddeler ikiniz için de silinecek.`,
        "Listeyi sil",
      ))
    )
      return;
    router.back();
    const { error } = await offlineDelete("lists", [id]);
    if (error) setError(error);
  }

  const renderItem = (item: ListItem) => {
    const who = item.done ? whoName(item.done_by) : null;
    return (
      <Pressable
        key={item.id}
        onPress={() => degistir(item)}
        onLongPress={() => maddeSil(item)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.done }}
        accessibilityHint="Silmek için basılı tutun"
        style={({ pressed }) => [styles.item, pressed && { opacity: 0.7 }]}
      >
        <View style={[styles.box, item.done && styles.boxOn]}>
          {item.done ? <Text style={styles.check}>✓</Text> : null}
        </View>
        <Text style={[styles.itemText, item.done && styles.itemDone]}>
          {item.text}
        </Text>
        {who ? <Text style={styles.who}>{who}</Text> : null}
      </Pressable>
    );
  };

  return (
    <Screen>
      <Stack.Screen
        options={{ title: list ? `${list.emoji} ${list.title}` : "" }}
      />

      <View style={styles.addRow}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={setText}
          onSubmitEditing={ekle}
          submitBehavior="submit"
          returnKeyType="done"
          placeholder="Madde ekle…"
          placeholderTextColor={colors.muted}
          maxLength={200}
          style={styles.input}
        />
        <Pressable
          onPress={ekle}
          accessibilityRole="button"
          accessibilityLabel="Ekle"
          style={styles.addBtn}
        >
          <Text style={styles.addBtnText}>+</Text>
        </Pressable>
      </View>

      <Message text={error ?? itemsError} />

      {items.length === 0 ? (
        <Body muted>Liste boş. Yukarıdan ilk maddeyi ekleyin.</Body>
      ) : null}
      <View style={{ gap: 6 }}>{open.map(renderItem)}</View>

      {done.length > 0 && (
        <>
          <View style={styles.doneHeader}>
            <Text style={styles.doneTitle}>Tamamlanan ({done.length})</Text>
            <Pressable
              onPress={tamamlananlariTemizle}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={styles.clear}>Temizle</Text>
            </Pressable>
          </View>
          <View style={{ gap: 6 }}>{done.map(renderItem)}</View>
        </>
      )}

      <View style={{ flex: 1, minHeight: 24 }} />
      <Button title="Listeyi sil" variant="link" onPress={listeyiSil} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  addRow: { flexDirection: "row", gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  addBtn: {
    width: 50,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: { color: colors.primaryText, fontSize: 26, fontWeight: "600" },
  item: {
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
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  boxOn: { backgroundColor: colors.primary },
  check: { color: colors.primaryText, fontWeight: "800", fontSize: 14 },
  itemText: { flex: 1, fontSize: 16, color: colors.text },
  itemDone: { color: colors.muted, textDecorationLine: "line-through" },
  who: { fontSize: 12, color: colors.muted },
  doneHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  doneTitle: { fontSize: 15, fontWeight: "700", color: colors.muted },
  clear: { fontSize: 15, color: colors.primary, fontWeight: "600" },
});
