import { Image, type ImageStyle } from "expo-image";
import { StyleSheet, View, type StyleProp } from "react-native";

import { colors } from "@/components/ui";
import { usePhotoSource } from "@/lib/photos";
import { Text } from "@/components/Text";

/** Özel depodaki bir fotoğrafı gösterir (önbellekli; çevrimdışı da görünür). */
export function Photo({
  path,
  style,
  localUri,
  accessibilityLabel,
}: {
  path: string | null | undefined;
  style: StyleProp<ImageStyle>;
  /** Henüz yüklenmemiş, cihazdaki fotoğraf (önizleme). */
  localUri?: string | null;
  accessibilityLabel?: string;
}) {
  const source = usePhotoSource(localUri ? null : path);
  return (
    <Image
      source={localUri ? { uri: localUri } : source}
      style={[styles.base, style]}
      contentFit="cover"
      transition={200}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

/** Yuvarlak profil fotoğrafı; yoksa adın baş harfi. */
export function Avatar({
  path,
  name,
  size = 40,
}: {
  path: string | null | undefined;
  name: string;
  size?: number;
}) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (path)
    return (
      <Photo
        path={path}
        style={round}
        accessibilityLabel={`${name} fotoğrafı`}
      />
    );
  return (
    <View style={[styles.initial, round]} accessibilityLabel={name}>
      <Text style={[styles.initialText, { fontSize: size * 0.42 }]}>
        {name.trim().charAt(0).toLocaleUpperCase("tr-TR")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { backgroundColor: colors.border },
  initial: {
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  initialText: { color: colors.primary, fontWeight: "700" },
});
