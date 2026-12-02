import { useCallback, useEffect, useState } from "react";

import { subscribeTable } from "@/lib/realtime";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

/** Eşin bugünü cevapladı mı? (cevabı göstermeden; sunucu söyler) */
export function usePartnerAnswered(date: string) {
  const { profile } = useAuth();
  const coupleId = profile?.couple_id ?? null;
  const [answered, setAnswered] = useState(false);
  const check = useCallback(() => {
    supabase.rpc("partner_answered", { p_date: date }).then(({ data }) => setAnswered(Boolean(data)));
  }, [date]);
  useEffect(() => {
    if (!coupleId) return;
    check();
    return subscribeTable(coupleId, "activity", check);
  }, [coupleId, check]);
  return answered;
}
