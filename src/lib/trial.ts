/*
 * Deneme alanı: hesap açmadan takvim, not ve listeyi bu cihazda denemek için.
 * Veriler yalnızca cihazda (AsyncStorage) durur; hiçbir sunucuya ya da partnere gitmez.
 * Hesap açılınca ortak alana kendiliğinden taşınmaz.
 */

export type TrialEvent = { id: string; title: string; date: string; time: string | null };
export type TrialNote = { id: string; text: string; created_at: string };
export type TrialItem = { id: string; text: string; done: boolean };
export type TrialList = { id: string; name: string; items: TrialItem[] };
export type TrialData = { version: 1; events: TrialEvent[]; notes: TrialNote[]; lists: TrialList[] };

export const EMPTY_TRIAL: TrialData = { version: 1, events: [], notes: [], lists: [] };

/** Kayıtlı veriyi okur; bozuk ya da eski biçimse boş başlar (ilk açılışta örnek veri yok). */
export function parseTrial(raw: string | null): TrialData {
  if (!raw) return EMPTY_TRIAL;
  try {
    const d = JSON.parse(raw);
    if (d?.version !== 1 || !Array.isArray(d.events) || !Array.isArray(d.notes) || !Array.isArray(d.lists)) return EMPTY_TRIAL;
    return d as TrialData;
  } catch {
    return EMPTY_TRIAL;
  }
}

let counter = 0;
export function trialId(now = Date.now()) {
  counter = (counter + 1) % 1e6;
  return `${now.toString(36)}-${counter.toString(36)}`;
}

const clean = (t: string, max: number) => t.trim().slice(0, max);

export function addEvent(d: TrialData, e: { title: string; date: string; time?: string | null }, id = trialId()): TrialData {
  const title = clean(e.title, 120);
  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return d;
  const events = [...d.events, { id, title, date: e.date, time: e.time ?? null }];
  events.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
  return { ...d, events };
}

export function removeEvent(d: TrialData, id: string): TrialData {
  return { ...d, events: d.events.filter((e) => e.id !== id) };
}

/** Bugün ve sonrası (yaklaşanlar) ile geçmiş ayrı. */
export function splitEvents(d: TrialData, today: string) {
  return { upcoming: d.events.filter((e) => e.date >= today), past: d.events.filter((e) => e.date < today).reverse() };
}

export function addNote(d: TrialData, text: string, now = new Date(), id = trialId()): TrialData {
  const t = clean(text, 1000);
  if (!t) return d;
  return { ...d, notes: [{ id, text: t, created_at: now.toISOString() }, ...d.notes] };
}

export function removeNote(d: TrialData, id: string): TrialData {
  return { ...d, notes: d.notes.filter((n) => n.id !== id) };
}

export function addList(d: TrialData, name: string, id = trialId()): TrialData {
  const n = clean(name, 60);
  if (!n) return d;
  return { ...d, lists: [...d.lists, { id, name: n, items: [] }] };
}

export function removeList(d: TrialData, id: string): TrialData {
  return { ...d, lists: d.lists.filter((l) => l.id !== id) };
}

function mapList(d: TrialData, listId: string, fn: (l: TrialList) => TrialList): TrialData {
  return { ...d, lists: d.lists.map((l) => (l.id === listId ? fn(l) : l)) };
}

export function addItem(d: TrialData, listId: string, text: string, id = trialId()): TrialData {
  const t = clean(text, 200);
  if (!t) return d;
  return mapList(d, listId, (l) => ({ ...l, items: [...l.items, { id, text: t, done: false }] }));
}

export function toggleItem(d: TrialData, listId: string, itemId: string): TrialData {
  return mapList(d, listId, (l) => ({ ...l, items: l.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) }));
}

export function removeItem(d: TrialData, listId: string, itemId: string): TrialData {
  return mapList(d, listId, (l) => ({ ...l, items: l.items.filter((i) => i.id !== itemId) }));
}

export function trialCounts(d: TrialData) {
  return { events: d.events.length, notes: d.notes.length, lists: d.lists.length, items: d.lists.reduce((s, l) => s + l.items.length, 0) };
}
