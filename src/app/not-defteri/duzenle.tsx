import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet } from "react-native";

import { TextInput } from "@/components/Text";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { NotebookEntry } from "@/lib/categoryTypes";
import { insertRow, updateRow } from "@/lib/db";
import { useAuth } from "@/providers/AuthProvider";

export default function NotDefteriDuzenle() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!id) return <EntryForm initial={null} />;
  return <EditEntry id={id} />;
}

function EditEntry({ id }: { id: string }) {
  const { rows, loading } = useCoupleTable<NotebookEntry>("notebook", { orderBy: "updated_at", match: { id } });
  if (!rows[0])
    return (
      <Screen>
        <Body muted>{loading ? "Yükleniyor…" : "Not bulunamadı; silinmiş olabilir."}</Body>
      </Screen>
    );
  return <EntryForm key={rows[0].id} initial={rows[0]} />;
}

function EntryForm({ initial }: { initial: NotebookEntry | null }) {
  const { profile } = useAuth();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function kaydet() {
    if (!title.trim()) return setError("Bir başlık yaz.");
    setError(null);
    setSaving(true);
    const row = { title: title.trim(), body, updated_by: profile?.id, updated_at: new Date().toISOString() };
    const { error } = initial ? await updateRow("notebook", initial.id, row) : await insertRow("notebook", row);
    setSaving(false);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <Field label="Başlık" value={title} onChangeText={setTitle} maxLength={120} autoFocus={!initial} placeholder="Kapadokya tatili" />
      <TextInput
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={20000}
        placeholder="Yazmaya başla…"
        placeholderTextColor={colors.muted}
        style={styles.body}
        accessibilityLabel="Not metni"
      />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    minHeight: 320,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text,
  },
});
