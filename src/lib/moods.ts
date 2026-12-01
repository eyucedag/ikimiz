export type MoodKey =
  | "harika"
  | "mutlu"
  | "sakin"
  | "yorgun"
  | "uzgun"
  | "stresli"
  | "hasta"
  | "ozledim";

export const MOODS: { key: MoodKey; emoji: string; label: string }[] = [
  { key: "harika", emoji: "🤩", label: "Harika" },
  { key: "mutlu", emoji: "😊", label: "Mutlu" },
  { key: "sakin", emoji: "😌", label: "Sakin" },
  { key: "yorgun", emoji: "😴", label: "Yorgun" },
  { key: "uzgun", emoji: "😢", label: "Üzgün" },
  { key: "stresli", emoji: "😣", label: "Stresli" },
  { key: "hasta", emoji: "🤒", label: "Hasta" },
  { key: "ozledim", emoji: "🥺", label: "Özledim" },
];

export function moodInfo(key: string) {
  return MOODS.find((m) => m.key === key) ?? { key, emoji: "🙂", label: key };
}
