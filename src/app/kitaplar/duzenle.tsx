import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { Body, Button, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Book } from "@/lib/books";
import { confirm } from "@/lib/confirm";
import { deleteRows, insertRow, updateGuarded } from "@/lib/db";

export default function KitapDuzenle() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!id) return <BookForm initial={null} />;
  return <EditBook id={id} />;
}

function EditBook({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<Book>("books", {
    orderBy: "created_at",
    match: { id },
  });
  if (!rows[0])
    return (
      <Screen>
        <Body muted>
          {loading ? "Yükleniyor…" : "Kitap bulunamadı; silinmiş olabilir."}
        </Body>
      </Screen>
    );
  return <BookForm key={`${rows[0].id}:${version}`} onReload={() => setVersion((v) => v + 1)} initial={rows[0]} />;
}

function BookForm({ initial, onReload }: { initial: Book | null; onReload?: () => void }) {
  const guard = useEditBase(initial?.updated_at);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [author, setAuthor] = useState(initial?.author ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function kaydet() {
    if (!title.trim()) return setError("Kitabın adını yaz.");
    setError(null);
    setSaving(true);
    const row = {
      title: title.trim(),
      author: author.trim() || null,
      note: note.trim() || null,
      updated_at: new Date().toISOString(),
    };
    const { error } = initial
      ? await updateGuarded("books", initial.id, row, guard.base ?? initial.updated_at)
      : await insertRow("books", row);
    setSaving(false);
    if (error) return setError(error);
    router.back();
  }

  async function sil() {
    if (
      !initial ||
      !(await confirm(
        "Kitabı sil",
        `"${initial.title}" ortak okuma listesinden kaldırılacak.`,
        "Sil",
      ))
    )
      return;
    const { error } = await deleteRows("books", [initial.id]);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <Field
        label="Kitap adı"
        value={title}
        onChangeText={setTitle}
        maxLength={120}
        autoFocus={!initial}
        placeholder="Kürk Mantolu Madonna"
      />
      <Field
        label="Yazar (isteğe bağlı)"
        value={author}
        onChangeText={setAuthor}
        maxLength={80}
        placeholder="Sabahattin Ali"
      />
      <Field
        label="Not (isteğe bağlı)"
        value={note}
        onChangeText={setNote}
        maxLength={500}
        multiline
        placeholder="Neden okumak istiyoruz?"
      />
      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
      <Message text={error} />
      <Button
        title={initial ? "Kaydet" : "Ekle"}
        onPress={kaydet}
        loading={saving}
      />
      {initial ? <Button title="Sil" variant="link" onPress={sil} /> : null}
    </Screen>
  );
}
