import { Linking, Platform, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, Card, colors, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { useSteps } from "@/hooks/useSteps";
import type { StepDay } from "@/lib/categoryTypes";
import { addDays, formatShortDate, todayISO } from "@/lib/dates";
import { useAuth } from "@/providers/AuthProvider";

export default function AdimlarEkrani() {
  return (
    <RequirePartner title="Birlikte Atılan Adımlar" icon="👣">
      <Adimlar />
    </RequirePartner>
  );
}

const n = (v: number) => v.toLocaleString("tr-TR");

/** Her partnerin bugünkü adımı ve ortak toplam; son 7 gün. */
function Adimlar() {
  const { profile, partner } = useAuth();
  const { status, mine, retry } = useSteps({ ask: true });
  const today = todayISO();
  const { rows } = useCoupleTable<StepDay>("steps", { orderBy: "step_date", descending: true, since: { step_date: addDays(today, -6) } });

  const get = (uid: string | undefined, date: string) => rows.find((r) => r.user_id === uid && r.step_date === date)?.steps ?? null;
  const me = mine ?? get(profile?.id, today);
  const them = get(partner?.id, today);
  const total = (me ?? 0) + (them ?? 0);
  const partnerName = partner?.display_name ?? "Partnerin";

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i)).slice(1);
  const weekly = days.map((d) => ({ date: d, me: get(profile?.id, d) ?? 0, them: get(partner?.id, d) ?? 0 }));
  const maxDay = Math.max(1, ...weekly.map((w) => w.me + w.them));

  return (
    <Screen>
      <Card>
        <View style={styles.sum}>
          <Person name="Sen" steps={me} />
          <Text style={styles.op}>+</Text>
          <Person name={partnerName} steps={them} />
        </View>
        <View style={styles.totalBox} accessible accessibilityLabel={`Birlikte ${n(total)} adım`}>
          <Text style={styles.totalLabel}>Birlikte</Text>
          <Text style={styles.total}>{n(total)}</Text>
          <Text style={styles.totalLabel}>adım 👣</Text>
        </View>
      </Card>

      {status === "desteklenmiyor" ? (
        <Body>
          Bu telefonda adım sayımı desteklenmiyor
          {Platform.OS === "android" ? " ya da Expo Go içinde kullanılamıyor (Android’de Expo Go adım sayma iznini içermez; uygulamanın kendi sürümünde çalışır)" : ""}.{" "}
          {partnerName} adımlarını paylaşırsa yine burada görünür.
        </Body>
      ) : null}
      {status === "izin-yok" || status === "izin-sor" ? (
        <View style={{ gap: 8 }}>
          <Body>
            Adımlarını göstermek için {Platform.OS === "ios" ? "Hareket ve Fitness" : "Fiziksel etkinlik"} izni gerekiyor.
            {Platform.OS === "android" ? " Android’de Expo Go bu izni içermediği için adım sayımı uygulamanın kendi sürümünde çalışır." : ""}
          </Body>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Button title="Tekrar dene" variant="secondary" onPress={retry} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Ayarları aç" variant="link" onPress={() => Linking.openSettings()} />
            </View>
          </View>
        </View>
      ) : null}
      {status === "hazir" && Platform.OS === "android" ? (
        <Body muted>Android’de adımlar uygulama açıkken sayılır ve gün içinde biriktirilir.</Body>
      ) : null}

      <Text style={styles.section}>Son günler</Text>
      {weekly.map((w) => (
        <View key={w.date} style={styles.day}>
          <Text style={styles.dayLabel}>{formatShortDate(w.date)}</Text>
          <View style={styles.track}>
            <View style={[styles.barMe, { flex: w.me / maxDay }]} />
            <View style={[styles.barThem, { flex: w.them / maxDay }]} />
            <View style={{ flex: Math.max(0, 1 - (w.me + w.them) / maxDay) }} />
          </View>
          <Text style={styles.dayTotal}>{n(w.me + w.them)}</Text>
        </View>
      ))}
      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: "#5D8A3A" }]} />
        <Text style={styles.legendText}>Sen</Text>
        <View style={[styles.swatch, { backgroundColor: "#A6C98A" }]} />
        <Text style={styles.legendText}>{partnerName}</Text>
      </View>
      <Body muted>Adım sayımı için konum paylaşımı gerekmez. Yalnızca günlük toplam adım sayısı paylaşılır.</Body>
    </Screen>
  );
}

function Person({ name, steps }: { name: string; steps: number | null }) {
  return (
    <View style={styles.person}>
      <Text style={styles.personName} numberOfLines={1}>
        {name}
      </Text>
      <Text style={styles.personSteps}>{steps === null ? "—" : n(steps)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sum: { flexDirection: "row", alignItems: "center", gap: 8 },
  person: { flex: 1, alignItems: "center", gap: 2 },
  personName: { fontSize: 13, color: colors.muted, fontWeight: "700" },
  personSteps: { fontSize: 26, fontWeight: "800", color: colors.text },
  op: { fontSize: 22, color: colors.muted },
  totalBox: { alignItems: "center", backgroundColor: "#EEF5E8", borderRadius: 14, paddingVertical: 12 },
  total: { fontSize: 40, fontWeight: "800", color: "#5D8A3A" },
  totalLabel: { fontSize: 14, color: "#5D8A3A", fontWeight: "700" },
  section: { fontSize: 14, fontWeight: "700", color: colors.muted, marginTop: 4 },
  day: { flexDirection: "row", alignItems: "center", gap: 10 },
  dayLabel: { width: 82, fontSize: 13, color: colors.muted },
  track: { flex: 1, height: 12, borderRadius: 6, backgroundColor: colors.border, overflow: "hidden", flexDirection: "row" },
  barMe: { backgroundColor: "#5D8A3A" },
  barThem: { backgroundColor: "#A6C98A" },
  dayTotal: { width: 64, textAlign: "right", fontSize: 13, color: colors.text, fontWeight: "700" },
  legend: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  legendText: { fontSize: 12, color: colors.muted, marginRight: 10 },
});
