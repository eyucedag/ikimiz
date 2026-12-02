import type { Href } from "expo-router";

/*
 * Kategoriler: ad, ikon ve kimlik rengi (dokümandaki renkler). Bugün kartı ile
 * kategori ekranı aynı rengi kullanır; renk ayırt edilemese de ad ve ikon yeterlidir.
 */

export type Category = {
  key: string;
  title: string;
  icon: string;
  color: string;
  /** Yoksa "yakında" olarak gösterilir. */
  href?: Href;
  /** Eşleşmeden kullanılamaz. */
  needsPartner?: boolean;
  /** Aramada eşleşen ek sözcükler. */
  keywords?: string;
};

export const CATEGORIES: Category[] = [
  {
    key: "takvim",
    title: "Takvim",
    icon: "📅",
    color: "#2F6FDB",
    href: "/takvim",
    needsPartner: true,
    keywords: "plan etkinlik",
  },
  {
    key: "ozel-gunler",
    title: "Özel Günler",
    icon: "🎂",
    color: "#9B1B30",
    href: "/ozel-gunler",
    needsPartner: true,
    keywords: "doğum günü yıl dönümü",
  },
  {
    key: "listeler",
    title: "Listeler",
    icon: "🛒",
    color: "#2E6B3F",
    href: "/listeler",
    needsPartner: true,
    keywords: "alışveriş market görev",
  },
  {
    key: "gorevler",
    title: "Görevler",
    icon: "☑️",
    color: "#C2571B",
    href: "/gorevler",
    needsPartner: true,
    keywords: "yapılacak",
  },
  {
    key: "kitaplar",
    title: "Kitaplar",
    icon: "📚",
    color: "#8B5E3C",
    href: "/kitaplar",
    needsPartner: true,
    keywords: "okuma raf",
  },
  {
    key: "not-defteri",
    title: "Not Defteri",
    icon: "📒",
    color: "#B8962E",
    href: "/not-defteri",
    needsPartner: true,
    keywords: "uzun not tarif",
  },
  {
    key: "dokumanlar",
    title: "Dokümanlar",
    icon: "📎",
    color: "#4A5A70",
    href: "/dokumanlar",
    needsPartner: true,
    keywords: "dosya bağlantı pdf",
  },
  {
    key: "galeri",
    title: "Galeri",
    icon: "🖼️",
    color: "#5B2A86",
    href: "/anilar",
    needsPartner: true,
    keywords: "fotoğraf anı",
  },
  {
    key: "sesli-anilar",
    title: "Sesli Anılar",
    icon: "🎙️",
    color: "#7A3E9D",
    href: "/sesli-anilar",
    needsPartner: true,
    keywords: "ses kayıt",
  },
  {
    key: "not",
    title: "Partnerinden Not",
    icon: "💌",
    color: "#D46A8C",
    href: "/notlar",
    needsPartner: true,
    keywords: "mesaj",
  },
  {
    key: "mektup",
    title: "Güvercinli Mektup",
    icon: "🕊️",
    color: "#3D7EA6",
    href: "/mektup",
    needsPartner: true,
    keywords: "mektup güvercin",
  },
  {
    key: "sarki",
    title: "Günün Şarkısı",
    icon: "🎵",
    color: "#1F8A70",
    href: "/sarki",
    needsPartner: true,
    keywords: "müzik",
  },
  {
    key: "hediye",
    title: "Hediye Radarı",
    icon: "🎁",
    color: "#C0392B",
    href: "/hediye",
    needsPartner: true,
    keywords: "hediye fikir",
  },
  {
    key: "bilgiler",
    title: "Bilinmesi Gerekenler",
    icon: "📌",
    color: "#6B7A8F",
    href: "/bilgiler",
    needsPartner: true,
    keywords: "bilgi numara alerji",
  },
  {
    key: "yerler",
    title: "Gezdiğimiz Yerler",
    icon: "🗺️",
    color: "#2E86AB",
    href: "/yerler",
    needsPartner: true,
    keywords: "harita seyahat",
  },
  {
    key: "adimlar",
    title: "Birlikte Atılan Adımlar",
    icon: "👣",
    color: "#5D8A3A",
    href: "/adimlar",
    needsPartner: true,
    keywords: "adım yürüyüş",
  },
  {
    key: "ruh-halim",
    title: "Ruh Halim",
    icon: "🙂",
    color: "#9C8ADE",
    href: "/ruh-halim",
    needsPartner: true,
    keywords: "duygu",
  },
  // Dokümana ek (çelişmeyen) kategoriler
  {
    key: "ilklerimiz",
    title: "İlklerimiz",
    icon: "🌟",
    color: "#B07D12",
    href: "/ilklerimiz",
    needsPartner: true,
    keywords: "ilk anı",
  },
  {
    key: "jestler",
    title: "Jestler",
    icon: "💋",
    color: "#C2185B",
    href: "/jestler",
    needsPartner: true,
    keywords: "öpücük sarılma özledim",
  },
  {
    key: "bitki",
    title: "Ortak Bitki",
    icon: "🪴",
    color: "#3E9B5B",
    href: "/bitki",
    needsPartner: true,
    keywords: "sulama çiçek",
  },
  {
    key: "nerdesin",
    title: "Aşkım nerdesin?",
    icon: "📍",
    color: "#2F6FDB",
    href: "/nerdesin",
    needsPartner: true,
    keywords: "konum yön mesafe",
  },
  {
    key: "ne-yapsak",
    title: "Ne yapsak?",
    icon: "🎡",
    color: "#0E6B6B",
    href: "/ne-yapsak",
    needsPartner: true,
    keywords: "çark fikir randevu gecesi plan",
  },
  {
    key: "soru",
    title: "Günün Sorusu",
    icon: "💬",
    color: "#2B4C7E",
    href: "/soru",
    needsPartner: true,
    keywords: "soru cevap sohbet",
  },
  {
    key: "harcamalar",
    title: "Ortak Harcamalar",
    icon: "💸",
    color: "#C2571B",
    href: "/harcamalar",
    needsPartner: true,
    keywords: "para borç hesap bütçe masraf",
  },
  {
    key: "yilimiz",
    title: "Yılımız",
    icon: "🎉",
    color: "#5B2A86",
    href: "/yilimiz",
    needsPartner: true,
    keywords: "özet yıl dönümü istatistik",
  },
];

export function category(key: string): Category {
  return CATEGORIES.find((c) => c.key === key)!;
}

/** Türkçe büyük/küçük harf ve aksan duyarsız arama. */
export function matchesSearch(c: Category, query: string): boolean {
  const norm = (s: string) =>
    s
      .toLocaleLowerCase("tr-TR")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ı/g, "i");
  const q = norm(query.trim());
  return !q || norm(`${c.title} ${c.keywords ?? ""}`).includes(q);
}
