import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";

import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/AuthProvider";

export type Activity = {
  id: string;
  recipient_id: string;
  actor_id: string | null;
  type: string;
  title: string;
  body: string | null;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
};

type ActivityState = {
  items: Activity[];
  unread: number;
  loading: boolean;
  reload: () => void;
  markRead: (ids?: string[]) => Promise<void>;
  /** Uygulama açıkken gelen ve henüz gösterilmemiş öpücük/jest. */
  incomingKiss: Activity | null;
  dismissKiss: () => void;
};

const Ctx = createContext<ActivityState | null>(null);
const SHOWN_KEY = "ikimiz:gosterilen-opucukler";

/**
 * Bildirimler sekmesinin verisi (uygulama içi bildirimler) ve okunmamış sayısı.
 * Telefon bildirim izni kapalı olsa da çalışır. Kendi yaptığın işlemler buraya düşmez
 * (sunucu yalnızca eşine yazar).
 */
export function ActivityProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [incomingKiss, setIncomingKiss] = useState<Activity | null>(null);
  const shown = useRef<Set<string>>(new Set());

  useEffect(() => {
    AsyncStorage.getItem(SHOWN_KEY)
      .then((raw) => {
        shown.current = new Set(raw ? (JSON.parse(raw) as string[]) : []);
      })
      .catch(() => {});
  }, []);

  const reload = useCallback(() => {
    if (!userId) return;
    supabase
      .from("activity")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data, error }) => {
        if (!error) setItems((data ?? []) as Activity[]);
        setLoading(false);
      });
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    reload();
    const channel = supabase
      .channel(`etkinlik-akisi:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activity" },
        ({ new: row }) => {
          const a = row as Activity;
          if (a.recipient_id !== userId) return;
          setItems((prev) =>
            [a, ...prev.filter((x) => x.id !== a.id)].slice(0, 100),
          );
          // Uygulama açıkken gelen öpücük/jest: büyük animasyon (aynı öpücük tekrar gösterilmez)
          if (
            a.type === "kiss" &&
            AppState.currentState === "active" &&
            !shown.current.has(a.id)
          ) {
            shown.current.add(a.id);
            AsyncStorage.setItem(
              SHOWN_KEY,
              JSON.stringify([...shown.current].slice(-50)),
            ).catch(() => {});
            setIncomingKiss(a);
          }
        },
      )
      .subscribe();
    // Bağlantı/öne gelme sonrası kaçırılanları al
    const sub = AppState.addEventListener(
      "change",
      (s) => s === "active" && reload(),
    );
    return () => {
      sub.remove();
      supabase.removeChannel(channel);
    };
  }, [userId, reload]);

  const markRead = useCallback(async (ids?: string[]) => {
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((a) =>
        !a.read_at && (!ids || ids.includes(a.id)) ? { ...a, read_at: now } : a,
      ),
    );
    await supabase.rpc("mark_activity_read", { ids: ids ?? null });
  }, []);

  const dismissKiss = useCallback(() => {
    setIncomingKiss((k) => {
      if (k) markRead([k.id]).catch(() => {});
      return null;
    });
  }, [markRead]);

  const value = useMemo<ActivityState>(
    () => ({
      items: userId ? items : [],
      unread: userId ? items.filter((a) => !a.read_at).length : 0,
      loading,
      reload,
      markRead,
      incomingKiss,
      dismissKiss,
    }),
    [userId, items, loading, reload, markRead, incomingKiss, dismissKiss],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useActivity() {
  const ctx = useContext(Ctx);
  if (!ctx)
    throw new Error("useActivity, ActivityProvider içinde kullanılmalı");
  return ctx;
}

/** Bildirime dokununca açılacak ekran. */
export function activityHref(a: Activity) {
  const d = a.data ?? {};
  switch (a.type) {
    case "kiss":
      return "/jestler" as const;
    case "note":
      return d.id
        ? ({ pathname: "/notlar/[id]", params: { id: String(d.id) } } as const)
        : ("/notlar" as const);
    case "mood":
      return "/ruh-halim" as const;
    case "event":
      return d.date
        ? ({ pathname: "/takvim", params: { gun: String(d.date) } } as const)
        : ("/takvim" as const);
    case "task":
    case "list":
      return d.list_id
        ? ({
            pathname: "/liste/[id]",
            params: { id: String(d.list_id) },
          } as const)
        : ("/listeler" as const);
    case "memory":
      return d.id
        ? ({ pathname: "/anilar/[id]", params: { id: String(d.id) } } as const)
        : ("/anilar" as const);
    case "special":
      return "/ozel-gunler" as const;
    case "invite":
      return "/ayarlar" as const;
    case "plant":
      return "/bitki" as const;
    case "book":
      return "/kitaplar" as const;
    case "notebook":
      return "/not-defteri" as const;
    case "tasks":
      return "/gorevler" as const;
    case "song":
      return "/sarki" as const;
    case "document":
      return "/dokumanlar" as const;
    case "voice":
      return "/sesli-anilar" as const;
    case "place":
      return "/yerler" as const;
    case "question":
      return "/soru" as const;
    case "expense":
      return "/harcamalar" as const;
    case "locate":
      return "/nerdesin" as const;
    case "letter":
      return d.id && !d.sent
        ? ({ pathname: "/mektup/[id]", params: { id: String(d.id) } } as const)
        : ("/mektup" as const);
    default:
      return null;
  }
}
