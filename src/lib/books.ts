export type BookStatus = "okunacak" | "okunuyor" | "okundu";

export type Book = {
  id: string;
  couple_id: string;
  created_by: string | null;
  title: string;
  author: string | null;
  note: string | null;
  status: BookStatus;
  created_at: string;
  updated_at: string;
};

export const BOOK_STATUSES: {
  key: BookStatus;
  label: string;
  emoji: string;
}[] = [
  { key: "okunuyor", label: "Okunuyor", emoji: "📖" },
  { key: "okunacak", label: "Okunacak", emoji: "🔖" },
  { key: "okundu", label: "Okundu", emoji: "✅" },
];

/** Bugün kartı: önce okunan kitap, yoksa sıradaki (en eski okunacak), yoksa son eklenen. */
export function featuredBook(books: Book[]): Book | null {
  const reading = books
    .filter((b) => b.status === "okunuyor")
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  if (reading[0]) return reading[0];
  const next = books
    .filter((b) => b.status === "okunacak")
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (next[0]) return next[0];
  return (
    [...books].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ??
    null
  );
}
