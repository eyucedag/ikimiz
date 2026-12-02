import * as Crypto from "expo-crypto";

import { errorMessage, supabase } from "@/lib/supabase";

/*
 * Ekranların kullandığı yazma işlemleri. Doğrudan sunucuya yazar; başarılı olunca
 * aynı tabloyu gösteren ekranlar hemen yeniden yüklenir (canlı senkron gelmeden).
 */

type Result = { error: string | null };

const listeners = new Map<string, Set<() => void>>();

// Bu cihazdan son birkaç saniyede değiştirilen satırlar (kendi değişikliğimize bildirim gösterme)
const recentLocal = new Map<string, number>();
function rememberLocal(id: unknown) {
  if (typeof id === "string") recentLocal.set(id, Date.now());
}
export function isRecentLocalChange(id: string, withinMs = 10_000) {
  const t = recentLocal.get(id);
  return t !== undefined && Date.now() - t < withinMs;
}

function changed(table: string) {
  listeners.get(table)?.forEach((l) => l());
}

/** Bu cihazdan bir tabloya yazılınca çağrılır. */
export function onTableChange(table: string, listener: () => void) {
  if (!listeners.has(table)) listeners.set(table, new Set());
  listeners.get(table)!.add(listener);
  return () => {
    listeners.get(table)?.delete(listener);
  };
}

function done(table: string, error: { message: string } | null): Result {
  if (error) return { error: errorMessage(error) };
  changed(table);
  return { error: null };
}

export async function insertRow(
  table: string,
  row: Record<string, unknown>,
): Promise<Result> {
  rememberLocal(row.id);
  const { error } = await supabase.from(table).insert(row);
  return done(table, error);
}

/** Varsa günceller, yoksa ekler (ör. günde tek ruh hâli). */
export async function upsertRow(
  table: string,
  row: Record<string, unknown>,
  onConflict: string,
): Promise<Result> {
  rememberLocal(row.id);
  const { error } = await supabase.from(table).upsert(row, { onConflict });
  return done(table, error);
}

export async function updateRow(
  table: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<Result> {
  rememberLocal(id);
  const { error } = await supabase.from(table).update(patch).eq("id", id);
  return done(table, error);
}

export type GuardedResult = Result & { conflict: boolean };

/**
 * Aynı anda düzenleme koruması: kayıt, form açıldığından beri (`since` = o andaki updated_at)
 * değişmediyse günceller. Arada eşin kaydettiyse ya da kayıt silindiyse hiçbir şey yazılmaz
 * ve `conflict: true` döner; eski form daha yeni kaydı sessizce ezmez.
 */
export async function updateGuarded(
  table: string,
  id: string,
  patch: Record<string, unknown>,
  since: string,
): Promise<GuardedResult> {
  rememberLocal(id);
  const { data, error } = await supabase
    .from(table)
    .update(patch)
    .eq("id", id)
    .eq("updated_at", since)
    .select("id");
  if (error) return { error: errorMessage(error), conflict: false };
  if (!data?.length) {
    return {
      error: "Bu kayıt sen düzenlerken değişti ya da silindi. Değişikliğin kaydedilmedi.",
      conflict: true,
    };
  }
  changed(table);
  return { error: null, conflict: false };
}

export async function deleteRows(
  table: string,
  ids: string[],
): Promise<Result> {
  const { error } = await supabase.from(table).delete().in("id", ids);
  return done(table, error);
}

/** Kaydı oluşturmadan önce kimliğini bilmek gerektiğinde (ör. hemen o sayfaya gitmek için). */
export function newId() {
  return Crypto.randomUUID();
}
