import { toISODate } from "@/lib/dates";
import { daysBetween } from "@/lib/recurrence";

/*
 * Ortak bitki (doküman 6): her partner günde bir kez sular. Tek kişi suladığı gün 1 puan,
 * ikisi de suladığında 3 puan (düzenli birlikte sulama büyümeyi hızlandırır). Susuz kalan
 * bitki kademeli solar; yeniden sulanınca toparlanır. Farklı tür seçilirse filizden başlar.
 */

export type PlantKind = "kalp" | "menekse" | "kaktus";

export const PLANT_KINDS: {
  key: PlantKind;
  label: string;
  emoji: string;
  hint: string;
}[] = [
  {
    key: "kalp",
    label: "Kalp kalbe karşı",
    emoji: "💚",
    hint: "Kalp biçimli yaprakları olan sevimli bir sarmaşık",
  },
  {
    key: "menekse",
    label: "Menekşe",
    emoji: "🪻",
    hint: "Mor çiçek açan küçük bir saksı bitkisi",
  },
  {
    key: "kaktus",
    label: "Kaktüs",
    emoji: "🌵",
    hint: "Az suyla yetinen dayanıklı bir dost",
  },
];

export const STAGES = [
  "Filiz",
  "Fide",
  "Genç bitki",
  "Serpilmiş",
  "Çiçek açtı",
] as const;
const THRESHOLDS = [0, 3, 8, 16, 28];

export const WITHER_LABELS = [
  "Canlı",
  "Biraz susamış",
  "Solgun",
  "Çok solgun",
] as const;

export type Watering = { user_id: string; water_date: string };

export type Plant = {
  id: string;
  couple_id: string;
  kind: PlantKind;
  active: boolean;
  created_at: string;
};

export type PlantState = {
  stage: number;
  stageName: string;
  points: number;
  /** Sonraki aşamaya kalan puan (son aşamada null). */
  toNext: number | null;
  /** Bu aşamadaki ilerleme 0…1 (son aşamada 1). */
  stageProgress: number;
  /** 0 canlı … 3 çok solgun */
  wither: number;
  witherName: string;
  todayCount: number;
  wateredByMe: boolean;
  lastWatered: string | null;
};

export function plantState(
  waterings: Watering[],
  plantCreatedAt: string,
  me: string,
  today: string,
): PlantState {
  const byDay = new Map<string, Set<string>>();
  for (const w of waterings) {
    if (!byDay.has(w.water_date)) byDay.set(w.water_date, new Set());
    byDay.get(w.water_date)!.add(w.user_id);
  }
  let points = 0;
  for (const users of byDay.values()) points += users.size >= 2 ? 3 : 1;

  let stage = 0;
  for (let i = THRESHOLDS.length - 1; i >= 0; i--) {
    if (points >= THRESHOLDS[i]) {
      stage = i;
      break;
    }
  }
  const toNext =
    stage < THRESHOLDS.length - 1 ? THRESHOLDS[stage + 1] - points : null;
  const stageProgress =
    toNext === null
      ? 1
      : (points - THRESHOLDS[stage]) /
        (THRESHOLDS[stage + 1] - THRESHOLDS[stage]);

  const days = [...byDay.keys()].sort();
  const lastWatered = days.length ? days[days.length - 1] : null;
  const since = daysBetween(
    lastWatered ?? toISODate(new Date(plantCreatedAt)),
    today,
  );
  const wither = since <= 1 ? 0 : since <= 3 ? 1 : since <= 6 ? 2 : 3;

  const todayUsers = byDay.get(today) ?? new Set<string>();
  return {
    stage,
    stageName: STAGES[stage],
    points,
    toNext,
    stageProgress,
    wither,
    witherName: WITHER_LABELS[wither],
    todayCount: todayUsers.size,
    wateredByMe: todayUsers.has(me),
    lastWatered,
  };
}

/** Yaprak rengi: canlı yeşilden solgun kahveye. */
export function leafColor(wither: number): string {
  return ["#3E9B5B", "#7FA34A", "#A99A4A", "#9B7B4F"][
    Math.max(0, Math.min(3, wither))
  ];
}
