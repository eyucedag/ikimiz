import { Pressable, StyleSheet, Text } from "react-native";

import { dismissFailures, useOfflineState } from "@/lib/offline";

/** İnternet yoksa, gönderilmeyi bekleyen ya da reddedilen değişiklik varsa ekranın üstünde görünür. */
export function OfflineBanner() {
  const { online, pending, failures } = useOfflineState();

  if (failures.length > 0) {
    return (
      <Pressable
        onPress={dismissFailures}
        accessibilityRole="button"
        accessibilityHint="Kapatmak için dokunun"
        style={[styles.bar, styles.error]}
      >
        <Text style={styles.text}>
          {failures.length === 1
            ? "Bir değişiklik kaydedilemedi"
            : `${failures.length} değişiklik kaydedilemedi`}
          : {failures[failures.length - 1].message} (kapat ✕)
        </Text>
      </Pressable>
    );
  }
  if (!online) {
    return (
      <Text
        style={[styles.bar, styles.offline, styles.text]}
        accessibilityRole="alert"
      >
        Çevrimdışısın
        {pending > 0
          ? ` · ${pending} değişiklik bağlantı gelince gönderilecek`
          : " · son kaydedilen veriler gösteriliyor"}
      </Text>
    );
  }
  if (pending > 0) {
    return (
      <Text style={[styles.bar, styles.syncing, styles.text]}>
        {pending} değişiklik gönderiliyor…
      </Text>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingVertical: 8 },
  text: { fontSize: 13, color: "#FFFFFF", fontWeight: "600" },
  offline: { backgroundColor: "#5F5560" },
  syncing: { backgroundColor: "#8A7A80" },
  error: { backgroundColor: "#B3261E" },
});
