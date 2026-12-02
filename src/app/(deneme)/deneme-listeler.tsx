import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { Text, TextInput } from "@/components/Text";
import { TrialBanner } from "@/components/TrialBanner";
import { Body, Button, Card, colors, Field, Screen } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { addItem, addList, removeItem, removeList, toggleItem, type TrialList } from "@/lib/trial";
import { useTrial } from "@/providers/TrialProvider";

export default function DenemeListeler() {
  const { data, update } = useTrial();
  const [name, setName] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  function ekle() {
    if (!name.trim()) return;
    update((d) => addList(d, name));
    setName("");
  }

  return (
    <Screen>
      <TrialBanner />
      <Card>
        <Field label="Yeni liste" value={name} onChangeText={setName} maxLength={60} placeholder="Market" onSubmitEditing={ekle} />
        <Button title="Liste oluştur" onPress={ekle} disabled={!name.trim()} />
      </Card>
      {data.lists.length === 0 ? <Body muted>Henüz liste yok.</Body> : null}
      {data.lists.map((l) => (
        <ListCard key={l.id} list={l} open={open === l.id} onToggle={() => setOpen(open === l.id ? null : l.id)} />
      ))}
    </Screen>
  );
}

function ListCard({ list, open, onToggle }: { list: TrialList; open: boolean; onToggle: () => void }) {
  const { update } = useTrial();
  const [text, setText] = useState("");
  const done = list.items.filter((i) => i.done).length;

  function ekle() {
    if (!text.trim()) return;
    update((d) => addItem(d, list.id, text));
    setText("");
  }
  async function sil() {
    if (await confirm("Listeyi sil", `"${list.name}" bu cihazdan silinecek.`, "Sil")) update((d) => removeList(d, list.id));
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable onPress={onToggle} style={{ flex: 1 }} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={styles.name}>
            {open ? "▾ " : "▸ "}
            {list.name}
          </Text>
          <Text style={styles.meta}>
            {done}/{list.items.length} tamamlandı
          </Text>
        </Pressable>
        <IconButton icon="🗑️" label={`${list.name} listesini sil`} onPress={sil} />
      </View>
      {open ? (
        <View style={{ gap: 6 }}>
          {list.items.map((i) => (
            <View key={i.id} style={styles.itemRow}>
              <Pressable
                onPress={() => update((d) => toggleItem(d, list.id, i.id))}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: i.done }}
                accessibilityLabel={i.text}
                style={[styles.box, i.done && styles.boxOn]}
              >
                {i.done ? <Text style={styles.check}>✓</Text> : null}
              </Pressable>
              <Text style={[styles.itemText, i.done && styles.itemDone]}>{i.text}</Text>
              <Text style={styles.remove} onPress={() => update((d) => removeItem(d, list.id, i.id))} accessibilityRole="button" accessibilityLabel={`${i.text} sil`}>
                ✕
              </Text>
            </View>
          ))}
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={ekle}
            returnKeyType="done"
            placeholder="Madde ekle…"
            placeholderTextColor={colors.muted}
            style={styles.input}
            maxLength={200}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 10 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  itemRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: "#2E7D4F", alignItems: "center", justifyContent: "center" },
  boxOn: { backgroundColor: "#2E7D4F" },
  check: { color: "#FFFFFF", fontWeight: "800" },
  itemText: { flex: 1, fontSize: 15, color: colors.text },
  itemDone: { color: colors.muted, textDecorationLine: "line-through" },
  remove: { fontSize: 16, color: colors.muted, paddingHorizontal: 6 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text },
});
