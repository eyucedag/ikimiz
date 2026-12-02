import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { Button, colors } from "@/components/ui";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Form açıldığı andaki sürümü (updated_at) tutar. Kayıt canlı güncellenip sürüm değişirse
 * `stale` olur; kaydetme `updateGuarded(..., base)` ile yapılır ki eski form yeniyi ezmesin.
 */
export function useEditBase(current: string | null | undefined) {
  const [base, setBase] = useState(current ?? null);
  const stale = Boolean(base && current && current !== base);
  return { base, stale, resetBase: () => setBase(current ?? null) };
}

/** "Eşin bu kaydı değiştirdi" uyarısı ve güncel kaydı açma düğmesi. */
export function ConflictBanner({ visible, onReload }: { visible: boolean; onReload: () => void }) {
  const { partner } = useAuth();
  if (!visible) return null;
  return (
    <View style={styles.box} accessibilityRole="alert">
      <Text style={styles.text}>
        ⚠️ {partner?.display_name ?? "Partnerin"} bu kaydı sen düzenlerken değiştirdi. Kaydedersen onun değişikliği kaybolmasın diye
        kaydetme durduruldu. Güncel hâlini açıp devam edebilirsin.
      </Text>
      <Button title="Güncel kaydı aç" variant="secondary" onPress={onReload} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: "#FFF4E0", borderWidth: 1, borderColor: "#F0C987" },
  text: { fontSize: 14, color: colors.text },
});
