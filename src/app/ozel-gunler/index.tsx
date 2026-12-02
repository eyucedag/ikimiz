import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { formatFullDate, formatLongDate, todayISO } from "@/lib/dates";
import { daysBetween } from "@/lib/recurrence";
import {
  kindInfo,
  nextSpecial,
  ordinalOn,
  type SpecialDay,
} from "@/lib/specialDayUtils";

export default function OzelGunlerEkrani() {
  return (
    <RequirePartner title="Özel Günler" icon="🎂">
      <OzelGunler />
    </RequirePartner>
  );
}

function OzelGunler() {
  const today = todayISO();
  const { rows, loading } = useCoupleTable<SpecialDay>("special_days", {
    orderBy: "day",
  });

  const upcoming = rows
    .map((d) => ({ d, next: nextSpecial(d, today) }))
    .filter((x): x is { d: SpecialDay; next: string } => Boolean(x.next))
    .sort((a, b) => a.next.localeCompare(b.next));
  const past = rows.filter((d) => !nextSpecial(d, today));

  return (
    <Screen>
      <Button
        title="+ Özel gün ekle"
        onPress={() => router.push("/ozel-gunler/duzenle")}
      />
      {!loading && rows.length === 0 ? (
        <Body muted>
          Doğum günleri, yıl dönümleri ve unutmak istemediğiniz tarihler. Doğum
          günü ve yıl dönümü her yıl kendiliğinden tekrar eder.
        </Body>
      ) : null}

      {upcoming.map(({ d, next }) => {
        const left = daysBetween(today, next);
        const k = kindInfo(d.kind);
        const n = ordinalOn(d, next);
        return (
          <Pressable
            key={d.id}
            onPress={() =>
              router.push({
                pathname: "/ozel-gunler/duzenle",
                params: { id: d.id },
              })
            }
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.emoji}>{k.emoji}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.title}>{d.title}</Text>
              <Text style={styles.meta}>
                {formatLongDate(next)}
                {n ? ` · ${n}. ${d.kind === "birthday" ? "yaş" : "yıl"}` : ""}
              </Text>
            </View>
            <Text
              style={[styles.left, left === 0 && { color: colors.primary }]}
            >
              {left === 0 ? "Bugün!" : left === 1 ? "Yarın" : `${left} gün`}
            </Text>
          </Pressable>
        );
      })}

      {past.length > 0 ? <Text style={styles.section}>Geçmiş</Text> : null}
      {past.map((d) => (
        <Pressable
          key={d.id}
          onPress={() =>
            router.push({
              pathname: "/ozel-gunler/duzenle",
              params: { id: d.id },
            })
          }
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.row,
            { opacity: pressed ? 0.5 : 0.7 },
          ]}
        >
          <Text style={styles.emoji}>{kindInfo(d.kind).emoji}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{d.title}</Text>
            <Text style={styles.meta}>{formatFullDate(d.day)}</Text>
          </View>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: "#9B1B30",
  },
  emoji: { fontSize: 26 },
  title: { fontSize: 16, fontWeight: "600", color: colors.text },
  meta: { fontSize: 13, color: colors.muted },
  left: { fontSize: 15, fontWeight: "800", color: colors.text },
  section: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.muted,
    marginTop: 8,
  },
});
