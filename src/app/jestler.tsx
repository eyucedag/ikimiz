import { useMemo, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Card, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { fromISODate, timeAgo, todayISO } from "@/lib/dates";
import { insertRow } from "@/lib/db";
import type { Kiss } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export const GESTURES: {
  kind: Kiss["kind"];
  emoji: string;
  label: string;
  verb: string;
}[] = [
  { kind: "kiss", emoji: "💋", label: "Öpücük", verb: "öpücük gönder" },
  { kind: "hug", emoji: "🤗", label: "Sarılma", verb: "sarıl" },
  { kind: "miss", emoji: "🥺", label: "Özledim", verb: "özlediğini söyle" },
  {
    kind: "thinking",
    emoji: "💭",
    label: "Aklımdasın",
    verb: "aklında olduğunu söyle",
  },
];

export default function JestlerEkrani() {
  return (
    <RequirePartner title="Jestler" icon="💋">
      <Jestler />
    </RequirePartner>
  );
}

function Jestler() {
  const { profile, partner } = useAuth();
  const me = profile?.id;
  const partnerName = partner?.display_name ?? "Partnerin";
  const startOfToday = useMemo(() => fromISODate(todayISO()).toISOString(), []);
  const { rows: gestures } = useCoupleTable<Kiss>("kisses", {
    orderBy: "created_at",
    since: { created_at: startOfToday },
  });
  const [scales] = useState(() =>
    Object.fromEntries(GESTURES.map((g) => [g.kind, new Animated.Value(1)])),
  );
  const [msg, setMsg] = useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);

  const lastFromPartner = [...gestures]
    .reverse()
    .find((k) => k.sender_id !== me);
  const lastInfo = lastFromPartner
    ? GESTURES.find((g) => g.kind === lastFromPartner.kind)
    : null;

  async function gonder(g: (typeof GESTURES)[number]) {
    setMsg(null);
    Animated.sequence([
      Animated.spring(scales[g.kind], {
        toValue: 1.3,
        useNativeDriver: true,
        speed: 40,
      }),
      Animated.spring(scales[g.kind], {
        toValue: 1,
        useNativeDriver: true,
        friction: 4,
      }),
    ]).start();
    const { error } = await insertRow("kisses", { kind: g.kind });
    setMsg(
      error
        ? { text: error, tone: "error" }
        : {
            text: `${g.emoji} ${partnerName} için gönderildi.`,
            tone: "success",
          },
    );
  }

  return (
    <Screen>
      <Card>
        <View style={styles.row}>
          {GESTURES.map((g) => {
            const sent = gestures.filter(
              (k) => k.kind === g.kind && k.sender_id === me,
            ).length;
            const got = gestures.filter(
              (k) => k.kind === g.kind && k.sender_id !== me,
            ).length;
            return (
              <Pressable
                key={g.kind}
                onPress={() => gonder(g)}
                accessibilityRole="button"
                accessibilityLabel={`${partnerName} için ${g.verb}. Bugün ${sent} gönderdin, ${got} aldın.`}
                style={styles.gesture}
                hitSlop={6}
              >
                <Animated.View
                  style={[
                    styles.button,
                    { transform: [{ scale: scales[g.kind] }] },
                  ]}
                >
                  <Text style={{ fontSize: 34 }}>{g.emoji}</Text>
                </Animated.View>
                <Text style={styles.label}>{g.label}</Text>
                <Text style={styles.meta}>
                  {sent} · {got}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Body muted>
          Dokun, {partnerName} hemen görsün. Sayılar: bugün gönderdiğin ·
          aldığın.
        </Body>
        {lastFromPartner && lastInfo ? (
          <Text style={styles.meta}>
            Son gelen: {lastInfo.emoji} {timeAgo(lastFromPartner.created_at)}
          </Text>
        ) : null}
        <Message text={msg?.text ?? null} tone={msg?.tone} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "space-between" },
  gesture: { alignItems: "center", gap: 4, flex: 1 },
  button: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  label: { fontSize: 12, fontWeight: "600", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
});
