import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";

import { Photo } from "@/components/Photo";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { formatFullDate } from "@/lib/dates";
import { agoText } from "@/lib/recurrence";
import { deleteRows } from "@/lib/db";
import { removePhoto } from "@/lib/photos";
import type { Memory } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Text } from "@/components/Text";

function confirmDelete(): Promise<boolean> {
  const message = "Bu anı ve fotoğrafı ikiniz için de silinecek.";
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert("Anıyı sil", message, [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
      { text: "Sil", style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

export default function AniEkrani() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, partner } = useAuth();
  const { rows, loading } = useCoupleTable<Memory>("memories", {
    orderBy: "memory_date",
    match: { id },
  });
  const memory = rows.find((m) => m.id === id);
  const [error, setError] = useState<string | null>(null);

  if (!memory)
    return (
      <Screen>
        <Body muted>
          {loading ? "Yükleniyor…" : "Anı bulunamadı; silinmiş olabilir."}
        </Body>
      </Screen>
    );

  const who =
    memory.created_by === profile?.id
      ? "Sen"
      : (partner?.display_name ?? "Eşin");

  async function sil() {
    if (!memory || !(await confirmDelete())) return;
    const { error } = await deleteRows("memories", [memory.id]);
    if (error) return setError(error);
    await removePhoto(memory.photo_path);
    router.back();
  }

  return (
    <Screen>
      <Stack.Screen
        options={{ title: memory.is_milestone ? "🌟 İlklerimizden" : "Anı" }}
      />
      {memory.photo_path ? (
        <Photo
          path={memory.photo_path}
          style={styles.photo}
          accessibilityLabel={memory.title}
        />
      ) : null}
      <View style={{ gap: 4 }}>
        <Text style={styles.title}>{memory.title}</Text>
        <Text style={styles.meta}>
          {formatFullDate(memory.memory_date)} · {agoText(memory.memory_date)}
        </Text>
      </View>
      {memory.note ? <Text style={styles.note}>{memory.note}</Text> : null}
      <Text style={styles.meta}>{who} ekledi</Text>
      <Message text={error} />
      <Button
        title="Düzenle"
        variant="secondary"
        onPress={() =>
          router.push({
            pathname: "/anilar/duzenle",
            params: { id: memory.id },
          })
        }
      />
      <Button title="Anıyı sil" variant="link" onPress={sil} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { width: "100%", aspectRatio: 1, borderRadius: 16 },
  title: { fontSize: 24, fontWeight: "800", color: colors.text },
  meta: { fontSize: 14, color: colors.muted },
  note: { fontSize: 16, lineHeight: 24, color: colors.text },
});
