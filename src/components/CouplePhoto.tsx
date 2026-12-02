import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import { Photo } from "@/components/Photo";
import { Text } from "@/components/Text";
import { Button, colors, Message } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { updateRow } from "@/lib/db";
import { pickPhoto, removePhoto, uploadPhoto } from "@/lib/photos";
import type { Couple } from "@/lib/supabase";

/**
 * Bugün ekranının sağ üstündeki yuvarlak çift fotoğrafı. Dokununca büyük hâli;
 * buradan değiştirilebilir veya kaldırılabilir. Fotoğraf izni yalnızca seçerken istenir.
 */
export function CouplePhoto({ couple }: { couple: Couple | null }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function degistir() {
    if (!couple) return;
    setError(null);
    const picked = await pickPhoto("library", true);
    if (!picked) return;
    if ("error" in picked) return setError(picked.error);
    setBusy(true);
    try {
      const path = await uploadPhoto(
        picked,
        couple.id,
        "cift",
        `${Date.now()}`,
        1024,
      );
      const { error } = await updateRow("couples", couple.id, {
        photo_path: path,
      });
      if (error) {
        await removePhoto(path);
        return setError(error);
      }
      await removePhoto(couple.photo_path);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function kaldir() {
    if (!couple?.photo_path) return;
    if (
      !(await confirm(
        "Fotoğrafı kaldır",
        "Çift fotoğrafı ikinizin ekranından da kaldırılacak.",
        "Kaldır",
      ))
    )
      return;
    const { error } = await updateRow("couples", couple.id, {
      photo_path: null,
    });
    if (error) return setError(error);
    await removePhoto(couple.photo_path);
    setOpen(false);
  }

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={
          couple?.photo_path ? "Çift fotoğrafı" : "Çift fotoğrafı ekle"
        }
        disabled={!couple}
      >
        {couple?.photo_path ? (
          <Photo path={couple.photo_path} style={styles.small} />
        ) : (
          <View style={[styles.small, styles.empty]}>
            <Text style={{ fontSize: 26 }}>💞</Text>
          </View>
        )}
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            {couple?.photo_path ? (
              <Photo
                path={couple.photo_path}
                style={styles.big}
                accessibilityLabel="Çift fotoğrafı"
              />
            ) : (
              <View style={[styles.big, styles.empty]}>
                <Text style={{ fontSize: 64 }}>💞</Text>
                <Text style={styles.hint}>Henüz çift fotoğrafı yok</Text>
              </View>
            )}
            <Button
              title={couple?.photo_path ? "Değiştir" : "Fotoğraf seç"}
              onPress={degistir}
              loading={busy}
            />
            {couple?.photo_path ? (
              <Button title="Kaldır" variant="secondary" onPress={kaldir} />
            ) : null}
            <Message text={error} />
            <Button
              title="Kapat"
              variant="link"
              onPress={() => setOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  small: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  empty: {
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20,33,61,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  sheet: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 20,
    gap: 10,
  },
  big: { width: "100%", aspectRatio: 1, borderRadius: 18 },
  hint: { fontSize: 14, color: colors.muted, marginTop: 6 },
});
