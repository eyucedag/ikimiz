import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { IconButton } from "@/components/IconButton";
import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { NotebookEntry } from "@/lib/categoryTypes";
import { confirm } from "@/lib/confirm";
import { timeAgo } from "@/lib/dates";
import { deleteRows } from "@/lib/db";
import { useAuth } from "@/providers/AuthProvider";

export default function NotDefteriEkrani() {
  return (
    <RequirePartner title="Not Defteri" icon="📒">
      <NotDefteri />
    </RequirePartner>
  );
}

/** Uzun ortak notlar: listede başlıklarıyla kapalı; başlığa dokununca açılır. */
function NotDefteri() {
  const { profile, partner } = useAuth();
  const { rows, loading } = useCoupleTable<NotebookEntry>("notebook", { orderBy: "updated_at", descending: true });
  const [open, setOpen] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function sil(n: NotebookEntry) {
    if (!(await confirm("Notu sil", `"${n.title}" Not Defteri'nden ve ortak alandan kaldırılacak.`, "Sil"))) return;
    const { error } = await deleteRows("notebook", [n.id]);
    if (error) setError(error);
  }

  const who = (id: string | null) => (id === profile?.id ? "Sen" : id === partner?.id ? partner.display_name : "Partnerin");

  return (
    <Screen>
      <Button title="+ Yeni not" onPress={() => router.push("/not-defteri/duzenle")} />
      <Message text={error} />
      {!loading && rows.length === 0 ? <Body muted>Tatil planı, tarif, taşınma fikri… Uzun notlarınızı burada birlikte tutun.</Body> : null}
      {rows.map((n) => {
        const isOpen = open === n.id;
        return (
          <View key={n.id} style={styles.item}>
            <View style={styles.head}>
              <Pressable
                onPress={() => setOpen(isOpen ? null : n.id)}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                style={{ flex: 1, gap: 2 }}
              >
                <Text style={styles.title}>
                  {isOpen ? "▾ " : "▸ "}
                  {n.title}
                </Text>
                <Text style={styles.meta}>
                  {who(n.updated_by)} · {timeAgo(n.updated_at)}
                </Text>
              </Pressable>
              <IconButton icon="✏️" label={`${n.title} notunu düzenle`} onPress={() => router.push({ pathname: "/not-defteri/duzenle", params: { id: n.id } })} />
              <IconButton icon="🗑️" label={`${n.title} notunu sil`} onPress={() => sil(n)} />
            </View>
            {isOpen ? (
              <Text style={styles.body} selectable>
                {n.body || "(boş)"}
              </Text>
            ) : null}
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: "#B8962E",
    padding: 12,
    gap: 10,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
});
