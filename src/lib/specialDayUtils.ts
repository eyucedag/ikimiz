import { addDays, fromISODate } from "@/lib/dates";
import { daysBetween, nextOccurrence } from "@/lib/recurrence";

export type SpecialKind = "birthday" | "anniversary" | "other";

export type SpecialDay = {
  id: string;
  couple_id: string;
  created_by: string | null;
  title: string;
  day: string;
  kind: SpecialKind;
  note: string | null;
  created_at: string;
  updated_at: string;
};

export const SPECIAL_KINDS: {
  key: SpecialKind;
  label: string;
  emoji: string;
  hint: string;
}[] = [
  {
    key: "birthday",
    label: "Doğum günü",
    emoji: "🎂",
    hint: "Her yıl tekrar eder",
  },
  {
    key: "anniversary",
    label: "Yıl dönümü",
    emoji: "💍",
    hint: "Her yıl tekrar eder",
  },
  {
    key: "other",
    label: "Diğer",
    emoji: "⭐",
    hint: "Seçilen tarihte bir kez",
  },
];

export function kindInfo(kind: string) {
  return SPECIAL_KINDS.find((k) => k.key === kind) ?? SPECIAL_KINDS[2];
}

/** Bir sonraki tarih (doğum günü/yıl dönümü her yıl; 29 Şubat → 28 Şubat kuralı dahil). */
export function nextSpecial(
  d: Pick<SpecialDay, "day" | "kind">,
  today: string,
): string | null {
  return nextOccurrence(
    { event_date: d.day, repeat: d.kind === "other" ? "none" : "yearly" },
    today,
  );
}

/** Doğum günü için kaçıncı yaş / yıl dönümü için kaçıncı yıl. */
export function ordinalOn(
  d: Pick<SpecialDay, "day" | "kind">,
  on: string,
): number | null {
  if (d.kind === "other") return null;
  const n = fromISODate(on).getFullYear() - fromISODate(d.day).getFullYear();
  return n > 0 ? n : null;
}

/** [today, today+days] aralığındaki gerçekleşmeler. */
export function specialsInRange(
  list: SpecialDay[],
  today: string,
  days: number,
) {
  const end = addDays(today, days);
  return list
    .map((d) => ({ d, date: nextSpecial(d, today) }))
    .filter(
      (x): x is { d: SpecialDay; date: string } =>
        Boolean(x.date) && x.date! <= end,
    )
    .map((x) => ({ ...x, daysLeft: daysBetween(today, x.date) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}
