import { StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { colors } from "@/components/ui";

/** Her deneme ekranında: kayıtların yalnızca bu cihazda kaldığını ve kimseye gitmediğini söyler. */
export function TrialBanner() {
  return (
    <View style={styles.box} accessibilityRole="summary">
      <Text style={styles.title}>🧪 Deneme alanı</Text>
      <Text style={styles.text}>Buradaki kayıtlar yalnızca bu telefonda durur. Partnerine hiçbir şey gönderilmez, kimse görmez.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: "#EEF1F6", borderRadius: 12, borderWidth: 1, borderStyle: "dashed", borderColor: "#A9B4C6", padding: 12, gap: 2 },
  title: { fontSize: 14, fontWeight: "800", color: colors.text },
  text: { fontSize: 13, color: colors.muted },
});
