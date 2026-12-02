import { Pressable, StyleSheet } from "react-native";

import { Text } from "@/components/Text";
import { colors } from "@/components/ui";

/** Kalem / çöp kutusu gibi küçük simge düğmeleri (erişilebilir etiketli). */
export function IconButton({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.6 }]}>
      <Text style={styles.icon}>{icon}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
  icon: { fontSize: 15 },
});
