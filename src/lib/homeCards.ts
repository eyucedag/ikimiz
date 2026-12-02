/*
 * Bugün kartları: kullanıcıya özel göster/gizle ve sıra (profiles.home_cards).
 * Bir kişinin tercihi diğerinin ekranını etkilemez.
 */

export const HOME_CARDS: { key: string; title: string; icon: string }[] = [
  { key: "yaklasanlar", title: "Yaklaşanlar", icon: "📅" },
  { key: "not", title: "Partnerinden Not", icon: "💌" },
  { key: "ruh", title: "Ruh Halim", icon: "🙂" },
  { key: "listeler", title: "Listeler", icon: "🛒" },
  { key: "soru", title: "Günün Sorusu", icon: "💬" },
  { key: "harcama", title: "Ortak harcamalar", icon: "💸" },
  { key: "sarki", title: "Günün Şarkısı", icon: "🎵" },
  { key: "kitaplar", title: "Kitaplar", icon: "📚" },
  { key: "galeri", title: "Galeri", icon: "🖼️" },
  { key: "geri-sayim", title: "Geri sayımlar", icon: "⏳" },
  { key: "haftalik", title: "Haftalık özet", icon: "💞" },
  { key: "gorevler", title: "Görevlerin", icon: "☑️" },
  { key: "gecen-yil", title: "Geçen yıl bugün", icon: "📸" },
  { key: "adimlar", title: "Birlikte adımlar", icon: "👣" },
  { key: "diger", title: "Diğer kategoriler", icon: "🧩" },
];

export type HomeCardPrefs = { order?: string[]; hidden?: string[] };

/** Kayıtlı sıraya göre tüm kartlar (yeni eklenen kartlar sona), gizli olanlar işaretli. */
export function resolveCards(prefs: HomeCardPrefs | null | undefined) {
  const known = HOME_CARDS.map((c) => c.key);
  const order = [
    ...(prefs?.order ?? []).filter((k) => known.includes(k)),
    ...known.filter((k) => !(prefs?.order ?? []).includes(k)),
  ];
  const hidden = new Set(prefs?.hidden ?? []);
  return order.map((key) => ({
    ...HOME_CARDS.find((c) => c.key === key)!,
    visible: !hidden.has(key),
  }));
}

export function moveCard(
  order: string[],
  key: string,
  delta: -1 | 1,
): string[] {
  const i = order.indexOf(key);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= order.length) return order;
  const next = [...order];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
