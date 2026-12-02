import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, Card, colors, Field, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Song } from "@/lib/categoryTypes";
import { addDays, formatShortDate, todayISO } from "@/lib/dates";
import { deleteRows, upsertRow } from "@/lib/db";
import { normalizeUrl } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";

export default function SarkiEkrani() {
  return (
    <RequirePartner title="Günün Şarkısı" icon="🎵">
      <GununSarkisi />
    </RequirePartner>
  );
}

/** Her partner günde bir şarkı seçer; aynı gün yeniden seçmek öncekini değiştirir. */
function GununSarkisi() {
  const { profile, partner } = useAuth();
  const today = todayISO();
  const { rows, loading } = useCoupleTable<Song>("songs", {
    orderBy: "song_date",
    descending: true,
    since: { song_date: addDays(today, -60) },
  });
  const mine = rows.find((s) => s.user_id === profile?.id && s.song_date === today) ?? null;
  const theirs = rows.find((s) => s.user_id === partner?.id && s.song_date === today) ?? null;
  const [editing, setEditing] = useState(false);
  const history = rows.filter((s) => s.song_date !== today);

  // Geçmişi günlere grupla
  const days: { date: string; songs: Song[] }[] = [];
  for (const s of history) {
    const last = days[days.length - 1];
    if (last?.date === s.song_date) last.songs.push(s);
    else days.push({ date: s.song_date, songs: [s] });
  }

  return (
    <Screen>
      <View style={styles.pair}>
        <SongBox who="Senin şarkın" song={mine} empty="Henüz seçmedin" onPress={() => setEditing(true)} />
        <SongBox who={`${partner?.display_name ?? "Partnerin"}`} song={theirs} empty="Henüz seçmedi" />
      </View>

      {editing ? (
        <SongForm key={mine?.id ?? "new"} song={mine} onClose={() => setEditing(false)} />
      ) : (
        <Button title={mine ? "Şarkımı değiştir" : "🎵 Bugünün şarkısını seç"} onPress={() => setEditing(true)} />
      )}

      {!loading && days.length ? <Text style={styles.section}>Geçmiş günler</Text> : null}
      {days.map((d) => (
        <View key={d.date} style={styles.day}>
          <Text style={styles.dayTitle}>{formatShortDate(d.date)}</Text>
          {d.songs.map((s) => (
            <SongLine key={s.id} song={s} who={s.user_id === profile?.id ? "Sen" : (partner?.display_name ?? "Partnerin")} />
          ))}
        </View>
      ))}
    </Screen>
  );
}

function open(url: string | null) {
  if (url) Linking.openURL(url).catch(() => undefined);
}

function SongBox({ who, song, empty, onPress }: { who: string; song: Song | null; empty: string; onPress?: () => void }) {
  return (
    <Pressable
      style={styles.box}
      onPress={song?.url ? () => open(song.url) : onPress}
      disabled={!song?.url && !onPress}
      accessibilityRole="button"
      accessibilityLabel={song ? `${who}: ${song.title}, ${song.artist}${song.url ? ", dinlemek için dokun" : ""}` : `${who}: ${empty}`}
    >
      <Text style={styles.who}>{who}</Text>
      <Text style={{ fontSize: 30 }}>{song ? "🎶" : "🎧"}</Text>
      {song ? (
        <>
          <Text style={styles.songTitle} numberOfLines={2}>
            {song.title}
          </Text>
          <Text style={styles.artist} numberOfLines={1}>
            {song.artist}
          </Text>
          {song.url ? <Text style={styles.link}>▶ Dinle</Text> : null}
        </>
      ) : (
        <Text style={styles.artist}>{empty}</Text>
      )}
    </Pressable>
  );
}

function SongLine({ song, who }: { song: Song; who: string }) {
  return (
    <Pressable onPress={() => open(song.url)} disabled={!song.url} style={styles.line} accessibilityRole={song.url ? "link" : "text"}>
      <Text style={{ flex: 1 }} numberOfLines={1}>
        <Text style={{ fontWeight: "700" }}>{who}: </Text>
        {song.title} · {song.artist}
      </Text>
      {song.url ? <Text style={styles.link}>▶</Text> : null}
    </Pressable>
  );
}

function SongForm({ song, onClose }: { song: Song | null; onClose: () => void }) {
  const { profile } = useAuth();
  const [title, setTitle] = useState(song?.title ?? "");
  const [artist, setArtist] = useState(song?.artist ?? "");
  const [url, setUrl] = useState(song?.url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function kaydet() {
    if (!title.trim() || !artist.trim()) return setError("Şarkı adını ve sanatçıyı yaz.");
    const link = normalizeUrl(url);
    if (link === undefined) return setError("Bağlantı geçerli değil (ör. https://open.spotify.com/…).");
    setBusy(true);
    const { error } = await upsertRow(
      "songs",
      { user_id: profile?.id, song_date: todayISO(), title: title.trim(), artist: artist.trim(), url: link, updated_at: new Date().toISOString() },
      "user_id,song_date",
    );
    setBusy(false);
    if (error) return setError(error);
    onClose();
  }

  async function kaldir() {
    if (!song) return;
    const { error } = await deleteRows("songs", [song.id]);
    if (error) return setError(error);
    onClose();
  }

  return (
    <Card>
      <Field label="Şarkı" value={title} onChangeText={setTitle} maxLength={120} autoFocus />
      <Field label="Sanatçı" value={artist} onChangeText={setArtist} maxLength={120} />
      <Field
        label="Bağlantı (Spotify, YouTube… isteğe bağlı)"
        value={url}
        onChangeText={setUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={2000}
      />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} loading={busy} />
      {song ? <Button title="Bugünkü seçimimi kaldır" variant="link" onPress={kaldir} /> : null}
      <Button title="Vazgeç" variant="link" onPress={onClose} />
      <Body muted>Gün içinde yeniden seçersen bugünkü şarkın değişir.</Body>
    </Card>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: 10 },
  box: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    padding: 14,
    minHeight: 170,
    borderRadius: 16,
    backgroundColor: "#F3EAFB",
    borderWidth: 1,
    borderColor: "#E2D2F2",
  },
  who: { fontSize: 13, fontWeight: "700", color: "#7A3FA8" },
  songTitle: { fontSize: 16, fontWeight: "700", color: colors.text, textAlign: "center" },
  artist: { fontSize: 13, color: colors.muted, textAlign: "center" },
  link: { fontSize: 13, fontWeight: "700", color: "#7A3FA8" },
  section: { fontSize: 14, fontWeight: "700", color: colors.muted, marginTop: 4 },
  day: { backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 6 },
  dayTitle: { fontSize: 13, color: colors.muted, fontWeight: "700" },
  line: { flexDirection: "row", gap: 8, alignItems: "center" },
});
