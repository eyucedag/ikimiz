import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { G, Path, Text as SvgText } from "react-native-svg";

import { Body, Button, Card, colors, Message, Screen } from "@/components/ui";
import { useCoupleTable } from "@/hooks/useCoupleTable";
import { addDays, formatShortDate, fromISODate, todayISO } from "@/lib/dates";
import { deleteRows, insertRow } from "@/lib/db";
import type { Idea } from "@/lib/supabase";
import { spinTarget } from "@/lib/wheel";
import { Text, TextInput } from "@/components/Text";

const STARTER_IDEAS: { emoji: string; text: string }[] = [
  { emoji: "🎬", text: "Film gecesi" },
  { emoji: "🍝", text: "Birlikte yemek yapalım" },
  { emoji: "🚶", text: "Akşam yürüyüşü" },
  { emoji: "🎲", text: "Kutu oyunu" },
  { emoji: "☕", text: "Yeni bir kafe keşfi" },
  { emoji: "🧺", text: "Piknik" },
  { emoji: "🎤", text: "Karaoke" },
  { emoji: "📸", text: "Fotoğraf yürüyüşü" },
  { emoji: "🍕", text: "Dışarıdan sipariş + dizi" },
  { emoji: "🧩", text: "Puzzle" },
  { emoji: "🌅", text: "Gün batımı izleyelim" },
  { emoji: "💃", text: "Evde dans" },
];

const EMOJIS = [
  "✨",
  "🎬",
  "🍝",
  "🚶",
  "🎲",
  "☕",
  "🧺",
  "🎤",
  "🌅",
  "🏖️",
  "🎨",
  "📚",
];
const SEGMENT_COLORS = [
  "#0E6B6B",
  "#9FD3CF",
  "#2F6FDB",
  "#C9DCF7",
  "#5B2A86",
  "#D9C8EC",
];
const MAX_SEGMENTS = 12;

function wedge(cx: number, cy: number, r: number, start: number, end: number) {
  const rad = (a: number) => ((a - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(start));
  const y1 = cy + r * Math.sin(rad(start));
  const x2 = cx + r * Math.cos(rad(end));
  const y2 = cy + r * Math.sin(rad(end));
  const large = end - start > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
}

// Rastgelelik yalnızca "Çevir"e basınca kullanılır.
function randomUnit() {
  return Math.random();
}
function randomInt(n: number) {
  return Math.floor(randomUnit() * n);
}
function shuffled<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function shortText(t: string) {
  return t.length > 11 ? `${t.slice(0, 10)}…` : t;
}

function confirm(message: string): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(window.confirm(message));
  return new Promise((resolve) =>
    Alert.alert("Fikri sil", message, [
      { text: "Vazgeç", style: "cancel", onPress: () => resolve(false) },
      { text: "Sil", style: "destructive", onPress: () => resolve(true) },
    ]),
  );
}

/** Bugünden sonraki ilk cumartesi (bugün cumartesiyse bir sonraki hafta). */
function comingSaturday() {
  const today = todayISO();
  const dow = fromISODate(today).getDay();
  return addDays(today, (6 - dow + 7) % 7 || 7);
}

