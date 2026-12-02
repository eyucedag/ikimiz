import { useEffect, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { Text } from "@/components/Text";
import { Button, colors } from "@/components/ui";
import { useActivity } from "@/providers/ActivityProvider";

/**
 * Uygulama açıkken eşinden öpücük (ya da jest) gelince büyük animasyon.
 * Kapatınca kaldığın ekrana dönersin; arkadaki düğmelere dokunulamaz.
 */
export function KissOverlay() {
  const { incomingKiss, dismissKiss } = useActivity();
  const [scale] = useState(() => new Animated.Value(0.2));
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!incomingKiss) return;
    scale.setValue(0.2);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        friction: 4,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 250,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(scale, {
            toValue: 1.12,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(scale, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
        { iterations: 3 },
      ).start();
    });
  }, [incomingKiss, scale, opacity]);

  if (!incomingKiss) return null;
  const emoji = Array.from(incomingKiss.title)[0] ?? "💋";

  return (
    <Modal
      transparent
      animationType="fade"
      visible
      onRequestClose={dismissKiss}
      statusBarTranslucent
    >
      <Pressable
        style={styles.backdrop}
        onPress={dismissKiss}
        accessibilityLabel="Kapat"
      >
        <View style={styles.card} onStartShouldSetResponder={() => true}>
          <Animated.Text
            style={[styles.emoji, { opacity, transform: [{ scale }] }]}
            accessibilityRole="image"
          >
            {emoji}
          </Animated.Text>
          <Text style={styles.title}>
            {incomingKiss.title.replace(emoji, "").trim()}
          </Text>
          {incomingKiss.body ? (
            <Text style={styles.body}>{incomingKiss.body}</Text>
          ) : null}
          <Button title="Kapat" onPress={dismissKiss} />
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(20,33,61,0.55)",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: 24,
    padding: 24,
    alignItems: "stretch",
    gap: 12,
  },
  emoji: { fontSize: 120, textAlign: "center" },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  body: { fontSize: 16, color: colors.muted, textAlign: "center" },
});
