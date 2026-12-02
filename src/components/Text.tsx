import { forwardRef } from "react";
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from "react-native";

/*
 * Manrope yazı tipiyle Text / TextInput. Özel yazı tiplerinde kalınlık ayrı dosyadır;
 * stildeki fontWeight'e göre doğru Manrope dosyası seçilir.
 */

const FAMILY: Record<string, string> = {
  "100": "Manrope_400Regular",
  "200": "Manrope_400Regular",
  "300": "Manrope_400Regular",
  "400": "Manrope_400Regular",
  normal: "Manrope_400Regular",
  "500": "Manrope_500Medium",
  "600": "Manrope_600SemiBold",
  "700": "Manrope_700Bold",
  bold: "Manrope_700Bold",
  "800": "Manrope_800ExtraBold",
  "900": "Manrope_800ExtraBold",
};

function withFont(style: TextProps["style"]): TextStyle {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (flat.fontFamily) return flat;
  const family = FAMILY[String(flat.fontWeight ?? "400")] ?? FAMILY["400"];
  // fontWeight'i kaldır: Android'de özel yazı tipine ikinci kez yapay kalınlık eklenmesin.
  const { fontWeight: _ignored, ...rest } = flat;
  return { ...rest, fontFamily: family };
}

export const Text = forwardRef<React.ComponentRef<typeof RNText>, TextProps>(
  function Text({ style, ...props }, ref) {
    return <RNText ref={ref} {...props} style={withFont(style)} />;
  },
);

export const TextInput = forwardRef<
  React.ComponentRef<typeof RNTextInput>,
  TextInputProps
>(function TextInput({ style, ...props }, ref) {
  return <RNTextInput ref={ref} {...props} style={withFont(style)} />;
});
