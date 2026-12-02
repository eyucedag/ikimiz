import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { insertRow, newId } from "@/lib/db";
import { formatDuration, MAX_VOICE_MS } from "@/lib/fileUtils";
import { removeStoredFile, uploadFile } from "@/lib/files";
import { useAuth } from "@/providers/AuthProvider";

export default function SesKaydetEkrani() {
  return (
    <RequirePartner title="Sesli anı kaydet" icon="🎙️">
      <SesKaydet />
    </RequirePartner>
  );
}

type Phase = "hazir" | "kayit" | "bitti";

/** Kayıt başlat → durdur → dinle → başlık yaz → kaydet. En fazla 3 dakika. */
function SesKaydet() {
  const { profile } = useAuth();
  // 3 dakika dolunca kayıt kendiliğinden biter; o anda önizlemeye geç.
  const finishRef = useRef<() => void>(() => undefined);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (st) => {
    if (st.isFinished || st.hasError) finishRef.current();
  });
  const rec = useAudioRecorderState(recorder, 250);
  const player = useAudioPlayer(null, { updateInterval: 250 });
  const ps = useAudioPlayerStatus(player);
  const [phase, setPhase] = useState<Phase>("hazir");
  const [uri, setUri] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const [saving, setSaving] = useState(false);
  const stopping = useRef(false);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (safety.current) clearTimeout(safety.current);
    },
    [],
  );

  async function baslat() {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setDenied(true);
      return;
    }
    setDenied(false);
    try {
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: MAX_VOICE_MS / 1000 });
      stopping.current = false;
      setPhase("kayit");
      finishRef.current = () => {
        durdur();
      };
      safety.current = setTimeout(() => finishRef.current(), MAX_VOICE_MS + 500);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kayıt başlatılamadı.");
    }
  }

  async function durdur() {
    if (stopping.current) return;
    stopping.current = true;
    finishRef.current = () => undefined;
    if (safety.current) clearTimeout(safety.current);
    let ms = rec.durationMillis;
    try {
      ms = recorder.getStatus().durationMillis || ms;
    } catch {
      // durum okunamazsa ekrandaki süre kullanılır
    }
    ms = Math.min(MAX_VOICE_MS, ms);
    try {
      await recorder.stop();
    } catch {
      // zaten durmuş olabilir (3 dakika dolunca kendiliğinden durur)
    }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    const file = recorder.uri;
    if (!file) {
      setPhase("hazir");
      return setError("Kayıt alınamadı, tekrar dene.");
    }
    setUri(file);
    setDuration(ms);
    player.replace({ uri: file });
    setPhase("bitti");
  }

  const elapsed = rec.durationMillis;

  function dinle() {
    if (ps.playing) return player.pause();
    if (ps.didJustFinish || (ps.duration > 0 && ps.currentTime >= ps.duration - 0.2)) player.seekTo(0);
    player.play();
  }

  function yeniden() {
    player.pause();
    setUri(null);
    setDuration(0);
    setPhase("hazir");
  }

  async function kaydet() {
    if (!uri || !profile?.couple_id) return;
    if (!title.trim()) return setError("Sesli anıya bir başlık ver.");
    setError(null);
    setSaving(true);
    player.pause();
    const id = newId();
    const ext = uri.split(".").pop()?.toLowerCase() ?? "m4a";
    const path = `${profile.couple_id}/sesli/${id}.${ext}`;
    try {
      await uploadFile(uri, path, ext === "3gp" ? "audio/3gpp" : "audio/mp4");
      const { error } = await insertRow("voice_memories", { id, title: title.trim(), path, duration_ms: Math.round(duration) });
      if (error) {
        await removeStoredFile(path);
        throw new Error(error);
      }
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const left = Math.max(0, MAX_VOICE_MS - elapsed);

  return (
    <Screen>
      <View style={styles.center}>
        {phase === "kayit" ? (
          <>
            <Text style={styles.dot}>●</Text>
            <Text style={styles.time}>{formatDuration(elapsed)}</Text>
            <Text style={styles.meta}>Kalan süre {formatDuration(left)}</Text>
          </>
        ) : phase === "bitti" ? (
          <>
            <Pressable onPress={dinle} style={styles.big} accessibilityRole="button" accessibilityLabel={ps.playing ? "Duraklat" : "Kaydı dinle"}>
              <Text style={styles.bigIcon}>{ps.playing ? "❚❚" : "▶"}</Text>
            </Pressable>
            <Text style={styles.time}>
              {formatDuration(ps.currentTime * 1000)} / {formatDuration(duration)}
            </Text>
            <Text style={styles.meta}>Kaydetmeden önce dinleyebilirsin.</Text>
          </>
        ) : (
          <>
            <Text style={{ fontSize: 64 }}>🎙️</Text>
            <Text style={styles.meta}>En fazla 3 dakika</Text>
          </>
        )}
      </View>

      {phase === "hazir" ? <Button title="● Kayıt başlat" onPress={baslat} /> : null}
      {phase === "kayit" ? <Button title="■ Durdur" onPress={durdur} /> : null}
      {phase === "bitti" ? (
        <>
          <Field label="Başlık" value={title} onChangeText={setTitle} maxLength={120} placeholder="Sabah günaydın mesajı" editable={!saving} />
          <Message text={error} />
          <Button title={saving ? "Yükleniyor…" : "Kaydet"} onPress={kaydet} loading={saving} />
          {!saving ? <Button title="Sil ve yeniden kaydet" variant="link" onPress={yeniden} /> : null}
        </>
      ) : (
        <Message text={error} />
      )}

      {denied ? (
        <View style={{ gap: 8 }}>
          <Body>
            Mikrofon izni verilmedi. Sesli anı kaydetmek için telefonunun Ayarlar bölümünden İkimiz’e (Expo Go’da denerken Expo Go’ya) mikrofon izni
            verebilirsin. Uygulamanın geri kalanını kullanmaya devam edebilirsin.
          </Body>
          <Button title="Ayarları aç" variant="secondary" onPress={() => Linking.openSettings()} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center", gap: 8, minHeight: 220, backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.border },
  dot: { fontSize: 28, color: "#D64545" },
  time: { fontSize: 34, fontWeight: "800", color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  big: { width: 84, height: 84, borderRadius: 42, backgroundColor: "#7A3E9D", alignItems: "center", justifyContent: "center" },
  bigIcon: { color: "#FFFFFF", fontSize: 28, fontWeight: "800" },
});
