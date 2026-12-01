import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import * as Crypto from "expo-crypto";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

import { errorMessage, supabase } from "@/lib/supabase";

/*
 * Çevrimdışı katman
 * -----------------
 * Her yazma işlemi önce "giden kutusuna" (outbox) eklenir ve ekranda hemen görünür
 * (iyimser güncelleme). Bağlantı varsa hemen, yoksa bağlantı gelince sırayla
 * sunucuya gönderilir. Giden kutusu cihazda saklanır; uygulama kapansa da kaybolmaz.
 * Sunucu bir işlemi reddederse (ör. kural ihlali) işlem atılır ve kullanıcıya bildirilir.
 */

type Row = Record<string, unknown> & { id: string };

export type Op =
  | { opId: string; table: string; kind: "insert"; row: Row; local: Row }
  | {
      opId: string;
      table: string;
      kind: "update";
      rowId: string;
      patch: Record<string, unknown>;
    }
  | { opId: string; table: string; kind: "delete"; rowIds: string[] };

type TrackedOp = Op & { syncedAt?: number };

type Failure = { opId: string; message: string };

const OUTBOX_KEY = "ikimiz:outbox:v1";
const CACHE_PREFIX = "ikimiz:cache:";
/** Gönderilen işlem, sunucudan gelen veride görünene kadar ekranda kalsın. */
const SYNCED_GRACE_MS = 10_000;

let ops: TrackedOp[] = [];
let failures: Failure[] = [];
let online = true;
let hydrated = false;
let flushing: Promise<void> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

type Snapshot = {
  ops: TrackedOp[];
  pending: number;
  failures: Failure[];
  online: boolean;
};
let snapshot: Snapshot = { ops, pending: 0, failures, online };

function emit() {
  snapshot = {
    ops,
    pending: ops.filter((o) => !o.syncedAt).length,
    failures,
    online,
  };
  listeners.forEach((l) => l());
}

function persist() {
  const pending = ops.filter((o) => !o.syncedAt);
  AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(pending)).catch(() => {});
}

function pruneSynced() {
  const now = Date.now();
  const before = ops.length;
  ops = ops.filter((o) => !o.syncedAt || now - o.syncedAt < SYNCED_GRACE_MS);
  if (ops.length !== before) emit();
}

// ---------------------------------------------------------------------------
// Başlatma: kayıtlı giden kutusunu yükle, ağ durumunu izle
// ---------------------------------------------------------------------------

const hydration = AsyncStorage.getItem(OUTBOX_KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as TrackedOp[]) : [];
    // Bu oturumda eklenenler (yükleme bitmeden) sona eklensin.
    ops = [...saved, ...ops];
  })
  .catch(() => {})
  .finally(() => {
    hydrated = true;
    emit();
    void flush();
  });

NetInfo.addEventListener((state) => {
  const next =
    state.isConnected !== false && state.isInternetReachable !== false;
  if (next === online) return;
  online = next;
  emit();
  if (online) {
    void flush();
    reconnectListeners.forEach((l) => l());
  }
});

AppState.addEventListener("change", (s) => {
  if (s === "active") void flush();
});

setInterval(pruneSynced, 5_000);

// ---------------------------------------------------------------------------
// Gönderim
// ---------------------------------------------------------------------------

function isNetworkError(message: string) {
  return /network|fetch|timed? ?out|internet|offline|connection/i.test(message);
}

async function send(op: Op): Promise<"ok" | "network" | { error: string }> {
  let res;
  if (op.kind === "insert") res = await supabase.from(op.table).insert(op.row);
  else if (op.kind === "update")
    res = await supabase.from(op.table).update(op.patch).eq("id", op.rowId);
  else res = await supabase.from(op.table).delete().in("id", op.rowIds);

  if (!res.error) return "ok";
  // Bağlantı kopmadan önce aslında ulaşmış bir ekleme yeniden denendiyse: zaten var.
  if (op.kind === "insert" && res.error.code === "23505") return "ok";
  const raw = `${res.error.message ?? ""} ${res.error.details ?? ""}`;
  if (!res.error.code && isNetworkError(raw)) return "network";
  return { error: errorMessage(res.error) };
}

