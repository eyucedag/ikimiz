import { useCallback, useEffect, useId, useRef, useState } from "react";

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

/**
 * Çiftin bir tablosunu yükler ve canlı tutar: eşin yaptığı her değişiklik
 * (Supabase Realtime) birkaç yüz milisaniye içinde ekrana yansır.
 * Satır güvenliği (RLS) sorguyu zaten yalnızca bu çiftin verisiyle sınırlar.
 */
export function useCoupleTable<T extends { id: string }>(
  table: string,
  { orderBy, descending = false, limit, match, since }: Options,
) {
  const { profile } = useAuth();
  const coupleId = profile?.couple_id ?? null;
  const matchKey = JSON.stringify({
    match: match ?? {},
    since: since ?? {},
    descending,
    limit: limit ?? null,
  });

  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Aynı tabloyu dinleyen birden çok ekran olabilir; her birinin kanalı ayrı olmalı.
  const instanceId = useId();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(() => {
    if (!coupleId) return Promise.resolve();
    const opts = JSON.parse(matchKey) as {
      match: Record<string, string>;
      since: Record<string, string>;
      descending: boolean;
      limit: number | null;
    };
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
      if (error) setError(errorMessage(error));
      else {
        setError(null);
        setRows((data ?? []) as T[]);
      }
      setLoading(false);
    });
  }, [table, orderBy, matchKey, coupleId]);

  useEffect(() => {
    if (!coupleId) return;
    load();
    // Değişiklik gelince yeniden yükle; art arda gelen olayları tek sorguda birleştir.
    const channel = supabase
      .channel(`${table}:${coupleId}:${matchKey}:${instanceId}`)
      .on("postgres_changes", { event: "*", schema: "public", table }, () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(load, 150);
      })
      .subscribe();
    return () => {
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [table, coupleId, matchKey, instanceId, load]);

  return { rows, setRows, loading, error, reload: load };
}
