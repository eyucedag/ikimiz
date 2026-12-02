import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { confirm } from "@/lib/confirm";
import { formatShortDate, parseDateInput } from "@/lib/dates";
import { deleteRows, insertRow, updateGuarded } from "@/lib/db";
import {
  SPECIAL_KINDS,
  type SpecialDay,
  type SpecialKind,
} from "@/lib/specialDayUtils";

export default function OzelGunDuzenle() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!id) return <SpecialForm initial={null} />;
  return <EditSpecial id={id} />;
}

function EditSpecial({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<SpecialDay>("special_days", {
    orderBy: "day",
    match: { id },
  });
  if (!rows[0])
    return (
      <Screen>
        <Body muted>
          {loading ? "Yükleniyor…" : "Kayıt bulunamadı; silinmiş olabilir."}
        </Body>
      </Screen>
    );
  return <SpecialForm key={`${rows[0].id}:${version}`} onReload={() => setVersion((v) => v + 1)} initial={rows[0]} />;
}

function SpecialForm({ initial, onReload }: { initial: SpecialDay | null; onReload?: () => void }) {
  const guard = useEditBase(initial?.updated_at);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial ? formatShortDate(initial.day) : "");
  const [kind, setKind] = useState<SpecialKind | null>(initial?.kind ?? null);
  const [note, setNote] = useState(initial?.note ?? "");
  const [errors, setErrors] = useState<{
    title?: string;
    date?: string;
    kind?: string;
    form?: string;
  }>({});
  const [saving, setSaving] = useState(false);

  async function kaydet() {
    const iso = parseDateInput(date);
    const e: typeof errors = {};
    if (!title.trim()) e.title = "Bir başlık yaz.";
    if (!iso) e.date = "Tarihi GG.AA.YYYY biçiminde yaz (ör. 14.02.1995).";
    if (!kind) e.kind = "Bir tür seç.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const row = {
      title: title.trim(),
      day: iso,
      kind,
      note: note.trim() || null,
    };
    const { error } = initial
      ? await updateGuarded("special_days", initial.id, row, guard.base ?? initial.updated_at)
      : await insertRow("special_days", row);
    setSaving(false);
    if (error) return setErrors({ form: error });
    router.back();
  }

  async function sil() {
    if (!initial) return;
    if (
      !(await confirm(
        "Özel günü sil",
        `"${initial.title}" ortak alandan kaldırılacak.`,
        "Sil",
      ))
    )
      return;
    const { error } = await deleteRows("special_days", [initial.id]);
    if (error) return setErrors({ form: error });
    router.back();
  }

  return (
    <Screen>
      <Field
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        placeholder="Annemin doğum günü"
        maxLength={80}
        autoFocus={!initial}
      />
      <Message text={errors.title ?? null} />
      <Field
        label="Tarih"
        value={date}
        onChangeText={setDate}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      <Message text={errors.date ?? null} />

      <Text style={styles.label}>Tür</Text>
      <View style={{ gap: 8 }}>
        {SPECIAL_KINDS.map((k) => (
          <Pressable
            key={k.key}
            onPress={() => setKind(k.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected: kind === k.key }}
            style={[styles.kind, kind === k.key && styles.kindOn]}
          >
            <Text style={{ fontSize: 22 }}>{k.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.kindTitle}>{k.label}</Text>
              <Text style={styles.hint}>{k.hint}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      <Message text={errors.kind ?? null} />

      <Field
        label="Açıklama (isteğe bağlı)"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={500}
      />
      {date.startsWith("29.02") ? (
        <Body muted>
          {"29 Şubat, şubatın 28 gün çektiği yıllarda 28 Şubat'ta gösterilir."}
        </Body>
      ) : null}
      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
      <Message text={errors.form ?? null} />
      <Button
        title={initial ? "Kaydet" : "Ekle"}
        onPress={kaydet}
        loading={saving}
      />
      {initial ? <Button title="Sil" variant="link" onPress={sil} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  kind: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  kindOn: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primarySoft,
  },
  kindTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  hint: { fontSize: 13, color: colors.muted },
});
