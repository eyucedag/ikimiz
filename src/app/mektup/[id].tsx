import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";

import { Text } from "@/components/Text";
import { Body, colors, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { Letter } from "@/hooks/useLetters";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

/** Mektubu oku. Alıcı yalnızca ulaştıktan sonra açabilir; açınca okundu işaretlenir. */
export default function MektupOku() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, partner } = useAuth();
  const { rows, loading } = useCoupleTable<Letter>("letters", {
    orderBy: "sent_at",
    match: { id },
  });
  const letter = rows[0];
  const incoming = letter?.recipient_id === profile?.id;
  const shouldMark = Boolean(letter && incoming && !letter.read_at);
  // Şimdiki zaman (render saf kalsın; dakikada bir yenilenir)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (shouldMark)
      supabase.rpc("mark_letter_read", { letter_id: id }).then(() => {});
  }, [shouldMark, id]);

  if (!letter)
    return (
      <Screen>
        <Body muted>
          {loading
            ? "Yükleniyor…"
            : "Mektup henüz ulaşmadı ya da bulunamadı. Güvercin ulaşınca burada açılır."}
        </Body>
      </Screen>
    );

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("tr-TR", {
      dateStyle: "long",
      timeStyle: "short",
    });
  const inFlight = new Date(letter.deliver_at).getTime() > now;

  return (
    <Screen>
      <Text style={styles.paper} selectable>
        {letter.body}
      </Text>
      <Text style={styles.meta}>
        {incoming
          ? `${partner?.display_name ?? "Partnerin"} gönderdi`
          : `${partner?.display_name ?? "Partnerine"} gönderdin`}{" "}
        · {fmt(letter.sent_at)}
      </Text>
      <Text style={styles.meta}>
        {inFlight
          ? `🕊️ Yolda · ${fmt(letter.deliver_at)} ulaşacak`
          : `Ulaştı · ${fmt(letter.deliver_at)}`}
        {letter.distance_km
          ? ` · ~${Math.round(Number(letter.distance_km)).toLocaleString("tr-TR")} km`
          : ""}
      </Text>
      {!incoming ? (
        <Text style={styles.meta}>
          {letter.read_at
            ? `Okundu · ${fmt(letter.read_at)}`
            : "Henüz okunmadı"}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  paper: {
    backgroundColor: "#FFFCF4",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E8DFC8",
    padding: 20,
    fontSize: 18,
    lineHeight: 28,
    color: colors.text,
  },
  meta: { fontSize: 14, color: colors.muted },
});
