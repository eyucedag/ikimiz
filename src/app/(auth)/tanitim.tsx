import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button, colors } from "@/components/ui";
import { markOnboardingSeen } from "@/lib/onboarding";
import { Text } from "@/components/Text";

const SLIDES = [
  {
    emoji: "💞",
    title: "İkimiz'e hoş geldin",
    body: "Sen ve eşin için özel bir alan: günlük hayatınızı birlikte düzenleyin, anılarınızı biriktirin.",
  },
  {
    emoji: "📅",
    title: "Ortak takvim ve listeler",
    body: "Planlar, market listesi, yapılacaklar… Biriniz ekler, diğeri anında görür.",
  },
  {
    emoji: "💋",
    title: "Biz",
    body: "Ruh hâlinizi paylaşın, birbirinize not bırakın, tek dokunuşla öpücük gönderin.",
  },
  {
    emoji: "📸",
    title: "Anılarınız",
    body: "Fotoğraflı anılar, ilklerimiz ve “geçen yıl bugün”. Yıl dönümünüze kaç gün kaldığını da hatırlatırız.",
  },
];

/** İlk açılış rehberi: yalnızca bir kez gösterilir. */
export default function TanitimEkrani() {
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const last = page === SLIDES.length - 1;

  async function bitir() {
    await markOnboardingSeen();
    router.replace("/giris");
  }

  function ileri() {
    if (last) return bitir();
    scroller.current?.scrollTo({ x: width * (page + 1), animated: true });
    setPage(page + 1);
  }

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    setPage(Math.round(e.nativeEvent.contentOffset.x / width));
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.top}>
        {!last ? (
          <Pressable onPress={bitir} accessibilityRole="button" hitSlop={12}>
            <Text style={styles.skip}>Geç</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
      >
        {SLIDES.map((s) => (
          <View key={s.title} style={[styles.slide, { width }]}>
            <Text style={styles.emoji}>{s.emoji}</Text>
            <Text style={styles.title}>{s.title}</Text>
            <Text style={styles.body}>{s.body}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.bottom}>
        <View
          style={styles.dots}
          accessibilityLabel={`${SLIDES.length} sayfadan ${page + 1}.`}
        >
          {SLIDES.map((s, i) => (
            <View
              key={s.title}
              style={[styles.dot, i === page && styles.dotOn]}
            />
          ))}
        </View>
        <Button title={last ? "Başla" : "İleri"} onPress={ileri} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: {
    height: 44,
    alignItems: "flex-end",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  skip: { fontSize: 16, color: colors.muted, fontWeight: "600" },
  slide: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 36,
    gap: 16,
  },
  emoji: { fontSize: 88 },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  body: {
    fontSize: 17,
    lineHeight: 25,
    color: colors.muted,
    textAlign: "center",
  },
  bottom: { padding: 24, gap: 20 },
  dots: { flexDirection: "row", justifyContent: "center", gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { backgroundColor: colors.primary, width: 22 },
});
