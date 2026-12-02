import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/Photo";
import { RequirePartner } from "@/components/RequirePartner";
import { Text, TextInput } from "@/components/Text";
import { Body, Button, Card, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { addDays, formatLongDate, todayISO } from "@/lib/dates";
import { upsertRow } from "@/lib/db";
import { MOOD_NOTE_MAX, MOODS, moodInfo, type MoodKey } from "@/lib/moods";
import type { Mood } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

type DayMood = Mood & { mood_date: string };

export default function RuhHalimEkrani() {
  return (
    <RequirePartner title="Ruh Halim" icon="🙂">
      <RuhHalim />
    </RequirePartner>
  );
}

/**
 * Her partner günde bir duygu (+ isteğe bağlı 280 karakterlik not) paylaşır.
 * Gün içinde değiştirmek aynı kaydı günceller. Üstte bugün, altta son 30 gün.
 */
function RuhHalim() {
  const { profile, partner } = useAuth();
  const today = todayISO();
  const { rows: moods } = useCoupleTable<DayMood>("moods", {
    orderBy: "mood_date",
    descending: true,
    since: { mood_date: addDays(today, -29) },
  });

  const mineToday = moods.find(
    (m) => m.user_id === profile?.id && m.mood_date === today,
  );
  const theirsToday = moods.find(
    (m) => m.user_id === partner?.id && m.mood_date === today,
  );

  // Son 30 gün: gün gün iki paylaşım
  const days = Array.from({ length: 30 }, (_, i) => addDays(today, -i)).filter(
    (d) => moods.some((m) => m.mood_date === d),
  );

  return (
    <Screen>
      <View style={styles.todayRow}>
        <Slot
          who="Sen"
          name={profile?.display_name ?? "Sen"}
          avatar={profile?.avatar_path}
          mood={mineToday}
        />
        <Slot
          who={partner?.display_name ?? "Partnerin"}
          name={partner?.display_name ?? "?"}
          avatar={partner?.avatar_path}
          mood={theirsToday}
        />
      </View>

      <MoodEditor
        key={mineToday?.updated_at ?? "yeni"}
        current={mineToday ?? null}
        today={today}
      />

      <Text style={styles.section}>Son 30 gün</Text>
      {days.length === 0 ? <Body muted>Henüz geçmiş yok.</Body> : null}
      {days.map((d) => {
        const mine = moods.find(
          (m) => m.user_id === profile?.id && m.mood_date === d,
        );
        const theirs = moods.find(
          (m) => m.user_id === partner?.id && m.mood_date === d,
        );
        return (
          <View
            key={d}
            style={styles.historyRow}
            accessible
            accessibilityLabel={`${formatLongDate(d)}: sen ${mine ? moodInfo(mine.mood).label : "paylaşmadın"}, ${partner?.display_name ?? "partnerin"} ${theirs ? moodInfo(theirs.mood).label : "paylaşmadı"}`}
          >
            <Text style={styles.historyDate}>
              {d === today ? "Bugün" : formatLongDate(d)}
            </Text>
            <Text style={styles.historyEmoji}>
              {mine ? moodInfo(mine.mood).emoji : "·"}
            </Text>
            <Text style={styles.historyEmoji}>
              {theirs ? moodInfo(theirs.mood).emoji : "·"}
            </Text>
          </View>
        );
      })}
      {days.length > 0 ? (
        <Body muted>
          Sütunlar: sen · {partner?.display_name ?? "partnerin"}
        </Body>
      ) : null}
    </Screen>
  );
}

function Slot({
  who,
  name,
  avatar,
  mood,
}: {
  who: string;
  name: string;
  avatar?: string | null;
  mood?: DayMood;
}) {
  const info = mood ? moodInfo(mood.mood) : null;
  return (
    <View
      style={styles.slot}
      accessible
      accessibilityLabel={`${who} bugün: ${info ? info.label : "henüz paylaşmadı"}`}
    >
      <View style={styles.slotHead}>
        <Avatar path={avatar} name={name} size={24} />
        <Text style={styles.slotWho} numberOfLines={1}>
          {who}
        </Text>
      </View>
      <Text style={{ fontSize: 44 }}>{info?.emoji ?? "…"}</Text>
      <Text style={styles.slotLabel}>{info?.label ?? "Henüz paylaşmadı"}</Text>
      {mood?.note ? (
        <Text style={styles.slotNote} numberOfLines={4}>
          “{mood.note}”
        </Text>
      ) : null}
    </View>
  );
}

function MoodEditor({
  current,
  today,
}: {
  current: DayMood | null;
  today: string;
}) {
  const { profile } = useAuth();
  const [selected, setSelected] = useState<MoodKey | null>(
    (current?.mood as MoodKey) ?? null,
  );
  const [note, setNote] = useState(current?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  async function paylas() {
    if (!selected || !profile)
      return setMsg({ text: "Bir duygu seç.", tone: "error" });
    setMsg(null);
    setSaving(true);
    const { error } = await upsertRow(
      "moods",
      {
        user_id: profile.id,
        mood_date: today,
        mood: selected,
        note: note.trim() || null,
        updated_at: new Date().toISOString(),
      },
      "user_id,mood_date",
    );
    setSaving(false);
    if (error) return setMsg({ text: error, tone: "error" });
    setMsg({
      text: current ? "Bugünkü paylaşımın güncellendi." : "Paylaşıldı.",
      tone: "success",
    });
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>
        {current ? "Bugünkü duygunu değiştir" : "Bugün nasılsın?"}
      </Text>
      <View style={styles.grid}>
        {MOODS.map((m) => (
          <Pressable
            key={m.key}
            onPress={() => setSelected(m.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected: selected === m.key }}
            accessibilityLabel={m.label}
            style={[styles.chip, selected === m.key && styles.chipOn]}
          >
            <Text style={{ fontSize: 28 }}>{m.emoji}</Text>
            <Text style={styles.chipText} numberOfLines={1}>
              {m.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="Kısa bir not (isteğe bağlı)"
        placeholderTextColor={colors.muted}
        maxLength={MOOD_NOTE_MAX}
        multiline
        style={styles.input}
      />
      <Text style={styles.counter}>
        {note.length}/{MOOD_NOTE_MAX}
      </Text>
      <Message text={msg?.text ?? null} tone={msg?.tone} />
      <Button
        title={current ? "Güncelle" : "Paylaş"}
        onPress={paylas}
        loading={saving}
        disabled={!selected}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  todayRow: { flexDirection: "row", gap: 12 },
  slot: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  slotHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  slotWho: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.muted,
    flexShrink: 1,
  },
  slotLabel: { fontSize: 15, fontWeight: "700", color: colors.text },
  slotNote: { fontSize: 13, color: colors.text, textAlign: "center" },
  cardTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    width: "31%",
    flexGrow: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipOn: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primarySoft,
  },
  chipText: { fontSize: 12, color: colors.text, marginTop: 2 },
  input: {
    minHeight: 70,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  counter: { alignSelf: "flex-end", fontSize: 12, color: colors.muted },
  section: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    marginTop: 4,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  historyDate: { flex: 1, fontSize: 14, color: colors.text },
  historyEmoji: { width: 44, textAlign: "center", fontSize: 22 },
});