/** Bekleyen işlemleri sırayla gönderir. Ağ hatasında durur, kalanlar bekler. */
export function flush(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    await hydration;
    // Çevrimdışıyken boşuna bekleme; bağlantı gelince yeniden denenir.
    if (!online) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    for (;;) {
      const op = ops.find((o) => !o.syncedAt);
      if (!op) break;
      let result: Awaited<ReturnType<typeof send>>;
      try {
        result = await send(op);
      } catch {
        result = "network";
      }
      if (result === "network") {
        // Ağ hatası: bağlantı olayı gelmeyebilir, biraz sonra kendiliğinden yeniden dene.
        if (!retryTimer) {
          retryTimer = setTimeout(() => {
            retryTimer = null;
            void flush();
          }, 15_000);
        }
        break;
      }
      if (result === "ok") {
        ops = ops.map((o) =>
          o.opId === op.opId ? { ...o, syncedAt: Date.now() } : o,
        );
      } else {
        ops = ops.filter((o) => o.opId !== op.opId);
        failures = [...failures, { opId: op.opId, message: result.error }];
      }
      persist();
      emit();
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

async function enqueue(
  op: Op,
): Promise<{ error: string | null; queued: boolean }> {
  ops = [...ops, op];
  persist();
  emit();
  await flush();
  const failure = failures.find((f) => f.opId === op.opId);
  if (failure) {
    failures = failures.filter((f) => f.opId !== op.opId);
    emit();
    return { error: failure.message, queued: false };
  }
  const stillPending = ops.some((o) => o.opId === op.opId && !o.syncedAt);
  return { error: null, queued: stillPending };
}

// ---------------------------------------------------------------------------
// Ekranların kullandığı yazma işlemleri
// ---------------------------------------------------------------------------

/**
 * Satır ekler. `row` sunucuya gider; `local` yalnızca ekranda gösterim için
 * (ör. created_by, done: false) — sunucu bunları zaten varsayılanlarla doldurur.
 */
export function offlineInsert(
  table: string,
  row: Record<string, unknown>,
  local: Record<string, unknown> = {},
) {
  const id = (row.id as string | undefined) ?? Crypto.randomUUID();
  const full = { ...row, id };
  const promise = enqueue({
    opId: Crypto.randomUUID(),
    table,
    kind: "insert",
    row: full,
    local: { created_at: new Date().toISOString(), ...local, ...full },
  });
  return Object.assign(promise, { id });
}

export function offlineUpdate(
  table: string,
  rowId: string,
  patch: Record<string, unknown>,
) {
  return enqueue({
    opId: Crypto.randomUUID(),
    table,
    kind: "update",
    rowId,
    patch,
  });
}

export function offlineDelete(table: string, rowIds: string[]) {
  return enqueue({ opId: Crypto.randomUUID(), table, kind: "delete", rowIds });
}

export function newId() {
  return Crypto.randomUUID();
}

// ---------------------------------------------------------------------------
// Okuma tarafı: önbellek ve iyimser birleştirme
// ---------------------------------------------------------------------------

export type MergeOptions = {
  orderBy: string;
  descending?: boolean;
  limit?: number | null;
  match?: Record<string, string>;
  since?: Record<string, string>;
};

/** Sunucudan gelen satırlara henüz gönderilmemiş (veya yeni gönderilmiş) işlemleri uygular. */
export function applyOps<T extends { id: string }>(
  rows: T[],
  table: string,
  allOps: TrackedOp[],
  opts: MergeOptions,
): T[] {
  const relevant = allOps.filter((o) => o.table === table);
  if (relevant.length === 0) return rows;

  let out = [...rows];
  for (const op of relevant) {
    if (op.kind === "insert") {
      const r = op.local as unknown as T & Record<string, unknown>;
      const matches =
        Object.entries(opts.match ?? {}).every(([k, v]) => r[k] === v) &&
        Object.entries(opts.since ?? {}).every(
          ([k, v]) => String(r[k] ?? "") >= v,
        );
      if (matches && !out.some((x) => x.id === r.id)) out.push(r);
    } else if (op.kind === "update") {
      out = out.map((x) => (x.id === op.rowId ? { ...x, ...op.patch } : x));
    } else {
      const ids = new Set(op.rowIds);
      out = out.filter((x) => !ids.has(x.id));
    }
  }

  const key = opts.orderBy;
  const dir = opts.descending ? -1 : 1;
  out.sort((a, b) => {
    const av = String((a as Record<string, unknown>)[key] ?? "");
    const bv = String((b as Record<string, unknown>)[key] ?? "");
    return av < bv ? -dir : av > bv ? dir : 0;
  });
  return opts.limit ? out.slice(0, opts.limit) : out;
}

export function useOfflineState() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
  );
}

/** Bağlantı geri gelince çağrılır (kaçırılan değişiklikleri yeniden yüklemek için). */
export function onReconnect(listener: () => void) {
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

export function dismissFailures() {
  failures = [];
  emit();
}

export function isHydrated() {
  return hydrated;
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeCache(key: string, value: unknown) {
  AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value)).catch(
    () => {},
  );
}

/** Çıkışta bu cihazdaki önbelleği ve bekleyen işlemleri temizle. */
export async function clearOfflineData() {
  ops = [];
  failures = [];
  emit();
  try {
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(
      keys.filter((k) => k.startsWith(CACHE_PREFIX) || k === OUTBOX_KEY),
    );
  } catch {
    // önemli değil
  }
}
