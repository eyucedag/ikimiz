import type { ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text, TextInput } from "@/components/Text";

/** "Ortak Yuva" teması: serin gri zemin, koyu lacivert metin, petrol yeşili vurgu. */
export const colors = {
  bg: "#F2F4F7",
  card: "#FFFFFF",
  text: "#14213D",
  muted: "#5C667A",
  border: "#DCE2EA",
  primary: "#0E6B6B",
  primarySoft: "#E2F0EF",
  primaryText: "#FFFFFF",
  danger: "#B3261E",
  success: "#2E7D4F",
};

/** Tablette ve yatay ekranda içerik bu genişliği aşmaz, ortalanır (satırlar okunaklı kalsın). */
export const CONTENT_MAX = 720;
export const CONTENT_MAX_WIDE = 1100;

/** İçeriğin kullanılabilir genişliği (kenar boşlukları düşülmüş). */
export function useContentWidth(wide = false) {
  const { width } = useWindowDimensions();
  return Math.min(width, wide ? CONTENT_MAX_WIDE : CONTENT_MAX) - 48;
}

export function Screen({
  children,
  scroll = true,
  wide = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Izgara / iki sütunlu ekranlar için daha geniş sınır */
  wide?: boolean;
}) {
  const limit = { maxWidth: wide ? CONTENT_MAX_WIDE : CONTENT_MAX };
  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={[styles.content, limit]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.content, limit]}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({
  children,
  muted,
}: {
  children: ReactNode;
  muted?: boolean;
}) {
  return (
    <Text style={[styles.body, muted && { color: colors.muted }]}>
      {children}
    </Text>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        style={styles.input}
        {...props}
      />
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "link";
}) {
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        styles.button,
        variant === "secondary" && styles.buttonSecondary,
        variant === "link" && styles.buttonLink,
        off && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === "primary" ? colors.primaryText : colors.primary}
        />
      ) : (
        <Text
          style={[
            styles.buttonText,
            variant !== "primary" && { color: colors.primary },
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Message({
  text,
  tone = "error",
}: {
  text: string | null;
  tone?: "error" | "success";
}) {
  if (!text) return null;
  return (
    <Text
      style={[
        styles.message,
        { color: tone === "error" ? colors.danger : colors.success },
      ]}
    >
      {text}
    </Text>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: 24, gap: 16, flexGrow: 1, width: "100%", alignSelf: "center" },
  title: { fontSize: 28, fontWeight: "700", color: colors.text },
  body: { fontSize: 16, lineHeight: 22, color: colors.text },
  field: { gap: 6 },
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    minHeight: 50,
    justifyContent: "center",
  },
  buttonSecondary: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.primary,
  },
  buttonLink: {
    backgroundColor: "transparent",
    minHeight: 40,
    paddingVertical: 8,
  },
  buttonText: { color: colors.primaryText, fontSize: 16, fontWeight: "600" },
  message: { fontSize: 14 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
