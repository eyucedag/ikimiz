import type { Session } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase, type Profile } from '@/lib/supabase';

type AuthState = {
  /** İlk oturum ve profil yüklemesi bitene kadar true. */
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  /** Eşleşilmişse eşin profili. */
  partner: Profile | null;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [partner, setPartner] = useState<Profile | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const userId = session?.user.id ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setPartner(null);
      setProfileLoaded(true);
      return;
    }
    // RLS gereği bu sorgu yalnızca kendi profilimi ve (varsa) eşiminkini döndürür.
    const { data, error } = await supabase.from('profiles').select('*');
    if (!error && data) {
      const me = data.find((p) => p.id === userId) ?? null;
      setProfile(me);
      setPartner(me?.couple_id ? (data.find((p) => p.id !== userId && p.couple_id === me.couple_id) ?? null) : null);
    }
    setProfileLoaded(true);
  }, [userId]);

  useEffect(() => {
    setProfileLoaded(false);
    refreshProfile();
  }, [refreshProfile]);

  // Canlı senkron: eşim davet kodumu girdiğinde ya da eşleşme bittiğinde ekran kendiliğinden güncellensin.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`profile:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        refreshProfile();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, refreshProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading: !sessionLoaded || (Boolean(userId) && !profileLoaded),
      session,
      profile,
      partner,
      refreshProfile,
      signOut,
    }),
    [sessionLoaded, profileLoaded, userId, session, profile, partner, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return ctx;
}
