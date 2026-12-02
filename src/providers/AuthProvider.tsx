import type { Session } from "@supabase/supabase-js";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { unregisterPushToken } from "@/lib/notifications";
import { cancelSpecialDays } from "@/lib/specialDays";
import { errorMessage, supabase, type Profile } from "@/lib/supabase";

type AuthState = {
  /** İlk oturum ve profil yüklemesi bitene kadar true. */
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  /** Eşleşilmişse eşin profili. */
  partner: Profile | null;
  /** Profil sunucudan alınamadıysa hata mesajı. */
  profileError: string | null;
  /** Etkin bir eşleşme var mı (bitirilmiş eşleşme sayılmaz). */
  paired: boolean;
  /** Eşleşme durumu: bitirildiyse ne zaman, kim tarafından, geri alınabilir mi. */
  coupleStatus: CoupleStatus | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

export type CoupleStatus = {
  couple_id: string;
  ended_at: string | null;
  ended_reason: "left" | "account_deleted" | null;
  ended_by_me: boolean | null;
  partner_name: string | null;
  purge_at: string | null;
  can_restore: boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  // Profilin hangi kullanıcı için yüklendiği; oturum değişince eski profil gösterilmez.
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileLoadedFor, setProfileLoadedFor] = useState<string | null>(null);
  const [coupleStatus, setCoupleStatus] = useState<CoupleStatus | null>(null);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) =>
      setSession(next),
    );
    return () => data.subscription.unsubscribe();
  }, []);

  const refreshProfile = useCallback(async (): Promise<void> => {
    if (!userId) return;
    // RLS gereği bu sorgu yalnızca kendi profilimi ve (varsa) eşiminkini döndürür.
    return Promise.all([
      supabase.from("profiles").select("*"),
      supabase.rpc("my_couple_status"),
    ]).then(([{ data, error }, status]) => {
      const rows = data as Profile[] | null;
      if (!status.error)
        setCoupleStatus((status.data as CoupleStatus | null) ?? null);
      // Yüklenemezse (ör. internet yok) eldeki profil korunur; hiç yoksa ekranda hata gösterilir.
      setProfileError(error ? errorMessage(error) : null);
      if (!error && rows) {
        const me = rows.find((p) => p.id === userId) ?? null;
        setProfile(me);
        setPartner(
          me?.couple_id
            ? (rows.find(
                (p) => p.id !== userId && p.couple_id === me.couple_id,
              ) ?? null)
            : null,
        );
      }
      setProfileLoadedFor(userId);
    });
  }, [userId]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const currentProfile = profile?.id === userId ? profile : null;
  const currentPartner = currentProfile?.couple_id ? partner : null;

  // Canlı senkron: eşim davet kodumu girdiğinde ya da eşleşme bittiğinde ekran kendiliğinden güncellensin.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`profile:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles" },
        () => {
          refreshProfile();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refreshProfile]);

  const signOut = useCallback(async () => {
    await unregisterPushToken().catch(() => {});
    await cancelSpecialDays().catch(() => {});
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading:
        !sessionLoaded || (Boolean(userId) && profileLoadedFor !== userId),
      session,
      profile: currentProfile,
      partner: currentPartner,
      profileError,
      paired: Boolean(
        currentProfile?.couple_id && coupleStatus && !coupleStatus.ended_at,
      ),
      coupleStatus: currentProfile ? coupleStatus : null,
      refreshProfile,
      signOut,
    }),
    [
      sessionLoaded,
      profileLoadedFor,
      userId,
      session,
      currentProfile,
      currentPartner,
      profileError,
      coupleStatus,
      refreshProfile,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth, AuthProvider içinde kullanılmalı");
  return ctx;
}
