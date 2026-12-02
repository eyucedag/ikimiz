/* Ortak harcamalar: bakiye ve özet hesapları (birim testli). */

export const EXPENSE_CATEGORIES: { key: string; title: string; icon: string }[] = [
  { key: "market", title: "Market", icon: "🛒" },
  { key: "fatura", title: "Fatura", icon: "💡" },
  { key: "kira", title: "Kira", icon: "🏠" },
  { key: "yemek", title: "Yemek", icon: "🍽️" },
  { key: "ulasim", title: "Ulaşım", icon: "🚗" },
  { key: "eglence", title: "Eğlence", icon: "🎬" },
  { key: "tatil", title: "Tatil", icon: "✈️" },
  { key: "hediye", title: "Hediye", icon: "🎁" },
  { key: "saglik", title: "Sağlık", icon: "💊" },
  { key: "ev", title: "Ev", icon: "🛋️" },
  { key: "diger", title: "Diğer", icon: "💸" },
];

export function expenseCategory(key: string) {
  return EXPENSE_CATEGORIES.find((c) => c.key === key) ?? EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

type Row = { kind: "harcama" | "odeme"; paid_by: string; amount: number | string; payer_share: number | string; spent_on: string; category: string };

const cents = (v: number | string) => Math.round(Number(v) * 100);

/**
 * Benim açımdan bakiye (kuruş): pozitifse eşim bana borçlu, negatifse ben eşime borçluyum.
 * Her harcamada ödeyen olmayan kişi, ödeyenin payı dışındaki kısmı ödeyene borçlanır.
 * Hesaplaşma ödemesi (payer_share 0): ödeyenin borcunu düşürür.
 */
export function balanceCents(rows: Row[], me: string): number {
  let b = 0;
  for (const r of rows) {
    const otherPart = Math.round((cents(r.amount) * (100 - Number(r.payer_share))) / 100);
    b += r.paid_by === me ? otherPart : -otherPart;
  }
  return b;
}

/** Bir dönemin (ör. ay) harcama özeti; hesaplaşma ödemeleri sayılmaz. */
export function summarize(rows: Row[], me: string) {
  const spending = rows.filter((r) => r.kind === "harcama");
  const total = spending.reduce((s, r) => s + cents(r.amount), 0);
  const byMe = spending.filter((r) => r.paid_by === me).reduce((s, r) => s + cents(r.amount), 0);
  const byCategory = new Map<string, number>();
  for (const r of spending) byCategory.set(r.category, (byCategory.get(r.category) ?? 0) + cents(r.amount));
  const categories = [...byCategory.entries()].map(([key, c]) => ({ key, cents: c })).sort((a, b) => b.cents - a.cents);
  return { totalCents: total, byMeCents: byMe, byPartnerCents: total - byMe, categories };
}

/** 125050 → "1.250,50 TL", 50000 → "500 TL" */
export function formatCents(c: number): string {
  const v = Math.abs(c) / 100;
  const hasCents = Math.abs(c) % 100 !== 0;
  return `${c < 0 ? "-" : ""}${v.toLocaleString("tr-TR", { minimumFractionDigits: hasCents ? 2 : 0, maximumFractionDigits: 2 })} TL`;
}

/** "2026-12" → "Aralık 2026" */
export function monthKey(iso: string) {
  return iso.slice(0, 7);
}

/** Paylaşım seçenekleri: ödeyenin payı (%) */
export const SPLITS: { key: string; title: string; share: number }[] = [
  { key: "esit", title: "Yarı yarıya", share: 50 },
  { key: "odeyen", title: "Hepsi ödeyenin", share: 100 },
  { key: "diger", title: "Hepsi diğerinin", share: 0 },
];
