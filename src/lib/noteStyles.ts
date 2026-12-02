// Partnerinden Not: isteğe bağlı arka planlar ve emojiler (veritabanındaki anahtarlarla aynı)
export const NOTE_MAX = 140;

export const NOTE_BACKGROUNDS: { key: string; label: string; color: string }[] =
  [
    { key: "gul", label: "Gül", color: "#F9DCE6" },
    { key: "lavanta", label: "Lavanta", color: "#E7E1F8" },
    { key: "nane", label: "Nane", color: "#D9F2E6" },
    { key: "gok", label: "Gök", color: "#DCEBFB" },
    { key: "seftali", label: "Şeftali", color: "#FDE3D3" },
    { key: "krem", label: "Krem", color: "#FBF3DC" },
  ];

export const NOTE_EMOJIS = ["❤️", "😘", "☕", "🌸", "🌙", "✨", "🥰", "🍀"];

export function noteBackground(
  key: string | null | undefined,
): string | undefined {
  return NOTE_BACKGROUNDS.find((b) => b.key === key)?.color;
}
