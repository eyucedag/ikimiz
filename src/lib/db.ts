import * as Crypto from "expo-crypto";

import { errorMessage, supabase } from "@/lib/supabase";

/*
 * Ekranların kullandığı yazma işlemleri. Doğrudan sunucuya yazar; başarılı olunca
 * aynı tabloyu gösteren ekranlar hemen yeniden yüklenir (canlı senkron gelmeden).
 */

type Result = { error: string | null };

const listeners = new Map<string, Set<() => void>>();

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
  const { error } = await supabase.from(table).insert(row);
  return done(table, error);
}

export async function updateRow(
  table: string,
  id: string,
  patch: Record<string, unknown>,
): Promise<Result> {
  const { error } = await supabase.from(table).update(patch).eq("id", id);
  return done(table, error);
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
