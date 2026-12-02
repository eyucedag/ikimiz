import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { confirm } from "@/lib/confirm";
import { deleteRows } from "@/lib/db";
import { noteBackground } from "@/lib/noteStyles";
import { supabase, type Note } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

/** Notun tam metni, gönderen ve zaman. Alıcı açınca okundu olarak işaretlenir. */
export default function NotEkrani() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, partner } = useAuth();
  const { rows, loading } = useCoupleTable<Note>("notes", {
    orderBy: "created_at",
    match: { id },
  });
  const note = rows[0];
  const [error, setError] = useState<string | null>(null);

  const mine = note?.author_id === profile?.id;
  const shouldMark = Boolean(note && !mine && !note.read_at);
  useEffect(() => {
    if (shouldMark)
      supabase.rpc("mark_note_read", { note_id: id }).then(() => {});
  }, [shouldMark, id]);

  if (!note)
    return (
      <Screen>
        <Body muted>
          {loading ? "Yükleniyor…" : "Not bulunamadı; silinmiş olabilir."}
        </Body>
      </Screen>
    );

  const sent = new Date(note.created_at).toLocaleString("tr-TR", {
    dateStyle: "long",
    timeStyle: "short",
  });

  async function sil() {
    if (
      !(await confirm(
        "Notu sil",
        `"${note.body.slice(0, 40)}…" notu ortak alandan kaldırılacak.`,
        "Sil",
      ))
    )
      return;
    const { error } = await deleteRows("notes", [note.id]);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <View
        style={[
          styles.card,
          { backgroundColor: noteBackground(note.background) ?? colors.card },
        ]}
      >
        {note.emoji ? <Text style={styles.emoji}>{note.emoji}</Text> : null}
        <Text style={styles.body} selectable>
          {note.body}
        </Text>
      </View>
      <Text style={styles.meta}>
        {mine ? "Sen" : (partner?.display_name ?? "Partnerin")} · {sent}
      </Text>
      {mine ? (
        <Text style={styles.meta}>
          {note.read_at
            ? `Okundu · ${new Date(note.read_at).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })}`
            : "Henüz okunmadı"}
        </Text>
      ) : null}
      <Message text={error} />
      {mine ? <Button title="Notu sil" variant="link" onPress={sil} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 22,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emoji: { fontSize: 36 },
  body: { fontSize: 22, lineHeight: 31, color: colors.text, fontWeight: "600" },
  meta: { fontSize: 14, color: colors.muted },
});
