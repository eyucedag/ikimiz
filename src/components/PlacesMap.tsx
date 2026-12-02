import Constants, { ExecutionEnvironment } from "expo-constants";
import { Component, type ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { Text } from "@/components/Text";
import { colors } from "@/components/ui";
import type { Place } from "@/lib/categoryTypes";
import { formatShortDate } from "@/lib/dates";
import { regionFor } from "@/lib/fileUtils";

/** Harita çökerse ekranın geri kalanı (liste) çalışmaya devam etsin. */
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <View style={[styles.map, styles.fallback]}>
          <Text style={{ color: colors.muted, textAlign: "center" }}>Harita şu an açılamadı. Yerleriniz aşağıdaki listede.</Text>
        </View>
      );
    return this.props.children;
  }
}

/**
 * Android'de uygulamanın kendi sürümü Google Maps anahtarı olmadan haritayı açarken çöker
 * (Expo Go'da anahtar gerekmez). Anahtar eklenene kadar haritayı göstermeyiz; liste çalışır.
 */
const mapUnavailable =
  Platform.OS === "android" &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  !Constants.expoConfig?.android?.config?.googleMaps?.apiKey;

export function PlacesMap({ places, onSelect }: { places: Place[]; onSelect: (p: Place) => void }) {
  const pins = places.filter((p) => p.lat !== null && p.lng !== null);
  if (mapUnavailable)
    return (
      <View style={[styles.map, styles.fallback]}>
        <Text style={{ color: colors.muted, textAlign: "center" }}>
          Harita bu sürümde henüz açık değil (Google Haritalar anahtarı eklenecek). Yerleriniz aşağıdaki listede.
        </Text>
      </View>
    );
  const region = regionFor(pins.map((p) => ({ lat: p.lat!, lng: p.lng! })));
  return (
    <MapBoundary>
      <View style={styles.map}>
        <MapView style={StyleSheet.absoluteFill} initialRegion={region} accessibilityLabel={`Harita, ${pins.length} yer işaretli`}>
          {pins.map((p) => (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.lat!, longitude: p.lng! }}
              title={p.name}
              description={p.visited_on ? formatShortDate(p.visited_on) : undefined}
              onCalloutPress={() => onSelect(p)}
              pinColor="#2E86AB"
            />
          ))}
        </MapView>
        {pins.length === 0 ? (
          <View style={styles.overlay} pointerEvents="none">
            <Text style={styles.overlayText}>Konumu girilen yerler haritada işaretlenir.</Text>
          </View>
        ) : null}
      </View>
    </MapBoundary>
  );
}

const styles = StyleSheet.create({
  map: { height: 320, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: colors.border, backgroundColor: "#E6EEF3" },
  fallback: { alignItems: "center", justifyContent: "center", padding: 20 },
  overlay: { position: "absolute", left: 12, right: 12, bottom: 12, backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 10, padding: 8 },
  overlayText: { fontSize: 13, color: colors.text, textAlign: "center" },
});
