import { router } from "expo-router";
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
import { deleteRows, insertRow } from "@/lib/db";
import { type Kiss, type Mood, type Note } from "@/lib/supabase";
import { Avatar } from "@/components/Photo";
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
      <View style={styles.tiles}>
        <Pressable
          onPress={() => router.push("/anilar")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
        >
          <Text style={{ fontSize: 28 }}>📸</Text>
          <Text style={styles.tileTitle}>Anılarımız</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/ilklerimiz")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
        >
          <Text style={{ fontSize: 28 }}>🌟</Text>
          <Text style={styles.tileTitle}>İlklerimiz</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/ne-yapsak")}
          accessibilityRole="button"
          style={({ pressed }) => [styles.tile, pressed && { opacity: 0.8 }]}
        >
          <Text style={{ fontSize: 28 }}>🎡</Text>
          <Text style={styles.tileTitle}>Ne yapsak?</Text>
        </Pressable>
      </View>
      <MoodCard
        me={me}
        partnerId={partner?.id}
        partnerName={partnerName}
        myAvatar={profile?.avatar_path}
        partnerAvatar={partner?.avatar_path}
      />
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
  myAvatar,
  partnerAvatar,
}: {
  me?: string;
  partnerId?: string;
  partnerName: string;
  myAvatar?: string | null;
  partnerAvatar?: string | null;
}) {
  const { profile } = useAuth();
  const myName = profile?.display_name ?? "Sen";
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
  const [error, setError] = useState<string | null>(null);

  async function kaydet() {
    if (!selected) return setError("Bir ruh hâli seçin.");
    setError(null);
    const { error } = await insertRow("moods", {
      mood: selected,
      note: note.trim() || null,
    });
    if (error) return setError(error);
    setEditing(false);
    setSelected(null);
    setNote("");
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>Ruh hâlimiz</Text>
      <View style={styles.moodRow}>
        <MoodSlot who="Sen" name={myName} avatar={myAvatar} mood={mine} />
        <MoodSlot
          who={partnerName}
          name={partnerName}
          avatar={partnerAvatar}
          mood={theirs}
        />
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
          <Button title="Paylaş" onPress={kaydet} disabled={!selected} />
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

function MoodSlot({
  who,
  name,
  avatar,
  mood,
}: {
  who: string;
  name: string;
  avatar?: string | null;
  mood?: Mood;
}) {
  const info = mood ? moodInfo(mood.mood) : null;
  return (
    <View
      style={styles.moodSlot}
      accessible
      accessibilityLabel={`${who}: ${info ? info.label : "henüz paylaşılmadı"}`}
    >
      <View style={styles.moodHead}>
        <Avatar path={avatar} name={name} size={24} />
        <Text style={styles.moodWho} numberOfLines={1}>
          {who}
        </Text>
      </View>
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

const GESTURES: {
  kind: Kiss["kind"];
  emoji: string;
  label: string;
  verb: string;
}[] = [
  { kind: "kiss", emoji: "💋", label: "Öpücük", verb: "öpücük gönder" },
  { kind: "hug", emoji: "🤗", label: "Sarılma", verb: "sarıl" },
  { kind: "miss", emoji: "🥺", label: "Özledim", verb: "özlediğini söyle" },
  {
    kind: "thinking",
    emoji: "💭",
    label: "Aklımdasın",
    verb: "aklında olduğunu söyle",
  },
];

function KissCard({ me, partnerName }: { me?: string; partnerName: string }) {
  const startOfToday = useMemo(() => fromISODate(todayISO()).toISOString(), []);
  const { rows: gestures } = useCoupleTable<Kiss>("kisses", {
    orderBy: "created_at",
    since: { created_at: startOfToday },
  });
  const [scales] = useState(() =>
    Object.fromEntries(GESTURES.map((g) => [g.kind, new Animated.Value(1)])),
  );
  const [error, setError] = useState<string | null>(null);

  const lastFromPartner = [...gestures]
    .reverse()
    .find((k) => k.sender_id !== me);
  const lastInfo = lastFromPartner
    ? GESTURES.find((g) => g.kind === lastFromPartner.kind)
    : null;

  async function gonder(kind: Kiss["kind"]) {
    setError(null);
    Animated.sequence([
      Animated.spring(scales[kind], {
        toValue: 1.3,
        useNativeDriver: true,
        speed: 40,
      }),
      Animated.spring(scales[kind], {
        toValue: 1,
        useNativeDriver: true,
        friction: 4,
      }),
    ]).start();
    const { error } = await insertRow("kisses", { kind });
    if (error) setError(error);
  }

  return (
    <Card>
      <Text style={styles.cardTitle}>Jestler</Text>
      <View style={styles.gestureRow}>
        {GESTURES.map((g) => {
          const sent = gestures.filter(
            (k) => k.kind === g.kind && k.sender_id === me,
          ).length;
          const got = gestures.filter(
            (k) => k.kind === g.kind && k.sender_id !== me,
          ).length;
          return (
            <Pressable
              key={g.kind}
              onPress={() => gonder(g.kind)}
              accessibilityRole="button"
              accessibilityLabel={`${partnerName} için ${g.verb}. Bugün ${sent} gönderdin, ${got} aldın.`}
              style={styles.gesture}
              hitSlop={6}
            >
              <Animated.View
                style={[
                  styles.gestureButton,
                  { transform: [{ scale: scales[g.kind] }] },
                ]}
              >
                <Text style={{ fontSize: 34 }}>{g.emoji}</Text>
              </Animated.View>
              <Text style={styles.gestureLabel}>{g.label}</Text>
              <Text style={styles.meta}>
                {sent} · {got}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Body muted>
        Dokun, {partnerName} hemen görsün. Sayılar: bugün gönderdiğin · aldığın.
      </Body>
      {lastFromPartner && lastInfo ? (
        <Text style={styles.meta}>
          Son jest: {lastInfo.emoji} {timeAgo(lastFromPartner.created_at)}
        </Text>
      ) : null}
      <Message text={error} />
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Notlar
// ---------------------------------------------------------------------------

function NotesCard({ me, partnerName }: { me?: string; partnerName: string }) {
  const [limit, setLimit] = useState(20);
  const { rows: notes } = useCoupleTable<Note>("notes", {
    orderBy: "created_at",
    descending: true,
    limit,
  });
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function gonder() {
    const body = text.trim();
    if (!body) return;
    setError(null);
    setText("");
    const { error } = await insertRow("notes", { body });
    if (error) {
      setText(body);
      setError(error);
    }
  }

  async function sil(note: Note) {
    if (note.author_id !== me) return;
    if (!(await confirm("Notu sil", "Bu not ikiniz için de silinecek.", "Sil")))
      return;
    const { error } = await deleteRows("notes", [note.id]);
    if (error) setError(error);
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
      <Button title="Notu bırak 💌" onPress={gonder} disabled={!text.trim()} />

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
      {notes.length === limit ? (
        <Button
          title="Daha eski notlar"
          variant="link"
          onPress={() => setLimit((l) => l + 20)}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  gestureRow: { flexDirection: "row", justifyContent: "space-between" },
  gesture: { alignItems: "center", gap: 4, flex: 1 },
  gestureButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FCE8ED",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  gestureLabel: { fontSize: 12, fontWeight: "600", color: colors.text },
  tiles: { flexDirection: "row", gap: 12 },
  tile: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: 16,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tileTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  moodHead: { flexDirection: "row", alignItems: "center", gap: 6 },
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
