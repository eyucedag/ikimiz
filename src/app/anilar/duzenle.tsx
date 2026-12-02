import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, Switch, View } from "react-native";

import { Photo } from "@/components/Photo";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { formatShortDate, parseDateInput, todayISO } from "@/lib/dates";
import { insertRow, newId, updateGuarded } from "@/lib/db";
import {
  pickPhoto,
  removePhoto,
  uploadPhoto,
  type PickedPhoto,
} from "@/lib/photos";
import type { Memory } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";
import { Text } from "@/components/Text";

export default function AniDuzenleEkrani() {
  const { id, milestone, title } = useLocalSearchParams<{
    id?: string;
    milestone?: string;
    title?: string;
  }>();
  if (!id)
    return (
      <MemoryForm
        initial={null}
        milestoneDefault={milestone === "1"}
        titleDefault={title}
      />
    );
  return <EditMemory id={id} />;
}

/** Düzenlenecek anıyı (yalnızca onu) yükler. */
function EditMemory({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<Memory>("memories", {
    orderBy: "memory_date",
    match: { id },
  });
  const memory = rows[0];
  if (!memory)
    return (
      <Screen>
        <Body muted>
          {loading ? "Yükleniyor…" : "Anı bulunamadı; silinmiş olabilir."}
        </Body>
      </Screen>
    );
  return (
    <MemoryForm
      key={`${memory.id}:${version}`}
      onReload={() => setVersion((v) => v + 1)}
      initial={memory}
      milestoneDefault={memory.is_milestone}
    />
  );
}

function MemoryForm({
  initial,
  onReload,
  milestoneDefault,
  titleDefault,
}: {
  initial: Memory | null; onReload?: () => void;
  milestoneDefault: boolean;
  titleDefault?: string;
}) {
  const guard = useEditBase(initial?.updated_at);
  const { profile } = useAuth();
  const [title, setTitle] = useState(initial?.title ?? titleDefault ?? "");
  const [date, setDate] = useState(
    formatShortDate(initial?.memory_date ?? todayISO()),
  );
  const [note, setNote] = useState(initial?.note ?? "");
  const [milestone, setMilestone] = useState(milestoneDefault);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateInfo, setDateInfo] = useState<string | null>(null);
  // Düzenlenen anıda tarih zaten belli; yalnızca yeni anıda fotoğraftan öneririz.
  const [dateTouched, setDateTouched] = useState(Boolean(initial));

  const existingPath = removeExisting ? null : (initial?.photo_path ?? null);

  async function sec(source: "library" | "camera", crop = false) {
    setError(null);
    setDateInfo(null);
    const res = await pickPhoto(source, false, { crop, exif: true });
    if (!res) return;
    if ("error" in res) return setError(res.error);
    setPhoto(res);
    // Yeni anıda tarih henüz elle değiştirilmediyse fotoğrafın çekim tarihini öner.
    if (!dateTouched && res.takenOn && res.takenOn <= todayISO()) {
      setDate(formatShortDate(res.takenOn));
      setDateInfo(`Tarih, fotoğrafın çekildiği günden alındı (${formatShortDate(res.takenOn)}).`);
    }
  }

  async function kaydet() {
    setError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) return setError("Anıya bir başlık verin.");
    const iso = parseDateInput(date);
    if (!iso)
      return setError("Tarihi GG.AA.YYYY biçiminde yazın (ör. 14.02.2021).");
    if (iso > todayISO()) return setError("Anı tarihi gelecekte olamaz.");
    if (!profile?.couple_id) return;

    setSaving(true);
    try {
      const memoryId = initial?.id ?? newId();
      let photoPath = existingPath;
      if (photo) {
        photoPath = await uploadPhoto(
          photo,
          profile.couple_id,
          "anilar",
          `${memoryId}-${Date.now()}`,
        );
      }
      const row = {
        title: cleanTitle,
        memory_date: iso,
        note: note.trim() || null,
        is_milestone: milestone,
        photo_path: photoPath,
      };
      const { error } = initial
        ? await updateGuarded("memories", initial.id, row, guard.base ?? initial.updated_at)
        : await insertRow("memories", { id: memoryId, ...row });
      if (error) {
        if (photo && photoPath) await removePhoto(photoPath);
        return setError(error);
      }
      // Değiştirilen ya da kaldırılan eski fotoğrafı depodan sil.
      if (initial?.photo_path && initial.photo_path !== photoPath)
        await removePhoto(initial.photo_path);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const hasPhoto = Boolean(photo || existingPath);

  return (
    <Screen>
      {hasPhoto ? (
        <View style={{ gap: 8 }}>
          <Photo
            path={existingPath}
            localUri={photo?.uri}
            style={styles.preview}
          />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Button
                title="Değiştir"
                variant="secondary"
                onPress={() => sec("library")}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Kaldır"
                variant="link"
                onPress={() => {
                  setPhoto(null);
                  setRemoveExisting(true);
                }}
              />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Button
              title="🖼️ Galeriden"
              variant="secondary"
              onPress={() => sec("library")}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button
              title="📷 Çek"
              variant="secondary"
              onPress={() => sec("camera")}
            />
          </View>
        </View>
      )}
      <Button
        title={hasPhoto ? "✂️ Kırparak yeniden seç" : "✂️ Galeriden kırparak seç"}
        variant="link"
        onPress={() => sec("library", true)}
      />

      <Field
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        placeholder="İlk buluşmamız, Kapadokya tatili…"
        maxLength={120}
      />
      <Field
        label="Tarih"
        value={date}
        onChangeText={(v) => {
          setDate(v);
          setDateTouched(true);
          setDateInfo(null);
        }}
        placeholder="GG.AA.YYYY"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />
      {dateInfo ? <Body muted>{dateInfo}</Body> : null}
      <Field
        label="Not"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={2000}
        style={styles.note}
        placeholder="O gün neler oldu?"
      />

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>🌟 İlklerimizden biri</Text>
          <Text style={styles.hint}>
            İlk buluşma, ilk tatil, ilk ev… İlklerimiz zaman tünelinde görünür.
          </Text>
        </View>
        <Switch
          value={milestone}
          onValueChange={setMilestone}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel="İlklerimizden biri"
        />
      </View>

      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
      <Message text={error} />
      {photo ? (
        <Text style={styles.hint}>
          Fotoğraf yüklemek için internet bağlantısı gerekiyor.
        </Text>
      ) : null}
      <Button
        title={initial ? "Kaydet" : "Anıyı ekle"}
        onPress={kaydet}
        loading={saving}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { width: "100%", aspectRatio: 1, borderRadius: 16 },
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  label: { fontSize: 15, fontWeight: "600", color: colors.text },
  hint: { fontSize: 13, color: colors.muted },
  note: {
    minHeight: 110,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
});
