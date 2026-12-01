import { useMemo, useState } from "react";
import {
  Alert,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  Body,
  Button,
  Card,
  colors,
  Message,
  Screen,
  Title,
} from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { fromISODate, timeAgo, todayISO } from "@/lib/dates";
import { MOODS, moodInfo, type MoodKey } from "@/lib/moods";
import {
  errorMessage,
  supabase,
  type Kiss,
  type Mood,
  type Note,
} from "@/lib/supabase";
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

export default function BizEkrani() {
  const { profile, partner } = useAuth();
  const me = profile?.id;
  const partnerName = partner?.display_name ?? "Eşin";

  return (
    <Screen>
      <Title>Biz</Title>
      <MoodCard me={me} partnerId={partner?.id} partnerName={partnerName} />
      <KissCard me={me} partnerName={partnerName} />
      <NotesCard me={me} partnerName={partnerName} />
    </Screen>
  );
}

// ---------------------------------------------------------------------------
// Ruh Halim
// ---------------------------------------------------------------------------

function MoodCard({
  me,
  partnerId,
  partnerName,
}: {
  me?: string;
  partnerId?: string;
  partnerName: string;
}) {
  const { rows: moods } = useCoupleTable<Mood>("moods", {
    orderBy: "created_at",
    descending: true,
    limit: 30,
  });
  const mine = moods.find((m) => m.user_id === me);
  const theirs = moods.find((m) => m.user_id === partnerId);

  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<MoodKey | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function kaydet() {
    if (!selected) return setError("Bir ruh hâli seçin.");
    setError(null);
    setSaving(true);
    const { error } = await supabase
      .from("moods")
      .insert({ mood: selected, note: note.trim() || null });
    setSaving(false);
    if (error) return setError(errorMessage(error));
    setEditing(false);
    setSelected(null);
    setNote("");
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>Ruh hâlimiz</Text>
      <View style={styles.moodRow}>
        <MoodSlot who="Sen" mood={mine} />
        <MoodSlot who={partnerName} mood={theirs} />
      </View>

      {editing ? (
        <>
          <View style={styles.moodGrid}>
            {MOODS.map((m) => (
              <Pressable
                key={m.key}
                onPress={() => setSelected(m.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: selected === m.key }}
                accessibilityLabel={m.label}
                style={[
                  styles.moodChip,
                  selected === m.key && styles.moodChipOn,
                ]}
              >
                <Text style={{ fontSize: 26 }}>{m.emoji}</Text>
                <Text style={styles.moodChipText}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Kısa bir not (isteğe bağlı)"
            placeholderTextColor={colors.muted}
            maxLength={140}
            style={styles.input}
          />
          <Message text={error} />
          <Button
            title="Paylaş"
            onPress={kaydet}
            loading={saving}
            disabled={!selected}
          />
          <Button
            title="Vazgeç"
            variant="link"
            onPress={() => setEditing(false)}
          />
        </>
      ) : (
        <Button
          title="Ruh hâlimi güncelle"
          variant="secondary"
          onPress={() => setEditing(true)}
        />
      )}
    </Card>
  );
}

function MoodSlot({ who, mood }: { who: string; mood?: Mood }) {
  const info = mood ? moodInfo(mood.mood) : null;
  return (
    <View
      style={styles.moodSlot}
      accessible
      accessibilityLabel={`${who}: ${info ? info.label : "henüz paylaşılmadı"}`}
    >
      <Text style={styles.moodWho} numberOfLines={1}>
        {who}
      </Text>
      <Text style={{ fontSize: 40 }}>{info?.emoji ?? "…"}</Text>
      <Text style={styles.moodLabel}>{info?.label ?? "Henüz yok"}</Text>
      {mood?.note ? (
        <Text style={styles.moodNote} numberOfLines={2}>
          “{mood.note}”
        </Text>
      ) : null}
      {mood ? (
        <Text style={styles.meta}>{timeAgo(mood.created_at)}</Text>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Öpücük
// ---------------------------------------------------------------------------

function KissCard({ me, partnerName }: { me?: string; partnerName: string }) {
  const startOfToday = useMemo(() => fromISODate(todayISO()).toISOString(), []);
  const { rows: kisses, setRows } = useCoupleTable<Kiss>("kisses", {
    orderBy: "created_at",
    since: { created_at: startOfToday },
  });
  const [scale] = useState(() => new Animated.Value(1));
  const [error, setError] = useState<string | null>(null);

  const sent = kisses.filter((k) => k.sender_id === me).length;
  const received = kisses.length - sent;
  const last = [...kisses].reverse().find((k) => k.sender_id !== me);

  async function gonder() {
    setError(null);
    Animated.sequence([
      Animated.spring(scale, {
        toValue: 1.35,
        useNativeDriver: true,
        speed: 40,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        friction: 4,
      }),
    ]).start();
    // Anında say; sunucu onayı canlı senkronla gelir.
    const temp: Kiss = {
      id: `temp-${Date.now()}`,
      couple_id: "",
      sender_id: me ?? "",
      created_at: new Date().toISOString(),
    };
    setRows((rows) => [...rows, temp]);
    const { error } = await supabase.from("kisses").insert({});
    if (error) {
      setRows((rows) => rows.filter((r) => r.id !== temp.id));
      setError(errorMessage(error));
    }
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>Öpücük</Text>
      <View style={{ alignItems: "center", gap: 8 }}>
        <Pressable
          onPress={gonder}
          accessibilityRole="button"
          accessibilityLabel={`${partnerName} için öpücük gönder`}
          hitSlop={12}
        >
          <Animated.View
            style={[styles.kissButton, { transform: [{ scale }] }]}
          >
            <Text style={{ fontSize: 56 }}>💋</Text>
          </Animated.View>
        </Pressable>
        <Body muted>Dokun, {partnerName} hemen görsün</Body>
        <Text style={styles.kissStats}>
          Bugün: sen {sent} · {partnerName} {received}
        </Text>
        {last ? (
          <Text style={styles.meta}>
            Son öpücük {timeAgo(last.created_at)} geldi
          </Text>
        ) : null}
      </View>
      <Message text={error} />
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Notlar
// ---------------------------------------------------------------------------

function NotesCard({ me, partnerName }: { me?: string; partnerName: string }) {
  const { rows: notes, setRows } = useCoupleTable<Note>("notes", {
    orderBy: "created_at",
    descending: true,
    limit: 20,
  });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function gonder() {
    const body = text.trim();
    if (!body) return;
    setError(null);
    setSending(true);
    const { error } = await supabase.from("notes").insert({ body });
    setSending(false);
    if (error) return setError(errorMessage(error));
    setText("");
  }

  async function sil(note: Note) {
    if (note.author_id !== me) return;
    if (!(await confirm("Notu sil", "Bu not ikiniz için de silinecek.", "Sil")))
      return;
    setRows((rows) => rows.filter((r) => r.id !== note.id));
    const { error } = await supabase.from("notes").delete().eq("id", note.id);
    if (error) setError(errorMessage(error));
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>Notlar</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={`${partnerName} için bir not bırak…`}
        placeholderTextColor={colors.muted}
        maxLength={500}
        multiline
        style={[styles.input, { minHeight: 70, textAlignVertical: "top" }]}
      />
      <Message text={error} />
      <Button
        title="Notu bırak 💌"
        onPress={gonder}
        loading={sending}
        disabled={!text.trim()}
      />

      {notes.length === 0 ? <Body muted>Henüz not yok.</Body> : null}
      {notes.map((n) => {
        const mine = n.author_id === me;
        return (
          <Pressable
            key={n.id}
            onLongPress={() => sil(n)}
            disabled={!mine}
            accessibilityHint={mine ? "Silmek için basılı tutun" : undefined}
            style={[styles.note, mine ? styles.noteMine : styles.noteTheirs]}
          >
            <Text style={styles.noteBody}>{n.body}</Text>
            <Text style={styles.meta}>
              {mine ? "Sen" : partnerName} · {timeAgo(n.created_at)}
            </Text>
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  moodRow: { flexDirection: "row", gap: 12 },
  moodSlot: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.bg,
  },
  moodWho: { fontSize: 14, fontWeight: "600", color: colors.muted },
  moodLabel: { fontSize: 15, fontWeight: "600", color: colors.text },
  moodNote: {
    fontSize: 13,
    color: colors.text,
    textAlign: "center",
    paddingHorizontal: 8,
  },
  moodGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "space-between",
  },
  moodChip: {
    width: "23%",
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  moodChipOn: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: "#FCE8ED",
  },
  moodChipText: { fontSize: 12, color: colors.text, marginTop: 2 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  kissButton: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "#FCE8ED",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.primary,
  },
  kissStats: { fontSize: 15, fontWeight: "600", color: colors.primary },
  meta: { fontSize: 12, color: colors.muted },
  note: { borderRadius: 12, padding: 12, gap: 4, maxWidth: "90%" },
  noteMine: { alignSelf: "flex-end", backgroundColor: "#FCE8ED" },
  noteTheirs: {
    alignSelf: "flex-start",
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noteBody: { fontSize: 15, color: colors.text, lineHeight: 21 },
});
