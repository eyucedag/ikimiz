import { router } from "expo-router";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Text } from "@/components/Text";
import { Body, colors, Title } from "@/components/ui";
import { timeAgo } from "@/lib/dates";
import {
  activityHref,
  useActivity,
  type Activity,
} from "@/providers/ActivityProvider";

/** Davet, öpücük, not ve ortak alandaki gelişmeler. Telefon bildirimi kapalı olsa da çalışır. */
export default function BildirimlerEkrani() {
  const { items, unread, loading, reload, markRead } = useActivity();

  function ac(a: Activity) {
    if (!a.read_at) markRead([a.id]).catch(() => {});
    const href = activityHref(a);
    if (href) router.push(href);
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={reload} />
        }
      >
        <View style={styles.header}>
          <Title>Bildirimler</Title>
          {unread > 0 ? (
            <Pressable
              onPress={() => markRead()}
              accessibilityRole="button"
              hitSlop={8}
            >
              <Text style={styles.link}>Tümünü okundu say</Text>
            </Pressable>
          ) : null}
        </View>
        {!loading && items.length === 0 ? (
          <Body muted>
            Henüz bildirim yok. Partnerin öpücük gönderdiğinde, not bıraktığında
            ya da ortak alana bir şey eklediğinde burada görünür.
          </Body>
        ) : null}
        {items.map((a) => (
          <Pressable
            key={a.id}
            onPress={() => ac(a)}
            accessibilityRole="button"
            accessibilityLabel={`${a.read_at ? "" : "Okunmamış. "}${a.title}${a.body ? `. ${a.body}` : ""}. ${timeAgo(a.created_at)}`}
            style={({ pressed }) => [
              styles.item,
              !a.read_at && styles.unread,
              pressed && { opacity: 0.7 },
            ]}
          >
            {!a.read_at ? <View style={styles.dot} /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.title, !a.read_at && { fontWeight: "700" }]}>
                {a.title}
              </Text>
              {a.body ? (
                <Text style={styles.body} numberOfLines={2}>
                  {a.body}
                </Text>
              ) : null}
              <Text style={styles.time}>{timeAgo(a.created_at)}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 24, gap: 10 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  link: { color: colors.primary, fontWeight: "600", fontSize: 14 },
  item: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unread: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 7,
  },
  title: { fontSize: 15, color: colors.text, fontWeight: "500" },
  body: { fontSize: 14, color: colors.muted },
  time: { fontSize: 12, color: colors.muted },
});
