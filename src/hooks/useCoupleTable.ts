import { useCallback, useEffect, useRef, useState } from "react";

import { onTableChange } from "@/lib/db";
import { subscribeTable } from "@/lib/realtime";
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
  /** PostgREST "or" filtresi, ör. "repeat.neq.none,event_date.gte.2026-12-01" */
  or?: string;
};

type ParsedOptions = {
  match: Record<string, string>;
  since: Record<string, string>;
  descending: boolean;
  limit: number | null;
  or: string | null;
};

/**
 * Çiftin bir tablosunu yükler ve canlı tutar: eşin yaptığı her değişiklik
 * (Supabase Realtime) birkaç yüz milisaniye içinde, bu cihazdan yapılan değişiklik
 * ise hemen ekrana yansır. Satır güvenliği (RLS) sorguyu zaten yalnızca bu çiftin
 * verisiyle sınırlar.
 */
export function useCoupleTable<T extends { id: string }>(
  table: string,
  { orderBy, descending = false, limit, match, since, or }: Options,
) {
  const { profile } = useAuth();
  const coupleId = profile?.couple_id ?? null;
  const optsKey = JSON.stringify({
    match: match ?? {},
    since: since ?? {},
    descending,
    limit: limit ?? null,
    or: or ?? null,
  });

  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
    if (opts.or) query = query.or(opts.or);
    if (opts.limit) query = query.limit(opts.limit);
    return query.then(({ data, error }) => {
      if (error) setError(errorMessage(error));
      else {
        setError(null);
        setRows((data ?? []) as T[]);
      }
      setLoading(false);
    });
  }, [table, orderBy, optsKey, coupleId]);

  useEffect(() => {
    if (!coupleId) return;
    load();
    // Değişiklik gelince yeniden yükle; art arda gelen olayları tek sorguda birleştir.
    const schedule = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(load, 150);
    };
    // Tüm ekranlar tek canlı kanalı paylaşır (lib/realtime)
    const offRemote = subscribeTable(coupleId, table, schedule);
    const offLocal = onTableChange(table, () => {
      load();
    });
    return () => {
      if (timer.current) clearTimeout(timer.current);
      offLocal();
      offRemote();
    };
  }, [table, coupleId, load]);

  return { rows, loading, error, reload: load };
}

/**
 * Yalnızca satır sayısı gereken kartlar için: veriyi indirmeden sayar (HEAD isteği)
 * ve tablo değişince yeniden sayar.
 */
export function useCoupleCount(table: string, match?: Record<string, string>) {
  const { profile } = useAuth();
  const coupleId = profile?.couple_id ?? null;
  const matchKey = JSON.stringify(match ?? {});
  const [count, setCount] = useState<number | null>(null);

  const load = useCallback(() => {
    if (!coupleId) return;
    let q = supabase.from(table).select("id", { count: "exact", head: true });
    for (const [col, val] of Object.entries(JSON.parse(matchKey) as Record<string, string>)) q = q.eq(col, val);
    q.then(({ count, error }) => {
      if (!error) setCount(count ?? 0);
    });
  }, [table, matchKey, coupleId]);

  useEffect(() => {
    if (!coupleId) return;
    load();
    let t: ReturnType<typeof setTimeout> | null = null;
    const schedule = () => {
      if (t) clearTimeout(t);
      t = setTimeout(load, 300);
    };
    const offRemote = subscribeTable(coupleId, table, schedule);
    const offLocal = onTableChange(table, schedule);
    return () => {
      if (t) clearTimeout(t);
      offRemote();
      offLocal();
    };
  }, [table, coupleId, load]);

  return count;
}
