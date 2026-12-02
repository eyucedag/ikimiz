import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { Text } from "@/components/Text";
import { leafColor, type PlantKind } from "@/lib/plant";
import { SKY, type TimeOfDay } from "@/lib/scene";

/*
 * Bugün ekranının kompakt yatay manzarası (doküman 4): gökyüzü saate göre değişir,
 * önde raf, bitki ve kitaplar. Bitkiye, kitaplara ve güvercine dokunulabilir.
 */

export type PigeonState =
  | { mode: "none" }
  | { mode: "flying"; progress: number; incoming: boolean }
  | { mode: "perched" };

type Props = {
  width: number;
  time: TimeOfDay;
  plant: { kind: PlantKind; stage: number; wither: number } | null;
  bookCount: number;
  pigeon: PigeonState;
  onPlant: () => void;
  onBooks: () => void;
  onPigeon: () => void;
  plantLabel: string;
};

const HEIGHT = 176;
const SHELF_Y = HEIGHT - 30;
const BOOK_COLORS = [
  "#0E6B6B",
  "#9B1B30",
  "#B8962E",
  "#2F6FDB",
  "#5B2A86",
  "#C2571B",
  "#2E6B3F",
];
const STARS = [
  [0.08, 0.12],
  [0.18, 0.3],
  [0.27, 0.08],
  [0.36, 0.22],
  [0.45, 0.1],
  [0.55, 0.28],
  [0.63, 0.06],
  [0.72, 0.18],
  [0.9, 0.08],
  [0.94, 0.32],
  [0.5, 0.4],
  [0.14, 0.45],
];