/** "Ne yapsak?" çarkı: ortak fikir havuzundan rastgele bir öneri seçer. */
export default function NeYapsakEkrani() {
  const { width } = useWindowDimensions();
  const size = Math.min(width - 48, 320);
  const { rows: ideas, loading } = useCoupleTable<Idea>("ideas", {
    orderBy: "created_at",
  });

  // Çarkta en fazla 12 dilim; daha fazla fikir varsa her çevirişte rastgele 12'si.
  const [sample, setSample] = useState<Idea[] | null>(null);
  const wheel = (sample ?? ideas).slice(0, MAX_SEGMENTS);
  const seg = wheel.length ? 360 / wheel.length : 360;

  const [rotation] = useState(() => new Animated.Value(0));
  const angle = useRef(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<Idea | null>(null);

  const [text, setText] = useState("");
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [error, setError] = useState<string | null>(null);

  const [planning, setPlanning] = useState(false);
  const [planMsg, setPlanMsg] = useState<{ text: string; tone: "error" | "success" } | null>(null);

  /** Çıkan fikri tek dokunuşla randevu gecesi planı yap (eşine de bildirim gider). */
  async function planla(idea: Idea, date: string) {
    setPlanning(true);
    const { error } = await insertRow("events", {
      title: `${idea.emoji} ${idea.text}`,
      event_date: date,
      start_time: "20:00",
      note: "Randevu gecesi 💞 (Ne yapsak? çarkından)",
      reminder_minutes: 60,
    });
    setPlanning(false);
    setPlanMsg(
      error
        ? { text: error, tone: "error" }
        : { text: `Takvime eklendi: ${formatShortDate(date)} 20:00 · 1 saat önce hatırlatılır.`, tone: "success" },
    );
  }

  function cevir() {
    setPlanMsg(null);
    if (spinning || ideas.length < 2) return;
    setWinner(null);
    let pool = wheel;
    if (ideas.length > MAX_SEGMENTS) {
      pool = shuffled(ideas).slice(0, MAX_SEGMENTS);
      setSample(pool);
    }
    const n = pool.length;
    const s = 360 / n;
    const index = randomInt(n);
    // Seçilen dilimin ortası üstteki işaretçiye gelsin (+ 5 tam tur, küçük rastgele kayma)
    const jitter = (randomUnit() - 0.5) * s * 0.6;
    angle.current = spinTarget(angle.current, index, n, jitter);
    setSpinning(true);
    Animated.timing(rotation, {
      toValue: angle.current,
      duration: 3800,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setSpinning(false);
      setWinner(pool[index]);
    });
  }

  async function ekle() {
    const clean = text.trim();
    if (!clean) return;
    setError(null);
    const { error } = await insertRow("ideas", { text: clean, emoji });
    if (error) return setError(error);
    setText("");
    setSample(null);
  }

  async function hazirFikirler() {
    setError(null);
    for (const idea of STARTER_IDEAS) {
      const { error } = await insertRow("ideas", idea);
      if (error) return setError(error);
    }
  }

  async function sil(idea: Idea) {
    if (!(await confirm(`"${idea.text}" fikir havuzundan silinsin mi?`)))
      return;
    const { error } = await deleteRows("ideas", [idea.id]);
    if (error) setError(error);
    setSample(null);
    if (winner?.id === idea.id) setWinner(null);
  }

  const spin = rotation.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
  });
  const r = size / 2;

  return (
    <Screen>
      {!loading && ideas.length === 0 ? (
        <Card>
          <Body>
            Fikir havuzunuz boş. Kendi fikirlerinizi ekleyin ya da hazır
            fikirlerle başlayın.
          </Body>
          <Button title="Hazır fikirlerle başla" onPress={hazirFikirler} />
        </Card>
      ) : null}

      {wheel.length >= 2 ? (
        <View style={{ alignItems: "center", gap: 12 }}>
          <Text style={styles.pointer}>▼</Text>
          <Animated.View
            style={{ width: size, height: size, transform: [{ rotate: spin }] }}
          >
            <Svg width={size} height={size}>
              {wheel.map((idea, i) => {
                const start = i * seg;
                const mid = start + seg / 2;
                return (
                  <G key={idea.id}>
                    <Path
                      d={wedge(r, r, r, start, start + seg)}
                      fill={SEGMENT_COLORS[i % SEGMENT_COLORS.length]}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                    <G transform={`rotate(${mid} ${r} ${r})`}>
                      <SvgText
                        x={r}
                        y={r * 0.28}
                        fontSize={20}
                        textAnchor="middle"
                      >
                        {idea.emoji}
                      </SvgText>
                      {wheel.length <= 8 ? (
                        <SvgText
                          x={r}
                          y={r * 0.42}
                          fontSize={11}
                          fontWeight="600"
                          fill={colors.text}
                          textAnchor="middle"
                        >
                          {shortText(idea.text)}
                        </SvgText>
                      ) : null}
                    </G>
                  </G>
                );
              })}
            </Svg>
          </Animated.View>
          <Button
            title={spinning ? "Dönüyor…" : "🎡 Çevir"}
            onPress={cevir}
            disabled={spinning}
          />
        </View>
      ) : ideas.length === 1 ? (
        <Body muted>Çarkı çevirmek için en az iki fikir ekleyin.</Body>
      ) : null}

      {winner ? (
        <Card>
          <Text style={styles.winner}>
            {winner.emoji} {winner.text}
          </Text>
          <Body muted>Bu akşamın planı belli! 🎉 Randevu gecesi olarak takvime ekleyin:</Body>
          <View style={styles.planRow}>
            <View style={{ flex: 1 }}>
              <Button title="Bu akşam 20:00" variant="secondary" onPress={() => planla(winner, todayISO())} loading={planning} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Cumartesi 20:00" variant="secondary" onPress={() => planla(winner, comingSaturday())} loading={planning} />
            </View>
          </View>
          <Button
            title="📅 Başka bir gün seç"
            variant="link"
            onPress={() =>
              router.push({
                pathname: "/etkinlik",
                params: { title: `${winner.emoji} ${winner.text}`, date: comingSaturday(), time: "20:00" },
              })
            }
          />
          <Message text={planMsg?.text ?? null} tone={planMsg?.tone} />
          <Button
            title="Yaptık! Anı olarak kaydet"
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: "/anilar/duzenle",
                params: { title: winner.text },
              })
            }
          />
        </Card>
      ) : null}

      <Card>
        <Text style={styles.cardTitle}>Fikir havuzu ({ideas.length})</Text>
        <View style={styles.emojiRow}>
          {EMOJIS.map((e) => (
            <Pressable
              key={e}
              onPress={() => setEmoji(e)}
              accessibilityRole="radio"
              accessibilityState={{ selected: e === emoji }}
              style={[styles.emojiChip, e === emoji && styles.emojiChipOn]}
            >
              <Text style={{ fontSize: 18 }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.addRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={ekle}
            placeholder="Yeni fikir… (ör. Bowling)"
            placeholderTextColor={colors.muted}
            maxLength={80}
            style={styles.input}
          />
          <Pressable
            onPress={ekle}
            accessibilityRole="button"
            accessibilityLabel="Fikri ekle"
            style={styles.addBtn}
          >
            <Text style={styles.addBtnText}>+</Text>
          </Pressable>
        </View>
        <Message text={error} />
        <View style={styles.ideaWrap}>
          {ideas.map((idea) => (
            <Pressable
              key={idea.id}
              onLongPress={() => sil(idea)}
              accessibilityHint="Silmek için basılı tutun"
              style={styles.ideaChip}
            >
              <Text style={styles.ideaText}>
                {idea.emoji} {idea.text}
              </Text>
            </Pressable>
          ))}
        </View>
        {ideas.length > 0 ? (
          <Body muted>Silmek için fikre basılı tutun.</Body>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  planRow: { flexDirection: "row", gap: 8 },
  pointer: {
    fontSize: 28,
    color: colors.primary,
    marginBottom: -18,
    zIndex: 1,
  },
  winner: { fontSize: 24, fontWeight: "800", color: colors.text },
  cardTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  emojiRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  emojiChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  emojiChipOn: {
    borderColor: colors.primary,
    borderWidth: 2,
    backgroundColor: colors.primarySoft,
  },
  addRow: { flexDirection: "row", gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  addBtn: {
    width: 46,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnText: { color: colors.primaryText, fontSize: 24, fontWeight: "600" },
  ideaWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  ideaChip: {
    backgroundColor: colors.bg,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  ideaText: { fontSize: 14, color: colors.text },
});
