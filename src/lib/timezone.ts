/*
 * Uzak mesafe modu: eşin yerel saati ve saat farkı.
 */

function wallClock(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return {
    y: get("year"),
    m: get("month"),
    d: get("day"),
    h: get("hour"),
    min: get("minute"),
  };
}

export type PartnerClock = {
  /** Eşin yerel saati, "03:12" */
  time: string;
  /** Eşin saati benimkinden kaç saat ileride (negatif: geride), ör. -2 ya da 5.5 */
  diffHours: number;
  /** Eşin takvim günü benimkinden farklıysa: 1 = yarın, -1 = dün */
  dayShift: number;
  /** Eşinin saati 23:00–07:00 arası */
  night: boolean;
};

/** Saat dilimleri farklıysa eşin yerel saatini hesaplar; aynıysa ya da bilinmiyorsa null. */
export function partnerClock(
  partnerTz: string | null | undefined,
  myTz: string | null | undefined,
  now = new Date(),
): PartnerClock | null {
  if (!partnerTz || !myTz || partnerTz === myTz) return null;
  try {
    const p = wallClock(now, partnerTz);
    const me = wallClock(now, myTz);
    const pMs = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
    const meMs = Date.UTC(me.y, me.m - 1, me.d, me.h, me.min);
    const diffHours = Math.round((pMs - meMs) / 1_800_000) / 2; // yarım saate yuvarla
    if (diffHours === 0) return null;
    const dayShift = Math.round(
      (Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(me.y, me.m - 1, me.d)) /
        86_400_000,
    );
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      time: `${pad(p.h)}:${pad(p.min)}`,
      diffHours,
      dayShift,
      night: p.h >= 23 || p.h < 7,
    };
  } catch {
    return null; // Intl saat dilimi desteği yoksa gösterme
  }
}

/** "2 saat ileride", "5,5 saat geride" */
export function diffLabel(diffHours: number): string {
  const abs = Math.abs(diffHours).toString().replace(".", ",");
  return `${abs} saat ${diffHours > 0 ? "ileride" : "geride"}`;
}
