import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { timeAgo } from "@/lib/dates";
import { noteBackground } from "@/lib/noteStyles";
import type { Note } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export default function NotlarEkrani() {
  return (
    <RequirePartner title="Partnerinden Not" icon="💌">
      <Notlar />
    </RequirePartner>
  );
}

function Notlar() {
  const { profile, partner } = useAuth();
  const { rows: notes, loading } = useCoupleTable<Note>("notes", {
    orderBy: "created_at",
    descending: true,
    limit: 50,
  });

  return (
    <Screen>
      <Button
        title="💌 Not bırak"
        onPress={() => router.push("/notlar/yeni")}
      />
      {!loading && notes.length === 0 ? (
        <Body muted>
          Henüz not yok. Kısa, romantik ya da gündelik bir mesaj bırak: “Eve
          gelirken kahve alacağım, seni düşündüm.”
        </Body>
      ) : null}
      {notes.map((n) => {
        const mine = n.author_id === profile?.id;
        const unread = !mine && !n.read_at;
        return (
          <Pressable
            key={n.id}
            onPress={() =>
              router.push({ pathname: "/notlar/[id]", params: { id: n.id } })
            }
            accessibilityRole="button"
            accessibilityLabel={`${mine ? "Senin notun" : `${partner?.display_name ?? "Partnerin"} notu`}${unread ? ", okunmadı" : ""}: ${n.body}`}
            style={({ pressed }) => [
              styles.note,
              mine ? styles.mine : styles.theirs,
              { backgroundColor: noteBackground(n.background) ?? colors.card },
              pressed && { opacity: 0.8 },
            ]}
          >
            <View style={styles.head}>
              <Text style={styles.who}>
                {n.emoji ? `${n.emoji} ` : ""}
                {mine ? "Sen" : (partner?.display_name ?? "Partnerin")}
              </Text>
              {unread ? <View style={styles.dot} /> : null}
            </View>
            <Text style={styles.body} numberOfLines={3}>
              {n.body}
            </Text>
            <Text style={styles.meta}>
              {timeAgo(n.created_at)}
              {mine ? (n.read_at ? " · okundu" : " · henüz okunmadı") : ""}
            </Text>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: {
    borderRadius: 16,
    padding: 14,
    gap: 4,
    maxWidth: "92%",
    borderWidth: 1,
    borderColor: colors.border,
  },
  mine: { alignSelf: "flex-end" },
  theirs: { alignSelf: "flex-start" },
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  who: { fontSize: 13, fontWeight: "700", color: colors.muted },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  body: { fontSize: 16, lineHeight: 22, color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
});
