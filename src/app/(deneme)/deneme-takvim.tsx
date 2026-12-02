import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { Text } from "@/components/Text";
import { TrialBanner } from "@/components/TrialBanner";
import { Body, Button, Card, colors, Field, Message, Screen } from "@/components/ui";
import { formatShortDate, parseDateInput, parseTimeInput, todayISO } from "@/lib/dates";
import { addEvent, removeEvent, splitEvents, type TrialEvent } from "@/lib/trial";
import { useTrial } from "@/providers/TrialProvider";

export default function DenemeTakvim() {
  const { data, update } = useTrial();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(formatShortDate(todayISO()));
  const [time, setTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { upcoming, past } = splitEvents(data, todayISO());

  function ekle() {
    if (!title.trim()) return setError("Planın adını yaz.");
    const iso = parseDateInput(date);
    if (!iso) return setError("Tarihi GG.AA.YYYY biçiminde yaz.");
    let t: string | null = null;
    if (time.trim()) {
      t = parseTimeInput(time);
      if (!t) return setError("Saati SS:DD biçiminde yaz (ör. 19:30).");
    }
    setError(null);
    update((d) => addEvent(d, { title, date: iso, time: t }));
    setTitle("");
    setTime("");
  }

  const row = (e: TrialEvent) => (
    <View key={e.id} style={styles.item}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{e.title}</Text>
        <Text style={styles.meta}>
          {formatShortDate(e.date)}
          {e.time ? ` · ${e.time.slice(0, 5)}` : " · tüm gün"}
        </Text>
      </View>
      <IconButton icon="🗑️" label={`${e.title} sil`} onPress={() => update((d) => removeEvent(d, e.id))} />
    </View>
  );

  return (
    <Screen>
      <TrialBanner />
      <Card>
        <Field label="Plan" value={title} onChangeText={setTitle} maxLength={120} placeholder="Akşam yemeği" />
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Field label="Tarih" value={date} onChangeText={setDate} placeholder="GG.AA.YYYY" keyboardType="numbers-and-punctuation" maxLength={10} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Saat (isteğe bağlı)" value={time} onChangeText={setTime} placeholder="19:30" keyboardType="numbers-and-punctuation" maxLength={5} />
          </View>
        </View>
        <Message text={error} />
        <Button title="Ekle" onPress={ekle} />
      </Card>
      {upcoming.length === 0 && past.length === 0 ? <Body muted>Henüz plan yok. Bir tane ekleyip dene.</Body> : null}
      {upcoming.length ? <Text style={styles.section}>Yaklaşanlar</Text> : null}
      {upcoming.map(row)}
      {past.length ? <Text style={styles.section}>Geçmiş</Text> : null}
      {past.map(row)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12 },
  title: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  section: { fontSize: 14, fontWeight: "700", color: colors.muted },
});
