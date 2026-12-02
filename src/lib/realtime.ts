import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase";

/*
 * Tek canlı bağlantı: çiftin bütün tablolarındaki değişiklikler tek kanaldan dinlenir ve
 * ilgili tabloyu izleyen ekranlara dağıtılır. Önceden her kart kendi kanalını açıyordu
 * (Bugün ekranında 20'den fazla); bu hem açılışı yavaşlatıyor hem pil harcıyordu.
 * Bağlantı koparsa, geri geldiğinde izlenen her tablo yeniden yüklenir.
 */

type Listener = () => void;

const listeners = new Map<string, Set<Listener>>();
let channel: RealtimeChannel | null = null;
let channelKey: string | null = null;
let closeTimer: ReturnType<typeof setTimeout> | null = null;
let wasDisconnected = false;

function emit(table: string) {
  listeners.get(table)?.forEach((l) => l());
}

function emitAll() {
  for (const table of listeners.keys()) emit(table);
}

function open(key: string) {
  if (channel && channelKey === key) return;
  close();
  channelKey = key;
  channel = supabase
    .channel(`ortak:${key}`)
    .on("postgres_changes", { event: "*", schema: "public" }, (payload) => emit(payload.table))
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        if (wasDisconnected) emitAll();
        wasDisconnected = false;
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        wasDisconnected = true;
      }
    });
}

function close() {
  if (channel) supabase.removeChannel(channel);
  channel = null;
  channelKey = null;
}

function totalListeners() {
  let n = 0;
  for (const s of listeners.values()) n += s.size;
  return n;
}

/**
 * `table` değişince `listener` çağrılır. `key` (çift kimliği) değişirse kanal yeniden kurulur.
 * Dönüş: aboneliği bırakan fonksiyon.
 */
export function subscribeTable(key: string, table: string, listener: Listener) {
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  open(key);
  let set = listeners.get(table);
  if (!set) listeners.set(table, (set = new Set()));
  set.add(listener);
  return () => {
    set!.delete(listener);
    if (set!.size === 0) listeners.delete(table);
    // Ekran geçişlerinde kanal kapanıp açılmasın: kısa bir süre bekle.
    if (totalListeners() === 0) closeTimer = setTimeout(close, 5000);
  };
}

/** Test ve tanılama için: açık kanal sayısı (0 ya da 1) ve izlenen tablolar. */
export function realtimeStats() {
  return { channels: channel ? 1 : 0, tables: [...listeners.keys()].sort(), listeners: totalListeners() };
}
