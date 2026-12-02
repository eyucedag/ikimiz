import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { VoiceMemory } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { timeAgo } from "@/lib/dates";
import { deleteRows, updateGuarded } from "@/lib/db";
import { formatDuration } from "@/lib/fileUtils";
import { removeStoredFile } from "@/lib/files";
import { signedUrl } from "@/lib/photos";
import { useAuth } from "@/providers/AuthProvider";

export default function SesliAnilarEkrani() {
  return (
    <RequirePartner title="Sesli Anılar" icon="🎙️">
      <SesliAnilar />
    </RequirePartner>
  );
}

/** Kayıtlı sesli anılar: dinle, başlığı düzenle, sil. Tek oynatıcı paylaşılır. */
function SesliAnilar() {
  const { profile, partner } = useAuth();
  const { rows, loading } = useCoupleTable<VoiceMemory>("voice_memories", { orderBy: "created_at", descending: true });
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [current, setCurrent] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
  }, []);

  async function cal(v: VoiceMemory) {
    setError(null);
    if (current === v.id) {
      if (status.playing) player.pause();
      else {
        if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.2)) await player.seekTo(0);
        player.play();
      }
      return;
    }
    const url = await signedUrl(v.path);
    if (!url) return setError("Kayıt açılamadı; internet bağlantını kontrol et.");
    player.replace({ uri: url });
    setCurrent(v.id);
    player.play();
  }

  async function sil(v: VoiceMemory) {
    if (!(await confirm("Sesli anıyı sil", `"${v.title}" ikinizin alanından kaldırılacak.`, "Sil"))) return;
    if (current === v.id) {
      player.pause();
      setCurrent(null);
    }
    const { error } = await deleteRows("voice_memories", [v.id]);
    if (error) return setError(error);
    await removeStoredFile(v.path);
  }

  const who = (id: string | null) => (id === profile?.id ? "Sen" : id === partner?.id ? partner.display_name : "Partnerin");

  return (
    <Screen>
      <Button title="🎙️ Yeni kayıt" onPress={() => router.push("/sesli-anilar/kaydet")} />
      <Message text={error} />
      {!loading && rows.length === 0 ? <Body muted>Bir şarkı mırıldanması, bir “günaydın”, bir kahkaha… En fazla 3 dakikalık sesli anılar kaydedin.</Body> : null}
      {rows.map((v) => {
        const active = current === v.id;
        const playing = active && status.playing;
        const progress = active && status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;
        return (
          <View key={v.id} style={styles.item}>
            <View style={styles.head}>
              <Pressable
                onPress={() => cal(v)}
                accessibilityRole="button"
                accessibilityLabel={playing ? `${v.title} duraklat` : `${v.title} dinle`}
                style={({ pressed }) => [styles.play, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.playIcon}>{playing ? "❚❚" : "▶"}</Text>
              </Pressable>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title} numberOfLines={2}>
                  {v.title}
                </Text>
                <Text style={styles.meta}>
                  {active ? `${formatDuration(status.currentTime * 1000)} / ` : ""}
                  {formatDuration(v.duration_ms)} · {who(v.created_by)} · {timeAgo(v.created_at)}
                </Text>
              </View>
              <IconButton icon="✏️" label={`${v.title} başlığını düzenle`} onPress={() => setEditing(editing === v.id ? null : v.id)} />
              <IconButton icon="🗑️" label={`${v.title} sil`} onPress={() => sil(v)} />
            </View>
            {active ? (
              <View style={styles.bar}>
                <View style={[styles.barFill, { width: `${progress * 100}%` }]} />
              </View>
            ) : null}
            {editing === v.id ? <TitleEditor memory={v} onClose={() => setEditing(null)} /> : null}
          </View>
        );
      })}
    </Screen>
  );
}

function TitleEditor({ memory, onClose }: { memory: VoiceMemory; onClose: () => void }) {
  const [title, setTitle] = useState(memory.title);
  const [error, setError] = useState<string | null>(null);
  const guard = useEditBase(memory.updated_at);
  function reload() {
    setTitle(memory.title);
    setError(null);
    guard.resetBase();
  }
  async function kaydet() {
    if (!title.trim()) return setError("Başlık boş olamaz.");
    const { error } = await updateGuarded("voice_memories", memory.id, { title: title.trim() }, guard.base ?? memory.updated_at);
    if (error) return setError(error);
    onClose();
  }
  return (
    <View style={{ gap: 8 }}>
      <Field label="Başlık" value={title} onChangeText={setTitle} maxLength={120} autoFocus />
      <ConflictBanner visible={guard.stale} onReload={reload} />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} />
    </View>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 8 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#7A3E9D", alignItems: "center", justifyContent: "center" },
  playIcon: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  title: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: "hidden" },
  barFill: { height: 4, backgroundColor: "#7A3E9D" },
});
