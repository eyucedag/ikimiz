import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { PlacesMap } from "@/components/PlacesMap";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Place } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { formatShortDate } from "@/lib/dates";
import { deleteRows } from "@/lib/db";

export default function YerlerEkrani() {
  return (
    <RequirePartner title="Gezdiğimiz Yerler" icon="🗺️">
      <Yerler />
    </RequirePartner>
  );
}

/** Birlikte gidilen şehir, ülke ve mekânlar: liste her zaman, harita isteğe bağlı. */
function Yerler() {
  const { rows, loading } = useCoupleTable<Place>("places", { orderBy: "created_at", descending: true });
  const [showMap, setShowMap] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ziyaret tarihi olanlar yeniden eskiye, tarihsizler sonda
  const sorted = [...rows].sort((a, b) => (b.visited_on ?? "").localeCompare(a.visited_on ?? ""));
  const withPin = rows.filter((p) => p.lat !== null).length;

  async function sil(p: Place) {
    if (!(await confirm("Yeri sil", `"${p.name}" listeden kaldırılacak.`, "Sil"))) return;
    const { error } = await deleteRows("places", [p.id]);
    if (error) setError(error);
  }
  const edit = (p: Place) => router.push({ pathname: "/yerler/duzenle", params: { id: p.id } });

  return (
    <Screen>
      <Button title="+ Yer ekle" onPress={() => router.push("/yerler/duzenle")} />
      {rows.length ? (
        <View style={styles.stats}>
          <Text style={styles.stat}>
            <Text style={styles.statValue}>{rows.length}</Text> yer
          </Text>
          <Text style={styles.stat}>
            <Text style={styles.statValue}>{withPin}</Text> haritada
          </Text>
          <Text style={styles.toggle} onPress={() => setShowMap((v) => !v)} accessibilityRole="button">
            {showMap ? "Haritayı gizle" : "🗺️ Haritada gör"}
          </Text>
        </View>
      ) : null}
      {showMap ? <PlacesMap places={rows} onSelect={edit} /> : null}
      <Message text={error} />
      {!loading && rows.length === 0 ? <Body muted>İlk tatiliniz, en sevdiğiniz kafe, birlikte gezdiğiniz şehirler… Hepsini burada biriktirin.</Body> : null}
      {sorted.map((p) => (
        <View key={p.id} style={styles.item}>
          <Text style={{ fontSize: 24 }}>{p.lat !== null ? "📍" : "🧭"}</Text>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name}>{p.name}</Text>
            <Text style={styles.meta}>{p.visited_on ? formatShortDate(p.visited_on) : "Tarih yok"}</Text>
            {p.note ? <Text style={styles.note}>{p.note}</Text> : null}
          </View>
          <IconButton icon="✏️" label={`${p.name} düzenle`} onPress={() => edit(p)} />
          <IconButton icon="🗑️" label={`${p.name} sil`} onPress={() => sil(p)} />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: "row", alignItems: "center", gap: 14 },
  stat: { fontSize: 13, color: colors.muted },
  statValue: { fontSize: 18, fontWeight: "800", color: "#2E86AB" },
  toggle: { marginLeft: "auto", fontSize: 14, fontWeight: "700", color: colors.primary, paddingVertical: 4 },
  item: { flexDirection: "row", alignItems: "flex-start", gap: 10, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  note: { fontSize: 14, color: colors.text },
});
