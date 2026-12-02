import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Button, colors, Screen } from "@/components/ui";
import { formatDuration } from "@/lib/geo";
import { useLetters } from "@/hooks/useLetters";
import { useAuth } from "@/providers/AuthProvider";

export default function MektuplarEkrani() {
  return (
    <RequirePartner title="Güvercinli Mektup" icon="🕊️">
      <Mektuplar />
    </RequirePartner>
  );
}

function when(iso: string) {
  return new Date(iso).toLocaleString("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** Geçmiş: gelen ve giden mektuplar, Yolda / Ulaştı durumuyla. */
function Mektuplar() {
  const { partner } = useAuth();
  const l = useLetters();
  const partnerName = partner?.display_name ?? "Partnerin";
  const remaining = (deliver: string) =>
    formatDuration(
      Math.max(1, Math.ceil((new Date(deliver).getTime() - l.now) / 60000)),
    );

  type Row = {
    id: string;
    incoming: boolean;
    inFlight: boolean;
    sent_at: string;
    deliver_at: string;
    read_at: string | null;
    preview: string | null;
  };
  const rows: Row[] = [
    ...l.incoming.map((x) => ({
      id: x.id,
      incoming: true,
      inFlight: true,
      sent_at: x.sent_at,
      deliver_at: x.deliver_at,
      read_at: null,
      preview: null,
    })),
    ...l.letters.map((x) => ({
      id: x.id,
      incoming: x.sender_id === partner?.id,
      inFlight: new Date(x.deliver_at).getTime() > l.now,
      sent_at: x.sent_at,
      deliver_at: x.deliver_at,
      read_at: x.read_at,
      preview: x.body,
    })),
  ].sort((a, b) => b.sent_at.localeCompare(a.sent_at));

  return (
    <Screen>
      <Button
        title="✉️ Mektup yaz"
        onPress={() => router.push("/mektup/yaz")}
      />
      {rows.length === 0 ? (
        <Body muted>
          Kısa nottan daha uzun bir şey yazmak istediğinde güvercin taşır. Uçuş
          süresi aranızdaki mesafeye göre hesaplanır; mektup ulaşınca{" "}
          {partnerName} açabilir.
        </Body>
      ) : null}
      {rows.map((r) => {
        const status = r.inFlight
          ? `Yolda · ${remaining(r.deliver_at)} sonra ulaşır`
          : r.incoming
            ? r.read_at
              ? "Ulaştı · okundu"
              : "Ulaştı · yeni"
            : r.read_at
              ? "Ulaştı · okundu"
              : "Ulaştı";
        const openable = !r.inFlight || !r.incoming;
        return (
          <Pressable
            key={r.id}
            disabled={!openable}
            onPress={() =>
              router.push({ pathname: "/mektup/[id]", params: { id: r.id } })
            }
            accessibilityRole="button"
            accessibilityLabel={`${r.incoming ? `${partnerName} gönderdi` : "Sen gönderdin"}. ${status}`}
            style={({ pressed }) => [
              styles.row,
              !r.read_at && r.incoming && !r.inFlight && styles.unread,
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={{ fontSize: 26 }}>
              {r.inFlight ? "🕊️" : r.incoming ? "📩" : "📤"}
            </Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.title}>
                {r.incoming ? `${partnerName} → sen` : `Sen → ${partnerName}`}
              </Text>
              <Text
                style={[styles.status, r.inFlight && { color: colors.primary }]}
              >
                {status}
              </Text>
              {r.preview && openable ? (
                <Text style={styles.preview} numberOfLines={1}>
                  {r.preview}
                </Text>
              ) : r.incoming && r.inFlight ? (
                <Text style={styles.preview}>
                  Mektup ulaşınca okuyabilirsin.
                </Text>
              ) : null}
              <Text style={styles.meta}>{when(r.sent_at)}</Text>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unread: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  title: { fontSize: 15, fontWeight: "700", color: colors.text },
  status: { fontSize: 13, fontWeight: "600", color: colors.muted },
  preview: { fontSize: 14, color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
});
