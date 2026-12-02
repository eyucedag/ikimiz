import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Gift } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { deleteRows } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { useAuth } from "@/providers/AuthProvider";

export default function HediyeEkrani() {
  return (
    <RequirePartner title="Hediye Radarı" icon="🎁">
      <HediyeRadari />
    </RequirePartner>
  );
}

/** Hediye fikirleri: ad, açıklama, fiyat, bağlantı. Sürpriz bozulmasın diye partnere bildirim gitmez. */
function HediyeRadari() {
  const { profile, partner } = useAuth();
  const { rows, loading } = useCoupleTable<Gift>("gifts", { orderBy: "created_at", descending: true });
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function sil(g: Gift) {
    if (!(await confirm("Fikri sil", `"${g.name}" hediye radarından kaldırılacak.`, "Sil"))) return;
    const { error } = await deleteRows("gifts", [g.id]);
    if (error) setError(error);
  }
  async function kopyala(url: string) {
    await Clipboard.setStringAsync(url);
    setInfo("Bağlantı kopyalandı.");
  }

  const total = rows.reduce((sum, g) => sum + (g.price ? Number(g.price) : 0), 0);
  const who = (id: string | null) => (id === profile?.id ? "Sen ekledin" : id === partner?.id ? `${partner.display_name} ekledi` : null);

  return (
    <Screen>
      <Button title="+ Hediye fikri ekle" onPress={() => router.push("/hediye/duzenle")} />
      <Message text={error} />
      <Message text={info} tone="success" />
      {!loading && rows.length === 0 ? (
        <Body muted>Aklına gelen hediye fikirlerini kaybetme: doğum günü, yıl dönümü ya da sebepsiz bir sürpriz için.</Body>
      ) : null}
      {rows.length > 1 && total > 0 ? <Body muted>Fiyatı girilenlerin toplamı: {formatPrice(total)}</Body> : null}
      {rows.map((g) => (
        <View key={g.id} style={styles.item}>
          <View style={styles.head}>
            <Text style={{ fontSize: 26 }}>🎁</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name}>{g.name}</Text>
              {g.price !== null ? <Text style={styles.price}>{formatPrice(Number(g.price))}</Text> : null}
            </View>
            <IconButton icon="✏️" label={`${g.name} fikrini düzenle`} onPress={() => router.push({ pathname: "/hediye/duzenle", params: { id: g.id } })} />
            <IconButton icon="🗑️" label={`${g.name} fikrini sil`} onPress={() => sil(g)} />
          </View>
          {g.description ? <Text style={styles.desc}>{g.description}</Text> : null}
          {g.url ? (
            <View style={styles.links}>
              <Text style={styles.link} onPress={() => Linking.openURL(g.url!).catch(() => setError("Bağlantı açılamadı."))} accessibilityRole="link">
                🔗 Bağlantıyı aç
              </Text>
              <Text style={styles.link} onPress={() => kopyala(g.url!)} accessibilityRole="button">
                📋 Kopyala
              </Text>
            </View>
          ) : null}
          {who(g.created_by) ? <Text style={styles.meta}>{who(g.created_by)}</Text> : null}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 6 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  price: { fontSize: 14, fontWeight: "700", color: "#B23A6B" },
  desc: { fontSize: 14, color: colors.text },
  links: { flexDirection: "row", gap: 18 },
  link: { fontSize: 14, fontWeight: "700", color: colors.primary, paddingVertical: 4 },
  meta: { fontSize: 12, color: colors.muted },
});
