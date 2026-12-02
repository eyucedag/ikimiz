// Tarihler veritabanında 'YYYY-AA-GG' (date) ve 'SS:DD[:ss]' (time) olarak tutulur;
// cihazın yerel saatine göre yorumlanır.

export const MONTHS = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];
export const WEEKDAYS_SHORT = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const WEEKDAYS = [
  "Pazar",
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
];

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** "1 Aralık Salı" */
export function formatLongDate(iso: string): string {
  const d = fromISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${WEEKDAYS[d.getDay()]}`;
}

/** '09:30:00' → '09:30' */
export function formatTime(t: string | null): string {
  return t ? t.slice(0, 5) : "";
}

/** Kullanıcı girdisini 'SS:DD' biçimine çevirir; '9' → '09:00', '930' → '09:30'. Geçersizse null. */
export function parseTimeInput(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (!digits) return null;
  let h: number;
  let m: number;
  if (digits.length <= 2) {
    h = Number(digits);
    m = 0;
  } else if (digits.length <= 4) {
    h = Number(digits.slice(0, digits.length - 2));
    m = Number(digits.slice(-2));
  } else return null;
  if (h > 23 || m > 59) return null;
  return `${pad(h)}:${pad(m)}`;
}

/** Ay görünümü için Pazartesi'den başlayan 6x7'lik gün ızgarası (null = boş hücre). */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Pazartesi = 0
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(offset).fill(null);
  for (let d = 1; d <= days; d++)
    cells.push(toISODate(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

/** "az önce", "5 dk önce", "3 sa önce", "dün 21:40", "28 Kasım" */
export function timeAgo(isoTimestamp: string, now = new Date()): string {
  const d = new Date(isoTimestamp);
  const diff = Math.max(0, (now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return "az önce";
  if (diff < 3600) return `${Math.floor(diff / 60)} dk önce`;
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (toISODate(d) === toISODate(now))
    return `${Math.floor(diff / 3600)} sa önce`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (toISODate(d) === toISODate(yesterday)) return `dün ${hm}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "14.02.2021", "14/2/2021", "14 2 2021" → '2021-02-14'. Geçersizse null. */
export function parseDateInput(input: string): string | null {
  const m = input.trim().match(/^(\d{1,2})\D+(\d{1,2})\D+(\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== mo - 1 ||
    date.getDate() !== d
  )
    return null;
  return toISODate(date);
}

/** '2021-02-14' → '14.02.2021' */
export function formatShortDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

/** "14 Şubat 2021" */
export function formatFullDate(iso: string): string {
  const d = fromISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Görev son tarihi etiketi: "Bugün", "Yarın", "Dün", "12 Ara"; geçmişse overdue = true. */
export function dueLabel(
  due: string,
  today = todayISO(),
): { text: string; overdue: boolean } {
  const overdue = due < today;
  if (due === today) return { text: "Bugün", overdue };
  if (due === addDays(today, 1)) return { text: "Yarın", overdue };
  if (due === addDays(today, -1)) return { text: "Dün", overdue };
  const d = fromISODate(due);
  return {
    text: `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`,
    overdue,
  };
}

/** Bu haftanın (ya da bugün pazarsa bugünün) cumartesisi. */
export function nextSaturday(today = todayISO()): string {
  const day = fromISODate(today).getDay(); // 0 = Pazar
  return day === 0 ? today : addDays(today, (6 - day + 7) % 7);
}
