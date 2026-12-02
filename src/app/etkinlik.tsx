import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  View,
} from "react-native";

import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import {
  addDays,
  formatLongDate,
  formatTime,
  parseTimeInput,
  todayISO,
} from "@/lib/dates";
import { deleteRows, insertRow, updateGuarded } from "@/lib/db";
import { REPEAT_OPTIONS, type Repeat } from "@/lib/recurrence";
import type { CalendarEvent } from "@/lib/supabase";
import { Text } from "@/components/Text";

const REMINDER_OPTIONS: { value: 15 | 60 | 1440 | null; label: string }[] = [
  { value: null, label: "Yok" },
  { value: 15, label: "15 dk önce" },
  { value: 60, label: "1 saat önce" },
  { value: 1440, label: "1 gün önce" },
];

function confirmDelete(recurring: boolean): Promise<boolean> {
  const message = recurring
    ? "Bu tekrarlayan etkinliğin tüm tekrarları ikiniz için de silinecek."
    : "Bu etkinlik ikiniz için de silinecek.";
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert("Etkinliği sil", message, [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
      { text: "Sil", style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

export default function EtkinlikEkrani() {
  const params = useLocalSearchParams<{ id?: string; date?: string; title?: string; time?: string }>();
  if (!params.id)
    return (
      <EventForm
        initial={null}
        defaultDate={params.date ?? todayISO()}
        defaultTitle={params.title}
        defaultTime={params.time}
      />
    );
  return <EditEvent id={params.id} />;
}

/** Düzenlenecek etkinliği (yalnızca onu) yükler. */
function EditEvent({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows: events, loading } = useCoupleTable<CalendarEvent>("events", {
    orderBy: "event_date",
    match: { id },
  });
  const event = events[0];
  if (!event)
    return (
      <Screen>
        <Body muted>
          {loading ? "Yükleniyor…" : "Etkinlik bulunamadı; silinmiş olabilir."}
        </Body>
      </Screen>
    );
  return (
    <EventForm key={`${event.id}:${version}`}
      onReload={() => setVersion((v) => v + 1)} initial={event} defaultDate={event.event_date} />
  );
}

function EventForm({
  initial,
  onReload,
  defaultDate,
  defaultTitle,
  defaultTime,
}: {
  initial: CalendarEvent | null; onReload?: () => void;
  defaultDate: string;
  defaultTitle?: string;
  defaultTime?: string;
}) {
  const guard = useEditBase(initial?.updated_at);
  const editing = Boolean(initial);

  const [title, setTitle] = useState(initial?.title ?? defaultTitle ?? "");
  const [date, setDate] = useState(initial?.event_date ?? defaultDate);
  const [start, setStart] = useState(formatTime(initial?.start_time ?? defaultTime ?? null));
  const [end, setEnd] = useState(formatTime(initial?.end_time ?? null));
  const [note, setNote] = useState(initial?.note ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [repeat, setRepeat] = useState<Repeat>(initial?.repeat ?? "none");
  const [countdown, setCountdown] = useState(initial?.countdown ?? false);
  const [reminderMinutes, setReminderMinutes] = useState<15 | 60 | 1440 | null>(
    initial?.reminder_minutes ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      location: location.trim() || null,
      repeat,
      countdown,
      reminder_minutes: reminderMinutes,
    };
    setSaving(true);
    const { error } = initial
      ? await updateGuarded("events", initial.id, row, guard.base ?? initial.updated_at)
      : await insertRow("events", row);
    setSaving(false);
    if (error) return setError(error);
    router.back();
  }

  async function sil() {
    if (!initial || !(await confirmDelete(initial.repeat !== "none"))) return;
    const { error } = await deleteRows("events", [initial.id]);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <Field
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        placeholder="Akşam yemeği, doğum günü, sinema…"
        maxLength={120}
        autoFocus={!editing}
      />

      <View style={{ gap: 6 }}>
        <Text style={styles.label}>
          {repeat === "none" ? "Tarih" : "Başlangıç tarihi"}
        </Text>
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
        label="Konum (isteğe bağlı)"
        value={location}
        onChangeText={setLocation}
        placeholder="Kadıköy"
        maxLength={120}
      />

      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Tekrar</Text>
        <View style={styles.chips}>
          {REPEAT_OPTIONS.map((o) => (
            <Pressable
              key={o.key}
              onPress={() => setRepeat(o.key)}
              accessibilityRole="radio"
              accessibilityState={{ selected: repeat === o.key }}
              style={[styles.chip, repeat === o.key && styles.chipOn]}
            >
              <Text
                style={[styles.chipText, repeat === o.key && styles.chipTextOn]}
              >
                {o.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {editing && initial?.repeat !== "none" ? (
          <Text style={styles.hint}>
            Değişiklikler bu etkinliğin tüm tekrarlarına uygulanır.
          </Text>
        ) : null}
      </View>

      <View style={{ gap: 6 }}>
        <Text style={styles.label}>Hatırlatma</Text>
        <View style={styles.chips}>
          {REMINDER_OPTIONS.map((o) => (
            <Pressable
              key={String(o.value)}
              onPress={() => setReminderMinutes(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: reminderMinutes === o.value }}
              style={[
                styles.chip,
                reminderMinutes === o.value && styles.chipOn,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  reminderMinutes === o.value && styles.chipTextOn,
                ]}
              >
                {o.label}
              </Text>
            </Pressable>
          ))}
        </View>
        {reminderMinutes && !start.trim() ? (
          <Text style={styles.hint}>
            {reminderMinutes === 1440
              ? "Tüm gün planlarda bir önceki akşam 20:00'de hatırlatılır."
              : "Tüm gün planlarda o sabah 09:00'da hatırlatılır."}
          </Text>
        ) : null}
        {reminderMinutes ? (
          <Text style={styles.hint}>İkinizin telefonunda da hatırlatılır.</Text>
        ) : null}
      </View>

      <View style={styles.switchRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Geri sayım kartı</Text>
          <Text style={styles.hint}>
            Bugün ekranında “X gün kaldı” olarak görünsün
          </Text>
        </View>
        <Switch
          value={countdown}
          onValueChange={setCountdown}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel="Geri sayım kartı"
        />
      </View>

      <Field
        label="Açıklama"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={1000}
        style={styles.note}
        placeholder="İsteğe bağlı"
      />

      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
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
  hint: { fontSize: 13, color: colors.muted },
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, color: colors.text },
  chipTextOn: { color: colors.primaryText, fontWeight: "600" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12 },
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
