import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { EMPTY_TRIAL, parseTrial, type TrialData } from "@/lib/trial";

const DATA_KEY = "ikimiz.deneme.v1";
const ACTIVE_KEY = "ikimiz.deneme.aktif";

type TrialContext = {
  loaded: boolean;
  active: boolean;
  data: TrialData;
  start: () => Promise<void>;
  /** Deneme alanından çıkar; `wipe` ise cihazdaki deneme kayıtlarını da siler. */
  exit: (wipe: boolean) => Promise<void>;
  update: (fn: (d: TrialData) => TrialData) => void;
};

const Ctx = createContext<TrialContext | null>(null);

export function TrialProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(false);
  const [data, setData] = useState<TrialData>(EMPTY_TRIAL);
  const latest = useRef<TrialData>(EMPTY_TRIAL);

  useEffect(() => {
    AsyncStorage.multiGet([ACTIVE_KEY, DATA_KEY])
      .then(([[, a], [, raw]]) => {
        const d = parseTrial(raw);
        latest.current = d;
        setData(d);
        setActive(a === "1");
      })
      .catch(() => undefined)
      .finally(() => setLoaded(true));
  }, []);

  const update = useCallback((fn: (d: TrialData) => TrialData) => {
    const next = fn(latest.current);
    if (next === latest.current) return;
    latest.current = next;
    setData(next);
    AsyncStorage.setItem(DATA_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const start = useCallback(async () => {
    await AsyncStorage.setItem(ACTIVE_KEY, "1").catch(() => undefined);
    setActive(true);
  }, []);

  const exit = useCallback(async (wipe: boolean) => {
    await AsyncStorage.removeItem(ACTIVE_KEY).catch(() => undefined);
    if (wipe) {
      await AsyncStorage.removeItem(DATA_KEY).catch(() => undefined);
      latest.current = EMPTY_TRIAL;
      setData(EMPTY_TRIAL);
    }
    setActive(false);
  }, []);

  const value = useMemo(() => ({ loaded, active, data, start, exit, update }), [loaded, active, data, start, exit, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTrial() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useTrial, TrialProvider içinde kullanılmalı");
  return c;
}
