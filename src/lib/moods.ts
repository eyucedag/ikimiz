// Dokümandaki 9 duygu (Ruh Halim, 5.17)
export type MoodKey =
  | "harika"
  | "iyi"
  | "idare"
  | "keyifsiz"
  | "zorlaniyorum"
  | "yorgun"
  | "enerjik"
  | "kizgin"
  | "sikilmis";

export const MOODS: { key: MoodKey; emoji: string; label: string }[] = [
  { key: "harika", emoji: "🤩", label: "Harika" },
  { key: "iyi", emoji: "😊", label: "İyi" },
  { key: "idare", emoji: "😐", label: "İdare eder" },
  { key: "keyifsiz", emoji: "😔", label: "Keyifsiz" },
  { key: "zorlaniyorum", emoji: "😣", label: "Zorlanıyorum" },
  { key: "yorgun", emoji: "😴", label: "Yorgunum" },
  { key: "enerjik", emoji: "💪", label: "Enerjik" },
  { key: "kizgin", emoji: "😡", label: "Kızgın" },
  { key: "sikilmis", emoji: "😒", label: "Sıkılmış" },
];

export const MOOD_NOTE_MAX = 280;

export function moodInfo(key: string) {
  return MOODS.find((m) => m.key === key) ?? { key, emoji: "🙂", label: key };
}
