import { useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";

import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { moveCard, resolveCards, type HomeCardPrefs } from "@/lib/homeCards";
import { errorMessage, supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

/**
 * Bugün kartlarını düzenle: göster/gizle ve yukarı/aşağı sırala.
 * Yalnızca senin Bugün ekranını değiştirir.
 */
export default function KartlariDuzenle() {
  const { profile, refreshProfile } = useAuth();
  const saved: HomeCardPrefs = profile?.home_cards ?? {};
  const initial = resolveCards(saved);
  const [order, setOrder] = useState(initial.map((c) => c.key));
  const [hidden, setHidden] = useState<Set<string>>(
    new Set(initial.filter((c) => !c.visible).map((c) => c.key)),
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  const cards = resolveCards({ order, hidden: [...hidden] });

  async function kaydet() {
    if (!profile) return;
    setSaving(true);
    setMsg(null);
    const { error } = await supabase
      .from("profiles")
      .update({ home_cards: { order, hidden: [...hidden] } })
      .eq("id", profile.id);
    setSaving(false);
    if (error) return setMsg({ text: errorMessage(error), tone: "error" });
    await refreshProfile();
    setMsg({ text: "Kaydedildi.", tone: "success" });
  }

  return (
    <Screen>
      <Body muted>
        {
          "Bugün ekranında hangi kartların hangi sırayla görüneceğini seç. Partnerinin ekranı etkilenmez; gizlediğin kategorilere Kategoriler'den her zaman ulaşabilirsin."
        }
      </Body>
      {cards.map((c, i) => (
        <View key={c.key} style={[styles.row, !c.visible && { opacity: 0.55 }]}>
          <Text style={{ fontSize: 20 }}>{c.icon}</Text>
          <Text style={styles.title}>{c.title}</Text>
          <Pressable
            onPress={() => setOrder((o) => moveCard(o, c.key, -1))}
            disabled={i === 0}
            accessibilityRole="button"
            accessibilityLabel={`${c.title} yukarı`}
            hitSlop={6}
            style={[styles.arrow, i === 0 && { opacity: 0.3 }]}
          >
            <Text style={styles.arrowText}>↑</Text>
          </Pressable>
          <Pressable
            onPress={() => setOrder((o) => moveCard(o, c.key, 1))}
            disabled={i === cards.length - 1}
            accessibilityRole="button"
            accessibilityLabel={`${c.title} aşağı`}
            hitSlop={6}
            style={[styles.arrow, i === cards.length - 1 && { opacity: 0.3 }]}
          >
            <Text style={styles.arrowText}>↓</Text>
          </Pressable>
          <Switch
            value={c.visible}
            onValueChange={(v) =>
              setHidden((h) => {
                const next = new Set(h);
                if (v) next.delete(c.key);
                else next.add(c.key);
                return next;
              })
            }
            trackColor={{ true: colors.primary, false: colors.border }}
            accessibilityLabel={`${c.title} göster`}
          />
        </View>
      ))}
      <Message text={msg?.text ?? null} tone={msg?.tone} />
      <Button title="Kaydet" onPress={kaydet} loading={saving} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowText: { fontSize: 16, color: colors.primary, fontWeight: "700" },
});
