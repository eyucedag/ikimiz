import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { useCoupleTable } from "@/hooks/useCoupleTable";
import type { PigeonState } from "@/components/HomeScene";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export type Letter = {
  id: string;
  couple_id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  sent_at: string;
  deliver_at: string;
  distance_km: number | null;
  read_at: string | null;
};

export type IncomingInFlight = {
  id: string;
  sent_at: string;
  deliver_at: string;
  distance_km: number | null;
};

/**
 * Mektuplar: görebildiklerim (gönderdiklerim + bana ulaşanlar) ve bana doğru yolda olanlar
 * (metinsiz). Teslim anı zamana bağlı olduğundan her 20 sn'de bir yenilenir.
 */
export function useLetters() {
  const { profile, paired } = useAuth();
  const me = profile?.id;
  const { rows: letters, reload } = useCoupleTable<Letter>("letters", {
    orderBy: "sent_at",
    descending: true,
    limit: 100,
  });
  const [incoming, setIncoming] = useState<IncomingInFlight[]>([]);
  const [now, setNow] = useState(() => Date.now());

  const loadIncoming = useCallback(() => {
    if (!paired) return;
    supabase
      .rpc("incoming_letters")
      .then(({ data }) => setIncoming((data ?? []) as IncomingInFlight[]));
  }, [paired]);

  useEffect(() => {
    loadIncoming();
    const t = setInterval(() => {
      setNow(Date.now());
      loadIncoming();
      reload();
    }, 20_000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        setNow(Date.now());
        loadIncoming();
        reload();
      }
    });
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [loadIncoming, reload]);

  const sent = letters.filter((l) => l.sender_id === me);
  const received = letters.filter((l) => l.recipient_id === me);
  const unreadDelivered = received.filter(
    (l) => !l.read_at && new Date(l.deliver_at).getTime() <= now,
  );
  const outgoingInFlight = sent.filter(
    (l) => new Date(l.deliver_at).getTime() > now,
  );

  return {
    letters,
    sent,
    received,
    incoming,
    unreadDelivered,
    outgoingInFlight,
    now,
    reload: () => (reload(), loadIncoming()),
  };
}

function progressOf(sentAt: string, deliverAt: string, now: number) {
  const a = new Date(sentAt).getTime();
  const b = new Date(deliverAt).getTime();
  return b > a ? Math.max(0, Math.min(1, (now - a) / (b - a))) : 1;
}

/** Manzaradaki güvercin: ulaşmış okunmamış mektup → rafta; gelen/giden yolda → uçuyor. */
export function pigeonFor(l: ReturnType<typeof useLetters>): PigeonState {
  if (l.unreadDelivered.length) return { mode: "perched" };
  if (l.incoming[0])
    return {
      mode: "flying",
      incoming: true,
      progress: progressOf(
        l.incoming[0].sent_at,
        l.incoming[0].deliver_at,
        l.now,
      ),
    };
  const out = l.outgoingInFlight[l.outgoingInFlight.length - 1];
  if (out)
    return {
      mode: "flying",
      incoming: false,
      progress: progressOf(out.sent_at, out.deliver_at, l.now),
    };
  return { mode: "none" };
}
