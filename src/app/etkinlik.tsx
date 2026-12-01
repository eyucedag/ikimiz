import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import {
  addDays,
  formatLongDate,
  formatTime,
  parseTimeInput,
  todayISO,
} from "@/lib/dates";
import { errorMessage, supabase, type CalendarEvent } from "@/lib/supabase";

function confirmDelete(): Promise<boolean> {
  if (Platform.OS === "web")
    return Promise.resolve(window.confirm("Etkinlik silinsin mi?"));
  return new Promise((resolve) =>
    Alert.alert("Etkinliği sil", "Bu etkinlik ikiniz için de silinecek.", [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
      { text: "Sil", style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

export default function EtkinlikEkrani() {
  const params = useLocalSearchParams<{ id?: string; date?: string }>();
  const editing = Boolean(params.id);

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(params.date ?? todayISO());
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.id) return;
    supabase
      .from("events")
      .select("*")
      .eq("id", params.id)
      .maybeSingle()
      .then(({ data, error }) => {
        setLoading(false);
        if (error || !data)
          return setError(
            error
              ? errorMessage(error)
              : "Etkinlik bulunamadı; silinmiş olabilir.",
          );
        const e = data as CalendarEvent;
        setTitle(e.title);
        setDate(e.event_date);
        setStart(formatTime(e.start_time));
        setEnd(formatTime(e.end_time));
        setNote(e.note ?? "");
      });
  }, [params.id]);

  async function kaydet() {
    setError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) return setError("Bir başlık yazın.");

    const startTime = start.trim() ? parseTimeInput(start) : null;
    const endTime = end.trim() ? parseTimeInput(end) : null;
    if (start.trim() && !startTime)
      return setError("Başlangıç saati geçersiz (ör. 09:30).");
    if (end.trim() && !endTime)
      return setError("Bitiş saati geçersiz (ör. 11:00).");
    if (endTime && !startTime)
      return setError("Bitiş saati için başlangıç saati de girin.");
    if (startTime && endTime && endTime <= startTime)
      return setError("Bitiş saati başlangıçtan sonra olmalı.");

    const row = {
      title: cleanTitle,
      event_date: date,
      start_time: startTime,
      end_time: endTime,
      note: note.trim() || null,
    };
    setSaving(true);
    const { error } = editing
      ? await supabase.from("events").update(row).eq("id", params.id!)
      : await supabase.from("events").insert(row);
    setSaving(false);
    if (error) return setError(errorMessage(error));
    router.back();
  }

  async function sil() {
    if (!(await confirmDelete())) return;
    const { error } = await supabase
      .from("events")
      .delete()
      .eq("id", params.id!);
    if (error) return setError(errorMessage(error));
    router.back();
  }

  if (loading)
    return (
      <Screen>
        <Body muted>Yükleniyor…</Body>
      </Screen>
    );

  return (
    <Screen>
      <Field
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        placeholder="Akşam yemeği, doktor, sinema…"
        maxLength={120}
        autoFocus={!editing}
      />

      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Tarih</Text>
        <View style={styles.dateRow}>
          <Pressable
            onPress={() => setDate(addDays(date, -1))}
            accessibilityLabel="Önceki gün"
            hitSlop={10}
          >
            <Text style={styles.arrow}>‹</Text>
          </Pressable>
          <Text style={styles.dateText}>{formatLongDate(date)}</Text>
          <Pressable
            onPress={() => setDate(addDays(date, 1))}
            accessibilityLabel="Sonraki gün"
            hitSlop={10}
          >
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.timeRow}>
        <View style={{ flex: 1 }}>
          <Field
            label="Başlangıç"
            value={start}
            onChangeText={setStart}
            placeholder="Tüm gün"
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            onBlur={() => setStart((s) => parseTimeInput(s) ?? s)}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Bitiş"
            value={end}
            onChangeText={setEnd}
            placeholder="—"
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            onBlur={() => setEnd((s) => parseTimeInput(s) ?? s)}
          />
        </View>
      </View>

      <Field
        label="Not"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={1000}
        style={styles.note}
        placeholder="İsteğe bağlı"
      />

      <Message text={error} />
      <Button
        title={editing ? "Kaydet" : "Ekle"}
        onPress={kaydet}
        loading={saving}
      />
      {editing && <Button title="Etkinliği sil" variant="link" onPress={sil} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  arrow: { fontSize: 28, color: colors.primary, paddingHorizontal: 10 },
  dateText: { fontSize: 16, color: colors.text, fontWeight: "500" },
  timeRow: { flexDirection: "row", gap: 12 },
  note: {
    minHeight: 90,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
});
