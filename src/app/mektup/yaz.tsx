import * as Location from "expo-location";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Text, TextInput } from "@/components/Text";
import { Body, Button, Card, colors, Message, Screen } from "@/components/ui";
import { insertRow } from "@/lib/db";
import {
  DEFAULT_FLIGHT_MINUTES,
  distanceKm,
  flightMinutes,
  formatDuration,
} from "@/lib/geo";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

const MAX = 3000;

/**
 * Mektup yaz. Konum izni yalnızca "Uçuş süresini hesapla"ya basınca istenir.
 * Konum yoksa bu açıkça yazılır ve varsayılan süre kullanılır.
 */
export default function MektupYaz() {
  const { profile, partner } = useAuth();
  const [body, setBody] = useState("");
  const [flight, setFlight] = useState<{
    minutes: number;
    km: number | null;
    reason: string;
  }>({
    minutes: DEFAULT_FLIGHT_MINUTES,
    km: null,
    reason: "Konum kullanılmadı; güvercin varsayılan sürede uçar.",
  });
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function hesapla() {
    setError(null);
    setLocating(true);
    try {
      if (!(await Location.hasServicesEnabledAsync())) {
        return setFlight({
          minutes: DEFAULT_FLIGHT_MINUTES,
          km: null,
          reason:
            "Telefonunun konum servisi kapalı; varsayılan süre kullanılacak.",
        });
      }
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        return setFlight({
          minutes: DEFAULT_FLIGHT_MINUTES,
          km: null,
          reason: "Konum izni verilmedi; varsayılan süre kullanılacak.",
        });
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const mine = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      // Kaba konumunu kaydet (~10 km): partnerin mektuplarında da süre hesaplanabilsin
      if (profile) {
        await supabase
          .from("profiles")
          .update({
            approx_lat: Math.round(mine.lat * 10) / 10,
            approx_lng: Math.round(mine.lng * 10) / 10,
            approx_at: new Date().toISOString(),
          })
          .eq("id", profile.id);
      }
      const { data } = await supabase.rpc("partner_approx_location");
      const theirs = data as { lat: number; lng: number } | null;
      if (!theirs) {
        return setFlight({
          minutes: DEFAULT_FLIGHT_MINUTES,
          km: null,
          reason: `${partner?.display_name ?? "Partnerin"} son 7 günde konum paylaşmadığı için mesafe bilinmiyor; varsayılan süre kullanılacak.`,
        });
      }
      const km = distanceKm(mine, {
        lat: Number(theirs.lat),
        lng: Number(theirs.lng),
      });
      setFlight({
        minutes: flightMinutes(km),
        km,
        reason: `Aranızda yaklaşık ${Math.round(km).toLocaleString("tr-TR")} km var.`,
      });
    } catch {
      setFlight({
        minutes: DEFAULT_FLIGHT_MINUTES,
        km: null,
        reason: "Konum alınamadı; varsayılan süre kullanılacak.",
      });
    } finally {
      setLocating(false);
    }
  }

  async function gonder() {
    const text = body.trim();
    if (!text) return setError("Mektubunu yaz.");
    if (!partner) return;
    setError(null);
    setSaving(true);
    const sent = new Date();
    const { error } = await insertRow("letters", {
      recipient_id: partner.id,
      body: text,
      sent_at: sent.toISOString(),
      deliver_at: new Date(
        sent.getTime() + flight.minutes * 60_000,
      ).toISOString(),
      distance_km: flight.km === null ? null : Math.round(flight.km * 10) / 10,
    });
    setSaving(false);
    if (error) return setError(error);
    router.back();
  }

  return (
    <Screen>
      <TextInput
        value={body}
        onChangeText={setBody}
        placeholder={`Sevgili ${partner?.display_name ?? ""},`}
        placeholderTextColor={colors.muted}
        multiline
        maxLength={MAX}
        autoFocus
        style={styles.paper}
        accessibilityLabel="Mektup"
      />
      <Text style={styles.counter}>
        {body.length}/{MAX}
      </Text>

      <Card>
        <View style={styles.flightRow}>
          <Text style={{ fontSize: 28 }}>🕊️</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.flight}>
              Tahmini uçuş: {formatDuration(flight.minutes)}
            </Text>
            <Text style={styles.reason}>{flight.reason}</Text>
          </View>
        </View>
        <Button
          title="📍 Konumla uçuş süresini hesapla"
          variant="secondary"
          onPress={hesapla}
          loading={locating}
        />
      </Card>

      <Message text={error} />
      <Button
        title="Güvercine ver"
        onPress={gonder}
        loading={saving}
        disabled={!body.trim()}
      />
      <Body muted>
        {partner?.display_name ?? "Partnerin"} mektubu ancak güvercin ulaşınca
        okuyabilir; o zamana kadar yalnızca yolda olduğunu görür.
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  paper: {
    minHeight: 220,
    textAlignVertical: "top",
    backgroundColor: "#FFFCF4",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E8DFC8",
    padding: 16,
    fontSize: 17,
    lineHeight: 26,
    color: colors.text,
  },
  counter: { alignSelf: "flex-end", fontSize: 12, color: colors.muted },
  flightRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  flight: { fontSize: 16, fontWeight: "700", color: colors.text },
  reason: { fontSize: 13, color: colors.muted },
});
