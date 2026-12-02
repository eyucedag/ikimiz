import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { colors } from "@/components/ui";
import { elapsedSince } from "@/lib/upcoming";

/** Birlikte geçen gün, saat, dakika ve saniye; açık ekranda her saniye güncellenir. */
export function LiveCounter({ anniversary }: { anniversary: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const e = elapsedSince(anniversary, now);
  const parts: [number, string][] = [
    [e.days, "gün"],
    [e.hours, "saat"],
    [e.minutes, "dakika"],
    [e.seconds, "saniye"],
  ];
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Birlikte ${e.days} gün ${e.hours} saat ${e.minutes} dakika`}
    >
      {parts.map(([v, label]) => (
        <View key={label} style={styles.cell}>
          <Text style={styles.value}>
            {label === "gün"
              ? v.toLocaleString("tr-TR")
              : String(v).padStart(2, "0")}
          </Text>
          <Text style={styles.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  cell: {
    flex: 1,
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
  },
  value: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.primary,
    fontVariant: ["tabular-nums"],
  },
  label: { fontSize: 11, color: colors.muted },
});
