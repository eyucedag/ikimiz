import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/Text";
import { TrialBanner } from "@/components/TrialBanner";
import { Body, Button, colors, Screen, Title } from "@/components/ui";
import { confirm } from "@/lib/confirm";
import { trialCounts } from "@/lib/trial";
import { useTrial } from "@/providers/TrialProvider";

/** Hesapsız deneme: takvim, not ve listeyi cihazda dene. */
export default function DenemeAnaEkran() {
  const { data, exit } = useTrial();
  const c = trialCounts(data);

  async function hesapAc() {
    await exit(false);
    setTimeout(() => router.push("/kayit"), 0);
  }
  async function girisYap() {
    await exit(false);
    setTimeout(() => router.replace("/giris"), 0);
  }
  async function cikVeSil() {
    if (!(await confirm("Deneme kayıtlarını sil", "Bu telefondaki deneme takvimi, notları ve listeleri silinecek. Hesabındaki hiçbir şey etkilenmez.", "Sil ve çık")))
      return;
    await exit(true);
    setTimeout(() => router.replace("/giris"), 0);
  }

  const tiles = [
    { href: "/deneme-takvim" as const, icon: "📅", title: "Takvim", sub: `${c.events} plan`, color: "#2F6FDB" },
    { href: "/deneme-notlar" as const, icon: "📝", title: "Notlar", sub: `${c.notes} not`, color: "#D46A8C" },
    { href: "/deneme-listeler" as const, icon: "🛒", title: "Listeler", sub: `${c.lists} liste · ${c.items} madde`, color: "#2E7D4F" },
  ];

  return (
    <Screen>
      <Title>İkimiz’i dene</Title>
      <TrialBanner />
      <View style={styles.grid}>
        {tiles.map((t) => (
          <Pressable
            key={t.href}
            onPress={() => router.push(t.href)}
            accessibilityRole="button"
            accessibilityLabel={`${t.title}, ${t.sub}`}
            style={({ pressed }) => [styles.tile, { borderLeftColor: t.color }, pressed && { opacity: 0.8 }]}
          >
            <Text style={{ fontSize: 28 }}>{t.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.tileTitle}>{t.title}</Text>
              <Text style={styles.tileSub}>{t.sub}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        ))}
      </View>
      <Body muted>
        Ortak takvim, eşinle anlık paylaşım, öpücük, mektup, galeri ve diğer her şey için hesap açıp partnerinle eşleşmen gerekir. Hesap açınca deneme
        kayıtların ortak alana taşınmaz.
      </Body>
      <View style={{ flex: 1 }} />
      <Button title="Hesap oluştur" onPress={hesapAc} />
      <Button title="Hesabım var, giriş yap" variant="secondary" onPress={girisYap} />
      <Button title="Deneme kayıtlarını sil ve çık" variant="link" onPress={cikVeSil} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  tile: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 5, padding: 14 },
  tileTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  tileSub: { fontSize: 13, color: colors.muted },
  chevron: { fontSize: 22, color: colors.muted },
});
