import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";

import { exifDate } from "@/lib/format";
import { supabase } from "@/lib/supabase";

const BUCKET = "ikimiz";
const SIGNED_URL_TTL = 7 * 24 * 3600; // saniye

export type PickedPhoto = {
  uri: string;
  width: number;
  height: number;
  /** EXIF'ten okunan çekim tarihi (YYYY-AA-GG), yoksa null. */
  takenOn?: string | null;
};

/**
 * Galeriden ya da kameradan fotoğraf seçtirir. İptal ya da izin yoksa null.
 * `square`: 1:1 kırpma (profil fotoğrafı); `crop`: serbest kırpma ekranı;
 * `exif`: çekim tarihini de oku.
 */
export async function pickPhoto(
  source: "library" | "camera",
  square = false,
  opts: { crop?: boolean; exif?: boolean } = {},
): Promise<PickedPhoto | { error: string } | null> {
  const perm =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    return {
      error:
        source === "camera"
          ? "Kamera izni verilmedi. Ayarlar'dan izin verebilirsin."
          : "Fotoğraflara erişim izni verilmedi. Ayarlar'dan izin verebilirsin.",
    };
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 1,
    allowsEditing: square || Boolean(opts.crop),
    aspect: square ? [1, 1] : undefined,
    exif: Boolean(opts.exif),
  };
  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]) return null;
  const a = result.assets[0];
  return {
    uri: a.uri,
    width: a.width,
    height: a.height,
    takenOn: opts.exif ? exifDate(a.exif) : null,
  };
}

/**
 * Fotoğrafı küçültüp (uzun kenar en fazla `maxSide` px, JPEG) çiftin klasörüne yükler.
 * Dönüş: depodaki yol. İnternet gerektirir.
 */
export async function uploadPhoto(
  photo: PickedPhoto,
  coupleId: string,
  folder: "anilar" | "profil" | "cift",
  name: string,
  maxSide = 1600,
): Promise<string> {
  const ctx = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > maxSide) {
    ctx.resize(
      photo.width >= photo.height
        ? { width: maxSide, height: null }
        : { width: null, height: maxSide },
    );
  }
  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
  });
  const bytes = await new File(saved.uri).arrayBuffer();

  const path = `${coupleId}/${folder}/${name}.jpg`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: "image/jpeg", upsert: false });
  if (error) {
    throw new Error(
      /network|fetch/i.test(error.message)
        ? "Fotoğraf yüklemek için internet bağlantısı gerekiyor."
        : `Fotoğraf yüklenemedi: ${error.message}`,
    );
  }
  return path;
}

/** Depodan siler; başarısız olursa sessizce geçer (ör. çevrimdışı). */
export async function removePhoto(path: string | null | undefined) {
  if (!path) return;
  await supabase.storage
    .from(BUCKET)
    .remove([path])
    .catch(() => {});
}

// ---------------------------------------------------------------------------
// Gösterim: özel depodaki dosyalar için imzalı adres (7 gün, bellekte tutulur)
// ---------------------------------------------------------------------------

type Signed = { url: string; expiresAt: number };
const memory = new Map<string, Signed>();
const inflight = new Map<string, Promise<string | null>>();

export async function signedUrl(path: string): Promise<string | null> {
  const now = Date.now();
  const hit = memory.get(path);
  // Süresi dolmamışsa kayıtlı adresi kullan; görüntünün kendisi diskte önbellekte (cacheKey = yol).
  if (hit && hit.expiresAt - now > 3600_000) {
    return hit.url;
  }
  if (!inflight.has(path)) {
    inflight.set(
      path,
      supabase.storage
        .from(BUCKET)
        .createSignedUrl(path, SIGNED_URL_TTL)
        .then(({ data }) => {
          if (!data?.signedUrl) return hit?.url ?? null;
          const signed = {
            url: data.signedUrl,
            expiresAt: Date.now() + SIGNED_URL_TTL * 1000,
          };
          memory.set(path, signed);
          return signed.url;
        })
        .catch(() => hit?.url ?? null)
        .finally(() => inflight.delete(path)),
    );
  }
  return inflight.get(path)!;
}

/** expo-image için kaynak: önbellek anahtarı dosya yolu, böylece adres yenilense de görüntü tekrar indirilmez. */
export function usePhotoSource(path: string | null | undefined) {
  const [url, setUrl] = useState<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    signedUrl(path).then((u) => {
      if (alive && u) setUrl({ path, url: u });
    });
    return () => {
      alive = false;
    };
  }, [path]);
  if (!path || !url || url.path !== path) return null;
  return { uri: url.url, cacheKey: path };
}
