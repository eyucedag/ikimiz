import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet } from "react-native";

import { TextInput } from "@/components/Text";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { NotebookEntry } from "@/lib/categoryTypes";
import { insertRow, updateGuarded } from "@/lib/db";
import { useAuth } from "@/providers/AuthProvider";

export default function NotDefteriDuzenle() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!id) return <EntryForm initial={null} />;
  return <EditEntry id={id} />;
}

function EditEntry({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<NotebookEntry>("notebook", { orderBy: "updated_at", match: { id } });
  if (!rows[0])
    return (
      <Screen>
        <Body muted>{loading ? "Yükleniyor…" : "Not bulunamadı; silinmiş olabilir."}</Body>
      </Screen>
    );
  return <EntryForm key={`${rows[0].id}:${version}`} onReload={() => setVersion((v) => v + 1)} initial={rows[0]} />;
}

function EntryForm({ initial, onReload }: { initial: NotebookEntry | null; onReload?: () => void }) {
  const guard = useEditBase(initial?.updated_at);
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
    const { error } = initial ? await updateGuarded("notebook", initial.id, row, guard.base ?? initial.updated_at) : await insertRow("notebook", row);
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
      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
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
