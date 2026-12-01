import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  applyOps,
  onReconnect,
  readCache,
  useOfflineState,
  writeCache,
} from "@/lib/offline";
import { errorMessage, supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

type Options = {
  /** Sıralama sütunu. */
  orderBy: string;
  /** Varsayılan: artan. */
  descending?: boolean;
  /** En fazla kaç satır. */
  limit?: number;
  /** Ek eşitlik filtresi, ör. { list_id: '…' } */
  match?: Record<string, string>;
  /** Büyük-eşit filtresi, ör. { created_at: bugünün başlangıcı } */
  since?: Record<string, string>;
};

type ParsedOptions = {
  match: Record<string, string>;
  since: Record<string, string>;
  descending: boolean;
  limit: number | null;
};

/**
 * Çiftin bir tablosunu yükler ve canlı tutar:
 * - eşin yaptığı her değişiklik (Supabase Realtime) birkaç yüz milisaniye içinde ekrana yansır;
 * - son başarılı sonuç cihazda saklanır, internet yokken o gösterilir;
 * - henüz gönderilmemiş (çevrimdışı) değişiklikler ekranda hemen görünür.
 * Satır güvenliği (RLS) sorguyu zaten yalnızca bu çiftin verisiyle sınırlar.
 */
export function useCoupleTable<T extends { id: string }>(
  table: string,
  { orderBy, descending = false, limit, match, since }: Options,
) {
  const { profile } = useAuth();
  const coupleId = profile?.couple_id ?? null;
  const optsKey = JSON.stringify({
    match: match ?? {},
    since: since ?? {},
    descending,
    limit: limit ?? null,
  });
  const cacheKey = `${coupleId}:${table}:${orderBy}:${optsKey}`;

  const [serverRows, setServerRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fromServer = useRef(false);
  // Aynı tabloyu dinleyen birden çok ekran olabilir; her birinin kanalı ayrı olmalı.
  const instanceId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    if (!coupleId) return Promise.resolve();
    const opts = JSON.parse(optsKey) as ParsedOptions;
    let query = supabase
      .from(table)
      .select("*")
      .order(orderBy, { ascending: !opts.descending });
    for (const [col, val] of Object.entries(opts.match))
      query = query.eq(col, val);
    for (const [col, val] of Object.entries(opts.since))
      query = query.gte(col, val);
    if (opts.limit) query = query.limit(opts.limit);
    return query.then(({ data, error }) => {
      if (error) {
        // Bağlantı hatası: önbellekteki veri gösterilmeye devam eder, uyarıyı banner verir.
        if (error.code) setError(errorMessage(error));
      } else {
        fromServer.current = true;
        setError(null);
        setServerRows((data ?? []) as T[]);
        writeCache(cacheKey, data ?? []);
      }
      setLoading(false);
    });
  }, [table, orderBy, optsKey, coupleId, cacheKey]);

  // Önce önbellek (anında), sonra sunucu.
  useEffect(() => {
    if (!coupleId) return;
    fromServer.current = false;
    readCache<T[]>(cacheKey).then((cached) => {
      if (cached && !fromServer.current) {
        setServerRows(cached);
        setLoading(false);
      }
    });
  }, [cacheKey, coupleId]);

  useEffect(() => {
    if (!coupleId) return;
    load();
    // Değişiklik gelince yeniden yükle; art arda gelen olayları tek sorguda birleştir.
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(load, 150);
    };
    const channel = supabase
      .channel(`${table}:${coupleId}:${instanceId}`)
      .on("postgres_changes", { event: "*", schema: "public", table }, schedule)
      .subscribe();
    const offReconnect = onReconnect(schedule);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      offReconnect();
      supabase.removeChannel(channel);
    };
  }, [table, coupleId, instanceId, load]);

  const { ops } = useOfflineState();
  const rows = useMemo(() => {
    const opts = JSON.parse(optsKey) as ParsedOptions;
    return applyOps(serverRows, table, ops, { orderBy, ...opts });
  }, [serverRows, table, ops, orderBy, optsKey]);

  return { rows, loading, error, reload: load };
}
