import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { Text } from "@/components/Text";
import { TrialBanner } from "@/components/TrialBanner";
import { Body, Button, Card, colors, Field, Screen } from "@/components/ui";
import { timeAgo } from "@/lib/dates";
import { addNote, removeNote } from "@/lib/trial";
import { useTrial } from "@/providers/TrialProvider";

export default function DenemeNotlar() {
  const { data, update } = useTrial();
  const [text, setText] = useState("");

  function ekle() {
    if (!text.trim()) return;
    update((d) => addNote(d, text));
    setText("");
  }

  return (
    <Screen>
      <TrialBanner />
      <Card>
        <Field label="Not" value={text} onChangeText={setText} maxLength={1000} multiline placeholder="Aklına geleni yaz…" />
        <Button title="Kaydet (yalnızca bu cihaza)" onPress={ekle} disabled={!text.trim()} />
      </Card>
      {data.notes.length === 0 ? <Body muted>Henüz not yok.</Body> : null}
      {data.notes.map((n) => (
        <View key={n.id} style={styles.item}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.text}>{n.text}</Text>
            <Text style={styles.meta}>{timeAgo(n.created_at)}</Text>
          </View>
          <IconButton icon="🗑️" label="Notu sil" onPress={() => update((d) => removeNote(d, n.id))} />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12 },
  text: { fontSize: 15, color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
});
