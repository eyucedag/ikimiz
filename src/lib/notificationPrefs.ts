/*
 * Bildirim tercihleri (profiles.notification_prefs). Anahtar yoksa açık sayılır.
 * Eşten gelen push bildirimlerinde sunucu da aynı anahtarlara ve sessiz saatlere bakar.
 */

export type PrefKey =
  | "kiss"
  | "note"
  | "mood"
  | "event"
  | "task"
  | "letter"
  | "locate"
  | "special"
  | "reminder"
  | "weekly";

export const PREF_LABELS: { key: PrefKey; title: string; hint: string }[] = [
  {
    key: "kiss",
    title: "Jestler",
    hint: "Öpücük, sarılma, özledim, aklımdasın",
  },
  { key: "note", title: "Notlar", hint: "Eşin sana not bıraktığında" },
  { key: "mood", title: "Ruh hâli", hint: "Eşin ruh hâlini paylaştığında" },
  {
    key: "event",
    title: "Yeni planlar",
    hint: "Eşin takvime plan eklediğinde",
  },
  { key: "task", title: "Görevler", hint: "Eşin sana görev verdiğinde" },
  { key: "letter", title: "Mektuplar", hint: "Güvercin mektup getirdiğinde" },
  {
    key: "locate",
    title: "Aşkım nerdesin?",
    hint: "Eşin seni aradığında (konum paylaşımı)",
  },
  {
    key: "reminder",
    title: "Plan hatırlatıcıları",
    hint: "Planlardan önce (15 dk, 1 saat, 1 gün)",
  },
  {
    key: "special",
    title: "Özel günler",
    hint: "Yıl dönümü, 100'lük günler, geri sayımlar",
  },
  { key: "weekly", title: "Haftalık özet", hint: "Her pazar 20:00" },
];

export type Prefs = Record<string, boolean | string>;

export function isOn(prefs: Prefs | null | undefined, key: PrefKey): boolean {
  return prefs?.[key] !== false;
}

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Verilen an (cihaz saatine göre) sessiz saatlerin içinde mi? Gece yarısını aşan aralıkları da destekler. */
export function inQuietHours(
  prefs: Prefs | null | undefined,
  now = new Date(),
): boolean {
  const qs =
    typeof prefs?.quiet_start === "string"
      ? toMinutes(prefs.quiet_start)
      : null;
  const qe =
    typeof prefs?.quiet_end === "string" ? toMinutes(prefs.quiet_end) : null;
  if (qs === null || qe === null || qs === qe) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  return qs < qe ? t >= qs && t < qe : t >= qs || t < qe;
}
