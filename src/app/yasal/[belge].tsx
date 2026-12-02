import { Stack, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Body, colors, Screen } from "@/components/ui";
import { AYDINLATMA, GIZLILIK, LEGAL_UPDATED } from "@/lib/legal";
import { Text } from "@/components/Text";

const DOCS = {
  aydinlatma: { title: "KVKK Aydınlatma Metni", sections: AYDINLATMA },
  gizlilik: { title: "Gizlilik Politikası", sections: GIZLILIK },
} as const;

/** Oturum açmadan da görülebilen yasal metinler. */
export default function YasalEkrani() {
  const { belge } = useLocalSearchParams<{ belge: string }>();
  const doc = DOCS[belge as keyof typeof DOCS] ?? DOCS.gizlilik;

  return (
    <Screen>
      <Stack.Screen options={{ title: doc.title }} />
      <Body muted>Son güncelleme: {LEGAL_UPDATED}</Body>
      {doc.sections.map((s) => (
        <View key={s.title} style={{ gap: 6 }}>
          <Text style={styles.h}>{s.title}</Text>
          <Text style={styles.p}>{s.body}</Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  h: { fontSize: 17, fontWeight: "700", color: colors.text },
  p: { fontSize: 15, lineHeight: 22, color: colors.text },
});