export function HomeScene({
  width,
  time,
  plant,
  bookCount,
  pigeon,
  onPlant,
  onBooks,
  onPigeon,
  plantLabel,
}: Props) {
  const sky = SKY[time];
  const w = width;
  const night = time === "gece";

  // Raf bölgeleri: bitki solda, kitaplar sağda (dallar kitaplara uzanmaz)
  const plantX = w * 0.17;
  const booksStart = w * 0.6;
  const booksEnd = w * 0.9;
  const shown = Math.max(3, Math.min(7, bookCount));
  const bookW = Math.min(16, (booksEnd - booksStart) / shown - 3);

  return (
    <View style={[styles.wrap, { width: w, height: HEIGHT }]}>
      <Svg width={w} height={HEIGHT}>
        <Defs>
          <LinearGradient id={`gokyuzu-${time}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.top} />
            <Stop offset="1" stopColor={sky.bottom} />
          </LinearGradient>
        </Defs>
        <Rect
          x={0}
          y={0}
          width={w}
          height={HEIGHT}
          fill={`url(#gokyuzu-${time})`}
        />

        {night
          ? STARS.map(([x, y], i) => (
              <Circle
                key={i}
                cx={x * w}
                cy={y * HEIGHT}
                r={i % 3 === 0 ? 1.6 : 1}
                fill="#FFFFFF"
                opacity={0.85}
              />
            ))
          : null}

        {/* Güneş / ay */}
        {night ? (
          // Hilal: iki yaydan oluşan şekil (arkadaki gökyüzü renginden bağımsız)
          <Path
            d={`M ${w * 0.8 + 4} ${19} A 15 15 0 1 0 ${w * 0.8 + 4} ${49} A 20 20 0 0 1 ${w * 0.8 + 4} ${19} Z`}
            fill={sky.light}
          />
        ) : (
          <Circle
            cx={w * 0.8}
            cy={time === "aksam" ? 70 : 36}
            r={16}
            fill={sky.light}
            opacity={0.95}
          />
        )}

        {/* Bulutlar */}
        {time === "gunduz" || time === "sabah" ? (
          <G opacity={0.85}>
            <Ellipse cx={w * 0.3} cy={30} rx={26} ry={9} fill="#FFFFFF" />
            <Ellipse cx={w * 0.34} cy={24} rx={16} ry={9} fill="#FFFFFF" />
            <Ellipse cx={w * 0.58} cy={48} rx={20} ry={7} fill="#FFFFFF" />
          </G>
        ) : null}

        {/* Tepeler */}
        <Path
          d={`M0 ${HEIGHT * 0.62} Q ${w * 0.2} ${HEIGHT * 0.48} ${w * 0.42} ${HEIGHT * 0.6} T ${w * 0.85} ${HEIGHT * 0.55} T ${w} ${HEIGHT * 0.6} V ${HEIGHT} H 0 Z`}
          fill={sky.hillFar}
        />
        <Path
          d={`M0 ${HEIGHT * 0.74} Q ${w * 0.25} ${HEIGHT * 0.64} ${w * 0.5} ${HEIGHT * 0.73} T ${w} ${HEIGHT * 0.7} V ${HEIGHT} H 0 Z`}
          fill={sky.hillNear}
        />

        {/* Raf */}
        <Rect
          x={w * 0.04}
          y={SHELF_Y}
          width={w * 0.92}
          height={9}
          rx={2}
          fill="#8B5E3C"
        />
        <Rect
          x={w * 0.04}
          y={SHELF_Y + 9}
          width={w * 0.92}
          height={3}
          fill="#6E4A2F"
        />
        <Rect
          x={w * 0.12}
          y={SHELF_Y + 12}
          width={6}
          height={14}
          fill="#6E4A2F"
        />
        <Rect
          x={w * 0.84}
          y={SHELF_Y + 12}
          width={6}
          height={14}
          fill="#6E4A2F"
        />

        {/* Kitaplar */}
        <G opacity={bookCount ? 1 : 0.35}>
          {Array.from({ length: shown }).map((_, i) => {
            const h = 30 + ((i * 7) % 4) * 5;
            const x = booksStart + i * (bookW + 3);
            const lean = i === shown - 1 && shown < 7;
            return (
              <G
                key={i}
                transform={
                  lean ? `rotate(12 ${x + bookW} ${SHELF_Y})` : undefined
                }
              >
                <Rect
                  x={x}
                  y={SHELF_Y - h}
                  width={bookW}
                  height={h}
                  rx={1.5}
                  fill={BOOK_COLORS[i % BOOK_COLORS.length]}
                />
                <Rect
                  x={x + 2}
                  y={SHELF_Y - h + 5}
                  width={bookW - 4}
                  height={2}
                  fill="#FFFFFF"
                  opacity={0.6}
                />
              </G>
            );
          })}
        </G>

        {/* Bitki */}
        <PlantDrawing x={plantX} baseY={SHELF_Y} plant={plant} />

        {/* Rafta bekleyen güvercin (mektup ulaştı) */}
        {pigeon.mode === "perched" ? (
          <PigeonShape x={w * 0.44} y={SHELF_Y - 18} withLetter />
        ) : null}
      </Svg>

      {/* Uçan güvercin (mektup yolda) */}
      {pigeon.mode === "flying" ? (
        <FlyingPigeon
          width={w}
          progress={pigeon.progress}
          incoming={pigeon.incoming}
        />
      ) : null}

      {/* Dokunma alanları */}
      <Pressable
        onPress={onPlant}
        accessibilityRole="button"
        accessibilityLabel={plantLabel}
        style={[
          styles.hit,
          { left: plantX - 40, top: SHELF_Y - 80, width: 80, height: 86 },
        ]}
      />
      <Pressable
        onPress={onBooks}
        accessibilityRole="button"
        accessibilityLabel={`Kitaplar: okuma listesinde ${bookCount} kitap`}
        style={[
          styles.hit,
          {
            left: booksStart - 6,
            top: SHELF_Y - 52,
            width: booksEnd - booksStart + 12,
            height: 56,
          },
        ]}
      />
      {pigeon.mode !== "none" ? (
        <Pressable
          onPress={onPigeon}
          accessibilityRole="button"
          accessibilityLabel={
            pigeon.mode === "perched"
              ? "Güvercin mektup getirdi, aç"
              : "Güvercin yolda; mektuplar"
          }
          style={[
            styles.hit,
            pigeon.mode === "perched"
              ? {
                  left: w * 0.44 - 30,
                  top: SHELF_Y - 50,
                  width: 60,
                  height: 56,
                }
              : { left: 0, top: 0, width: w, height: 70 },
          ]}
        />
      ) : null}
      {pigeon.mode === "perched" ? (
        <View
          style={[styles.badge, { left: w * 0.44 + 10, top: SHELF_Y - 62 }]}
          pointerEvents="none"
        >
          <Text style={styles.badgeText}>✉️</Text>
        </View>
      ) : null}
    </View>
  );
}

function heart(cx: number, cy: number, s: number) {
  return `M ${cx} ${cy + s * 0.9} C ${cx - s * 1.4} ${cy - s * 0.1} ${cx - s * 0.6} ${cy - s * 1.1} ${cx} ${cy - s * 0.35} C ${cx + s * 0.6} ${cy - s * 1.1} ${cx + s * 1.4} ${cy - s * 0.1} ${cx} ${cy + s * 0.9} Z`;
}

function PlantDrawing({
  x,
  baseY,
  plant,
}: {
  x: number;
  baseY: number;
  plant: Props["plant"];
}) {
  const potTop = baseY - 22;
  const pot = (
    <G>
      <Path
        d={`M ${x - 15} ${potTop} L ${x + 15} ${potTop} L ${x + 11} ${baseY} L ${x - 11} ${baseY} Z`}
        fill="#C8693F"
      />
      <Rect
        x={x - 17}
        y={potTop - 4}
        width={34}
        height={6}
        rx={2}
        fill="#B35B34"
      />
    </G>
  );
  if (!plant) {
    // Henüz seçilmemiş: toprak ve "?" yerine küçük bir tohum
    return (
      <G>
        {pot}
        <Ellipse cx={x} cy={potTop - 2} rx={12} ry={3} fill="#5A3D2B" />
        <Ellipse cx={x} cy={potTop - 6} rx={3} ry={4} fill="#A7C957" />
      </G>
    );
  }
  const color = leafColor(plant.wither);
  const droop = plant.wither * 9;
  const top = potTop - 4;
  const stage = plant.stage;

  if (plant.kind === "kaktus") {
    const h = 16 + stage * 7;
    return (
      <G>
        {pot}
        <G transform={`rotate(${plant.wither * 3} ${x} ${top})`}>
          <Rect
            x={x - 7}
            y={top - h}
            width={14}
            height={h}
            rx={7}
            fill={color}
          />
          {stage >= 2 ? (
            <Path
              d={`M ${x - 7} ${top - h * 0.45} h -7 v -${8 + stage * 2} a 3.5 3.5 0 0 1 7 0 v ${4 + stage}`}
              fill="none"
              stroke={color}
              strokeWidth={6}
              strokeLinecap="round"
            />
          ) : null}
          {stage >= 3 ? (
            <Path
              d={`M ${x + 7} ${top - h * 0.6} h 7 v -${6 + stage * 2}`}
              fill="none"
              stroke={color}
              strokeWidth={6}
              strokeLinecap="round"
            />
          ) : null}
          {stage >= 4 && plant.wither < 2 ? (
            <Circle cx={x} cy={top - h - 2} r={4.5} fill="#E86A92" />
          ) : null}
        </G>
      </G>
    );
  }

  if (plant.kind === "menekse") {
    const leaves = 3 + stage * 2;
    return (
      <G>
        {pot}
        {Array.from({ length: leaves }).map((_, i) => {
          const a = -80 + (160 / Math.max(1, leaves - 1)) * i;
          const len = 10 + stage * 2.2;
          return (
            <G
              key={i}
              transform={`rotate(${a + (a > 0 ? droop : -droop)} ${x} ${top})`}
            >
              <Ellipse
                cx={x}
                cy={top - len / 2}
                rx={4.5}
                ry={len / 2}
                fill={color}
              />
            </G>
          );
        })}
        {stage >= 3 && plant.wither < 2
          ? Array.from({ length: stage - 2 }).map((_, i) => {
              const fx = x + (i === 0 ? -5 : 6);
              const fy = top - 14 - stage * 3 + i * 3;
              return (
                <G key={i}>
                  {[0, 72, 144, 216, 288].map((r) => (
                    <Ellipse
                      key={r}
                      cx={fx}
                      cy={fy - 3.5}
                      rx={2.4}
                      ry={3.5}
                      fill="#8E5BC7"
                      transform={`rotate(${r} ${fx} ${fy})`}
                    />
                  ))}
                  <Circle cx={fx} cy={fy} r={1.6} fill="#F6D04D" />
                </G>
              );
            })
          : null}
      </G>
    );
  }

  // Kalp kalbe karşı: kıvrımlı sap ve kalp yapraklar
  const h = 14 + stage * 10;
  const leaves = 2 + stage * 2;
  return (
    <G>
      {pot}
      <G transform={`rotate(${-plant.wither * 4} ${x} ${top})`}>
        <Path
          d={`M ${x} ${top} C ${x - 6} ${top - h * 0.35} ${x + 6} ${top - h * 0.65} ${x} ${top - h}`}
          stroke="#4E7F3A"
          strokeWidth={2}
          fill="none"
        />
        {Array.from({ length: leaves }).map((_, i) => {
          const t = (i + 1) / (leaves + 1);
          const side = i % 2 === 0 ? -1 : 1;
          const lx = x + side * (6 + (i % 3));
          const ly = top - h * t;
          return (
            <G key={i} transform={`rotate(${side * (25 + droop)} ${lx} ${ly})`}>
              <Path d={heart(lx, ly, 4.2 + stage * 0.35)} fill={color} />
            </G>
          );
        })}
        {stage >= 4 && plant.wither < 2 ? (
          <Path d={heart(x, top - h - 4, 5)} fill="#E86A92" />
        ) : null}
      </G>
    </G>
  );
}

function PigeonShape({
  x,
  y,
  withLetter,
  flap = 0,
}: {
  x: number;
  y: number;
  withLetter?: boolean;
  flap?: number;
}) {
  return (
    <G>
      <Ellipse cx={x} cy={y} rx={11} ry={7} fill="#B9C2CF" />
      <Path
        d={`M ${x - 10} ${y} L ${x - 18} ${y - 3} L ${x - 16} ${y + 3} Z`}
        fill="#8E98A8"
      />
      <Path
        d={`M ${x - 4} ${y - 2} Q ${x + 2} ${y - 12 - flap} ${x + 6} ${y - 1} Z`}
        fill="#9AA5B6"
      />
      <Circle cx={x + 10} cy={y - 5} r={4.5} fill="#A3ADBD" />
      <Circle cx={x + 11.5} cy={y - 6} r={1} fill="#14213D" />
      <Path d={`M ${x + 14} ${y - 5} l 4 1 l -4 1 Z`} fill="#E0A23B" />
      {withLetter ? (
        <Rect
          x={x + 13}
          y={y - 3}
          width={8}
          height={6}
          rx={1}
          fill="#FFFFFF"
          stroke="#B9C2CF"
          strokeWidth={0.8}
        />
      ) : null}
    </G>
  );
}

function FlyingPigeon({
  width,
  progress,
  incoming,
}: {
  width: number;
  progress: number;
  incoming: boolean;
}) {
  const [bob] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bob, {
          toValue: 0,
          duration: 600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob]);
  // Gelen mektup soldan sağa, giden sağdan sola
  const p = Math.max(0.05, Math.min(0.95, progress));
  const x = (incoming ? p : 1 - p) * (width - 40);
  const translateY = bob.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -6],
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.flying,
        { left: x, transform: [{ translateY }, { scaleX: incoming ? 1 : -1 }] },
      ]}
    >
      <Svg width={40} height={30}>
        <PigeonShape x={18} y={18} withLetter flap={4} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: 18, overflow: "hidden" },
  hit: { position: "absolute" },
  flying: { position: "absolute", top: 34 },
  badge: {
    position: "absolute",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeText: { fontSize: 12 },
});
