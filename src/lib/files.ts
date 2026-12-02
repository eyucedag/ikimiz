import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Linking } from "react-native";

import { DOCUMENT_TYPES, MAX_FILE_BYTES, resolveMime, safeFileName } from "@/lib/fileUtils";
import { signedUrl } from "@/lib/photos";
import { supabase } from "@/lib/supabase";

const BUCKET = "ikimiz";

export type PickedFile = { uri: string; name: string; size: number | null; mimeType: string };

/** Telefondan PDF, Word ya da görsel seçtirir (henüz yüklemez). */
export async function pickDocument(): Promise<PickedFile | { error: string } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: DOCUMENT_TYPES, copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  const mimeType = resolveMime(a.name, a.mimeType);
  if (!mimeType) return { error: "Bu dosya türü desteklenmiyor. PDF, Word belgesi ya da görsel seç." };
  if (a.size && a.size > MAX_FILE_BYTES) return { error: "Dosya 20 MB'tan büyük olamaz." };
  return { uri: a.uri, name: a.name, size: a.size ?? null, mimeType };
}

/** Yerel dosyayı çiftin klasörüne yükler; dönüş depodaki yol. */
export async function uploadFile(uri: string, path: string, contentType: string): Promise<string> {
  const bytes = await new File(uri).arrayBuffer();
  if (bytes.byteLength > MAX_FILE_BYTES) throw new Error("Dosya 20 MB'tan büyük olamaz.");
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType, upsert: false });
  if (error) {
    throw new Error(
      /network|fetch/i.test(error.message) ? "Yüklemek için internet bağlantısı gerekiyor." : `Yüklenemedi: ${error.message}`,
    );
  }
  return path;
}

export function documentPath(coupleId: string, id: string, name: string) {
  return `${coupleId}/dokumanlar/${id}-${safeFileName(name)}`;
}

/** Dosyayı tarayıcıda / ilgili uygulamada açar. */
export async function openStoredFile(path: string) {
  const url = await signedUrl(path);
  if (!url) throw new Error("Dosya açılamadı; bağlantını kontrol et.");
  await Linking.openURL(url);
}

/** Dosyayı indirip paylaşım menüsünü açar (Dosyalar'a kaydet, başka uygulamaya gönder…). */
export async function downloadStoredFile(path: string, fileName: string, mimeType?: string | null) {
  const url = await signedUrl(path);
  if (!url) throw new Error("Dosya indirilemedi; bağlantını kontrol et.");
  const dir = new Directory(Paths.cache, "indirilenler");
  if (!dir.exists) dir.create({ intermediates: true });
  const target = new File(dir, safeFileName(fileName));
  const file = await File.downloadFileAsync(url, target, { idempotent: true });
  if (!(await Sharing.isAvailableAsync())) throw new Error("Bu cihazda paylaşma menüsü kullanılamıyor.");
  await Sharing.shareAsync(file.uri, { mimeType: mimeType ?? undefined, dialogTitle: fileName });
}

/** Depodan siler; başarısız olursa sessizce geçer. */
export async function removeStoredFile(path: string | null | undefined) {
  if (!path) return;
  await supabase.storage.from(BUCKET).remove([path]).catch(() => {});
}
