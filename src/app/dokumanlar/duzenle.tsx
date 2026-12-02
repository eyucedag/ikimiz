import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Field, Message, Screen } from "@/components/ui";
import { ConflictBanner, useEditBase } from "@/components/EditConflict";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { DocumentItem } from "@/lib/categoryTypes";
import { insertRow, newId, updateGuarded } from "@/lib/db";
import { displayNameFromFile, fileTypeIcon, fileTypeLabel, formatBytes } from "@/lib/fileUtils";
import { documentPath, pickDocument, removeStoredFile, uploadFile, type PickedFile } from "@/lib/files";
import { normalizeUrl } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";

export default function DokumanDuzenleEkrani() {
  const { id, tur } = useLocalSearchParams<{ id?: string; tur?: string }>();
  return (
    <RequirePartner title="Doküman" icon="📎">
      {id ? <EditDocument id={id} /> : tur === "file" ? <NewFile /> : <LinkForm initial={null} />}
    </RequirePartner>
  );
}

function EditDocument({ id }: { id: string }) {
  const [version, setVersion] = useState(0);
  const { rows, loading } = useCoupleTable<DocumentItem>("documents", { orderBy: "created_at", match: { id } });
  const d = rows[0];
  if (!d)
    return (
      <Screen>
        <Body muted>{loading ? "Yükleniyor…" : "Kayıt bulunamadı; silinmiş olabilir."}</Body>
      </Screen>
    );
  const reload = () => setVersion((v) => v + 1);
  return d.kind === "link" ? (
    <LinkForm key={`${d.id}:${version}`} initial={d} onReload={reload} />
  ) : (
    <RenameFile key={`${d.id}:${version}`} doc={d} onReload={reload} />
  );
}

function LinkForm({ initial, onReload }: { initial: DocumentItem | null; onReload?: () => void }) {
  const guard = useEditBase(initial?.updated_at);
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function kaydet() {
    const link = normalizeUrl(url);
    if (!link) return setError("Geçerli bir web adresi yaz (ör. https://…).");
    const label = name.trim() || link.replace(/^https?:\/\//, "").slice(0, 120);
    setBusy(true);
    const { error } = initial
      ? await updateGuarded("documents", initial.id, { name: label, url: link }, guard.base ?? initial.updated_at)
      : await insertRow("documents", { kind: "link", name: label, url: link });
    setBusy(false);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <Field label="Görünen ad" value={name} onChangeText={setName} maxLength={120} placeholder="Otel rezervasyonu" />
      <Field label="Web adresi" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={2000} placeholder="https://…" />
      <ConflictBanner visible={guard.stale} onReload={() => onReload?.()} />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} loading={busy} />
    </Screen>
  );
}

function RenameFile({ doc, onReload }: { doc: DocumentItem; onReload: () => void }) {
  const guard = useEditBase(doc.updated_at);
  const [name, setName] = useState(doc.name);
  const [error, setError] = useState<string | null>(null);
  async function kaydet() {
    if (!name.trim()) return setError("Bir ad yaz.");
    const { error } = await updateGuarded("documents", doc.id, { name: name.trim() }, guard.base ?? doc.updated_at);
    if (error) return setError(error);
    router.back();
  }
  return (
    <Screen>
      <FileSummary icon={fileTypeIcon(doc.mime_type)} type={fileTypeLabel(doc.mime_type)} size={doc.size_bytes} />
      <Field label="Görünen ad" value={name} onChangeText={setName} maxLength={120} />
      <ConflictBanner visible={guard.stale} onReload={onReload} />
      <Message text={error} />
      <Button title="Kaydet" onPress={kaydet} />
    </Screen>
  );
}

/** 1) Dosya seç → 2) adı onayla → 3) yükle. Seçim ve kaydetme ayrı adımlar. */
function NewFile() {
  const { profile } = useAuth();
  const [file, setFile] = useState<PickedFile | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function sec() {
    setError(null);
    const res = await pickDocument();
    if (!res) return;
    if ("error" in res) return setError(res.error);
    setFile(res);
    setName(displayNameFromFile(res.name));
  }

  async function yukle() {
    if (!file || !profile?.couple_id) return;
    if (!name.trim()) return setError("Görünen adı yaz.");
    setError(null);
    setUploading(true);
    const id = newId();
    const path = documentPath(profile.couple_id, id, file.name);
    try {
      await uploadFile(file.uri, path, file.mimeType);
      const { error } = await insertRow("documents", {
        id,
        kind: "file",
        name: name.trim(),
        path,
        mime_type: file.mimeType,
        size_bytes: file.size,
      });
      if (error) {
        await removeStoredFile(path);
        throw new Error(error);
      }
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Screen>
      {file ? (
        <>
          <FileSummary icon={fileTypeIcon(file.mimeType)} type={fileTypeLabel(file.mimeType)} size={file.size} fileName={file.name} />
          <Field label="Görünen ad" value={name} onChangeText={setName} maxLength={120} editable={!uploading} />
          <Message text={error} />
          <Button title={uploading ? "Yükleniyor…" : "Yükle ve kaydet"} onPress={yukle} loading={uploading} />
          {uploading ? <Body muted>Dosya yükleniyor, lütfen bu ekranı kapatma.</Body> : <Button title="Başka dosya seç" variant="link" onPress={sec} />}
        </>
      ) : (
        <>
          <Body>PDF, Word belgesi ya da görsel seçebilirsin (en fazla 20 MB). Seçtikten sonra adını onaylayıp kaydedeceksin.</Body>
          <Message text={error} />
          <Button title="📂 Dosya seç" onPress={sec} />
        </>
      )}
    </Screen>
  );
}

function FileSummary({ icon, type, size, fileName }: { icon: string; type: string; size: number | null; fileName?: string }) {
  return (
    <View style={styles.summary}>
      <Text style={{ fontSize: 34 }}>{icon}</Text>
      <View style={{ flex: 1 }}>
        {fileName ? (
          <Text style={styles.fileName} numberOfLines={2}>
            {fileName}
          </Text>
        ) : null}
        <Text style={styles.meta}>{[type, formatBytes(size)].filter(Boolean).join(" · ")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  fileName: { fontSize: 15, fontWeight: "700", color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
});
