import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { RequirePartner } from "@/components/RequirePartner";
import { Text } from "@/components/Text";
import { Body, Card, colors, Message, Screen } from "@/components/ui";
import {
  arrowAngle,
  bearingDeg,
  distanceKm,
  formatDistance,
  type LatLng,
} from "@/lib/geo";
import { errorMessage, supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

type Status = {
  me_active: boolean;
  partner_active: boolean;
  partner: { lat: number; lng: number; updated_at: string } | null;
};

export default function NerdesinEkrani() {
  return (
    <RequirePartner title="Aşkım nerdesin?" icon="📍">
      <Nerdesin />
    </RequirePartner>
  );
}

/**
 * İki partner de paylaşımı açınca ok partnerin yönünü, metin mesafeyi gösterir.
 * Konum izni yalnızca düğmeye basınca istenir; arka plana geçince gönderim durur.
 */
function Nerdesin() {
  const { partner } = useAuth();
  const partnerName = partner?.display_name ?? "Partnerin";
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState<Status>({
    me_active: false,
    partner_active: false,
    partner: null,
  });
  const [mine, setMine] = useState<LatLng | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const posSub = useRef<Location.LocationSubscription | null>(null);
  const headSub = useRef<Location.LocationSubscription | null>(null);
  const lastSent = useRef(0);
  const [now, setNow] = useState(() => Date.now());

  const poll = useCallback(() => {
    supabase.rpc("partner_location").then(({ data }) => {
      if (data) setStatus(data as Status);
    });
  }, []);

  // Durumu düzenli yokla (partner katıldı mı, konumu güncel mi)
  useEffect(() => {
    poll();
    const t = setInterval(() => {
      poll();
      setNow(Date.now());
    }, 5000);
    return () => clearInterval(t);
  }, [poll]);

  const stop = useCallback(
    async (reason?: string) => {
      posSub.current?.remove();
      headSub.current?.remove();
      posSub.current = null;
      headSub.current = null;
      setSharing(false);
      setMine(null);
      setHeading(null);
      if (reason) setInfo(reason);
      await supabase.rpc("share_location", { is_active: false });
      poll();
    },
    [poll],
  );

  const send = useCallback(
    async (p: LatLng, accuracy: number | null, force = false) => {
      if (!force && Date.now() - lastSent.current < 10_000) return;
      lastSent.current = Date.now();
      const { error } = await supabase.rpc("share_location", {
        is_active: true,
        p_lat: p.lat,
        p_lng: p.lng,
        p_accuracy: accuracy,
      });
      if (error) setError(errorMessage(error));
    },
    [],
  );

  async function start() {
    setError(null);
    setInfo(null);
    if (!(await Location.hasServicesEnabledAsync())) {
      return setError(
        "Telefonunun konum servisi kapalı. Ayarlar'dan açıp tekrar dene.",
      );
    }
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      return setError(
        "Konum izni verilmedi. Bu özellik için izin gerekiyor; uygulamanın geri kalanını kullanmaya devam edebilirsin.",
      );
    }
    setSharing(true);
    try {
      posSub.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 5000,
          distanceInterval: 5,
        },
        (loc) => {
          const p = { lat: loc.coords.latitude, lng: loc.coords.longitude };
          setMine(p);
          send(p, loc.coords.accuracy ?? null);
        },
      );
      const first = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      const p = { lat: first.coords.latitude, lng: first.coords.longitude };
      setMine(p);
      await send(p, first.coords.accuracy ?? null, true);
      poll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Konum alınamadı.");
      await stop();
      return;
    }
    try {
      headSub.current = await Location.watchHeadingAsync((h) => {
        const v = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
        setHeading(Number.isFinite(v) && v >= 0 ? v : null);
      });
    } catch {
      setHeading(null); // pusula yok: yön kuzeye göre
    }
  }

  // Arka plana geçince gönderimi durdur; ekrandan çıkınca da
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active" && posSub.current)
        stop("Uygulama arka plana geçtiği için paylaşım durdu.");
    });
    return () => {
      sub.remove();
      if (posSub.current) stop();
    };
  }, [stop]);

  // Kendi paylaşımım tazeyse (sunucuya göre) ve partner de açıksa
  const bothOn = sharing && status.partner_active && status.partner && mine;
  const color = bothOn ? "#2E9E5B" : sharing ? "#2F6FDB" : "#9AA3B2";
  let distanceText: string | null = null;
  let angle = 0;
  if (bothOn && status.partner && mine) {
    const target = {
      lat: Number(status.partner.lat),
      lng: Number(status.partner.lng),
    };
    const km = distanceKm(mine, target);
    distanceText = formatDistance(km);
    angle = arrowAngle(bearingDeg(mine, target), heading);
  }
  const age = status.partner
    ? Math.max(
        0,
        Math.round(
          (now - new Date(status.partner.updated_at).getTime()) / 1000,
        ),
      )
    : null;

  return (
    <Screen>
      <Card>
        <View style={styles.center}>
          {bothOn ? (
            distanceText ? (
              <>
                <View
                  style={{ transform: [{ rotate: `${angle}deg` }] }}
                  accessibilityLabel={`${partnerName} bu yönde`}
                >
                  <Svg width={140} height={140} viewBox="0 0 100 100">
                    <Path d="M50 6 L78 70 L50 56 L22 70 Z" fill={color} />
                  </Svg>
                </View>
                <Text style={styles.distance}>{distanceText}</Text>
                <Text style={styles.sub}>{partnerName} bu yönde</Text>
              </>
            ) : (
              <>
                <Text style={{ fontSize: 72 }}>💞</Text>
                <Text style={styles.distance}>Yan yanasınız</Text>
              </>
            )
          ) : (
            <Text style={{ fontSize: 72 }}>{sharing ? "📡" : "📍"}</Text>
          )}
        </View>

        <Pressable
          onPress={() => (sharing ? stop() : start())}
          accessibilityRole="button"
          accessibilityLabel={sharing ? "Paylaşımı durdur" : "Konumunu paylaş"}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: color },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Text style={styles.buttonText}>
            {bothOn
              ? "İkiniz de paylaşıyorsunuz · durdur"
              : sharing
                ? `${partnerName} bekleniyor… · durdur`
                : "Aşkım nerdesin?"}
          </Text>
        </Pressable>

        {!sharing && status.partner_active ? (
          <Body>{partnerName} seni arıyor! Paylaşıma katılmak için dokun.</Body>
        ) : null}
        {sharing && !status.partner_active ? (
          <Body muted>
            {partnerName} paylaşımı açtığında ok ve mesafe görünecek. Ona
            bildirim gönderildi.
          </Body>
        ) : null}
        {bothOn && heading === null ? (
          <Body muted>
            Telefonunda pusula bulunamadı; yön kuzeye göre gösteriliyor (ok
            yukarısı = kuzey).
          </Body>
        ) : null}
        {bothOn && age !== null && age > 20 ? (
          <Body muted>
            {partnerName} konumu {age} sn önce güncellendi.
          </Body>
        ) : null}
        <Message text={error} />
        {info ? <Body muted>{info}</Body> : null}
      </Card>
      <Body muted>
        Konumun yalnızca ikiniz de paylaşımı açtığınızda ve uygulama açıkken
        paylaşılır. Paylaşımı durdurduğunda konum bilgisi silinir.
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 12,
    minHeight: 200,
    justifyContent: "center",
  },
  distance: { fontSize: 30, fontWeight: "800", color: colors.text },
  sub: { fontSize: 15, color: colors.muted },
  button: { borderRadius: 14, paddingVertical: 16, alignItems: "center" },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
});
