import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, View } from "react-native";

import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import {
  addDays,
  dueLabel,
  formatShortDate,
  nextSaturday,
  parseDateInput,
  todayISO,
} from "@/lib/dates";
import { deleteRows, insertRow, updateRow } from "@/lib/db";
import type { List, ListItem } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Text, TextInput } from "@/components/Text";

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
  const [editingId, setEditingId] = useState<string | null>(null);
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
    const { error } = await insertRow("list_items", {
      list_id: id,
      text: clean,
    });
    if (error) setText(clean);
    if (error) setError(error);
  }

  async function degistir(item: ListItem) {
    // İşaretleyeni ve zamanı sunucu yazar.
    const { error } = await updateRow("list_items", item.id, {
      done: !item.done,
    });
    if (error) setError(error);
  }

  async function maddeSil(item: ListItem) {
    if (!(await confirm("Maddeyi sil", `"${item.text}" silinsin mi?`, "Sil")))
      return;
    const { error } = await deleteRows("list_items", [item.id]);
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
    const { error } = await deleteRows(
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
    const { error } = await deleteRows("lists", [id]);
    if (error) return setError(error);
    router.back();
  }

  const renderItem = (item: ListItem) => {
    const who = item.done ? whoName(item.done_by) : null;
    const assignee = item.assigned_to ? whoName(item.assigned_to) : null;
    const due = item.due_date ? dueLabel(item.due_date) : null;
    const editing = editingId === item.id;
    return (
      <View key={item.id} style={{ gap: 6 }}>
        <Pressable
          onPress={() => degistir(item)}
          onLongPress={() => setEditingId(editing ? null : item.id)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.done }}
          accessibilityHint="Görev seçenekleri için basılı tutun"
          style={({ pressed }) => [
            styles.item,
            editing && styles.itemEditing,
            pressed && { opacity: 0.7 },
          ]}
        >
          <View style={[styles.box, item.done && styles.boxOn]}>
            {item.done ? <Text style={styles.check}>✓</Text> : null}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.itemText, item.done && styles.itemDone]}>
              {item.text}
            </Text>
            {(assignee || due) && !item.done ? (
              <View style={styles.metaRow}>
                {assignee ? (
                  <Text style={styles.metaChip}>👤 {assignee}</Text>
                ) : null}
                {due ? (
                  <Text
                    style={[styles.metaChip, due.overdue && styles.metaOverdue]}
                  >
                    📅 {due.text}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
          {who ? <Text style={styles.who}>{who}</Text> : null}
        </Pressable>
        {editing ? (
          <ItemOptions
            item={item}
            onClose={() => setEditingId(null)}
            onDelete={() => maddeSil(item)}
          />
        ) : null}
      </View>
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
  itemEditing: { borderColor: colors.primary },
  metaRow: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
  metaChip: {
    fontSize: 12,
    color: colors.muted,
    backgroundColor: colors.bg,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: "hidden",
  },
  metaOverdue: { color: colors.danger, fontWeight: "700" },
  options: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 8,
    marginLeft: 24,
  },
  optLabel: { fontSize: 13, fontWeight: "700", color: colors.muted },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.text },
  chipTextOn: { color: colors.primaryText, fontWeight: "600" },
  customRow: { flexDirection: "row", gap: 8, alignItems: "center" },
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

/** Basılı tutunca açılan görev seçenekleri: kime, son gün, sil. */
function ItemOptions({
  item,
  onClose,
  onDelete,
}: {
  item: ListItem;
  onClose: () => void;
  onDelete: () => void;
}) {
  const { profile, partner } = useAuth();
  const [custom, setCustom] = useState(
    item.due_date ? formatShortDate(item.due_date) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const today = todayISO();

  async function set(patch: Partial<ListItem>) {
    setError(null);
    const { error } = await updateRow("list_items", item.id, patch);
    if (error) setError(error);
  }

  const people = [
    { id: profile?.id ?? null, label: "Ben" },
    { id: partner?.id ?? null, label: partner?.display_name ?? "Eşim" },
    { id: null, label: "Kimse" },
  ];
  const dues = [
    { value: null, label: "Yok" },
    { value: today, label: "Bugün" },
    { value: addDays(today, 1), label: "Yarın" },
    { value: nextSaturday(today), label: "Hafta sonu" },
  ];

  return (
    <View style={styles.options}>
      <Text style={styles.optLabel}>Kime</Text>
      <View style={styles.chips}>
        {people.map((p) => (
          <Pressable
            key={p.label}
            onPress={() => set({ assigned_to: p.id })}
            accessibilityRole="radio"
            accessibilityState={{ selected: item.assigned_to === p.id }}
            style={[styles.chip, item.assigned_to === p.id && styles.chipOn]}
          >
            <Text
              style={[
                styles.chipText,
                item.assigned_to === p.id && styles.chipTextOn,
              ]}
            >
              {p.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.optLabel}>Son gün</Text>
      <View style={styles.chips}>
        {dues.map((d) => (
          <Pressable
            key={d.label}
            onPress={() => {
              setCustom(d.value ? formatShortDate(d.value) : "");
              set({ due_date: d.value });
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: item.due_date === d.value }}
            style={[styles.chip, item.due_date === d.value && styles.chipOn]}
          >
            <Text
              style={[
                styles.chipText,
                item.due_date === d.value && styles.chipTextOn,
              ]}
            >
              {d.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.customRow}>
        <TextInput
          value={custom}
          onChangeText={setCustom}
          placeholder="GG.AA.YYYY"
          placeholderTextColor={colors.muted}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          style={[styles.input, { flex: 1, paddingVertical: 8 }]}
          onSubmitEditing={() => {
            const iso = parseDateInput(custom);
            if (!iso) return setError("Tarihi GG.AA.YYYY biçiminde yazın.");
            set({ due_date: iso });
          }}
        />
      </View>
      <Message text={error} />
      <View style={styles.customRow}>
        <View style={{ flex: 1 }}>
          <Button title="Sil" variant="link" onPress={onDelete} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Kapat" variant="secondary" onPress={onClose} />
        </View>
      </View>
    </View>
  );
}
