import AsyncStorage from "@react-native-async-storage/async-storage";
import { Pedometer } from "expo-sensors";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { todayISO } from "@/lib/dates";
import { upsertRow } from "@/lib/db";
import { addSteps } from "@/lib/fileUtils";
import { useAuth } from "@/providers/AuthProvider";

export type StepStatus = "yukleniyor" | "desteklenmiyor" | "izin-yok" | "izin-sor" | "hazir";

const KEY = (uid: string) => `ikimiz.adimlar.${uid}`;

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Bugünkü adımlarını okuyup ortak alana yazar.
 * iOS: telefonun gün içi toplamı (getStepCountAsync).
 * Android: telefon geçmişi vermez; uygulama açıkken sayılan adımlar gün içinde biriktirilir.
 * `ask` false ise izin istenmez, yalnızca önceden verilmişse senkronlanır (ör. Bugün ekranı).
 */
export function useSteps({ ask }: { ask: boolean }) {
  const { profile } = useAuth();
  const uid = profile?.id ?? null;
  const [status, setStatus] = useState<StepStatus>("yukleniyor");
  const [mine, setMine] = useState<number | null>(null);
  const lastSaved = useRef<{ steps: number; at: number }>({ steps: -1, at: 0 });

  const save = useCallback(async (steps: number, force = false) => {
    const now = Date.now();
    if (!force && (steps === lastSaved.current.steps || now - lastSaved.current.at < 30_000)) return;
    lastSaved.current = { steps, at: now };
    await upsertRow("steps", { user_id: uid, step_date: todayISO(), steps }, "user_id,step_date");
  }, [uid]);

  const request = useCallback(async () => {
    if (!uid) return;
    let available = false;
    try {
      available = await Pedometer.isAvailableAsync();
    } catch {
      available = false;
    }
    if (!available) return setStatus("desteklenmiyor");
    try {
      const perm = ask ? await Pedometer.requestPermissionsAsync() : await Pedometer.getPermissionsAsync();
      if (!perm.granted) return setStatus(ask || !perm.canAskAgain ? "izin-yok" : "izin-sor");
    } catch {
      return setStatus("izin-yok");
    }
    setStatus("hazir");
  }, [uid, ask]);

  useEffect(() => {
    // İzin/destek durumu bir kez sorulur; sonuç gelince durum güncellenir.
    const t = setTimeout(request, 0);
    return () => clearTimeout(t);
  }, [request]);

  // iOS: gün toplamını dakikada bir oku
  useEffect(() => {
    if (status !== "hazir" || Platform.OS !== "ios" || !uid) return;
    let alive = true;
    const read = async () => {
      try {
        const { steps } = await Pedometer.getStepCountAsync(startOfToday(), new Date());
        if (!alive) return;
        setMine(steps);
        await save(steps, true);
      } catch {
        // okunamazsa önceki değer kalır
      }
    };
    read();
    const t = setInterval(read, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [status, uid, save]);

  // Android: açıkken sayılanları gün içinde biriktir
  useEffect(() => {
    if (status !== "hazir" || Platform.OS === "ios" || !uid) return;
    let alive = true;
    let base: { date: string; steps: number } | null = null;
    let lastDelta = 0;
    AsyncStorage.getItem(KEY(uid))
      .then((raw) => {
        base = addSteps(raw ? JSON.parse(raw) : null, todayISO(), 0);
        if (alive) setMine(base.steps);
      })
      .catch(() => {
        base = addSteps(null, todayISO(), 0);
      });
    const sub = Pedometer.watchStepCount(({ steps }) => {
      if (!base) return;
      const today = todayISO();
      if (base.date !== today) {
        base = addSteps(null, today, 0);
        lastDelta = steps;
      }
      const current = addSteps(base, today, steps - lastDelta);
      setMine(current.steps);
      AsyncStorage.setItem(KEY(uid), JSON.stringify(current)).catch(() => undefined);
      save(current.steps);
    });
    return () => {
      alive = false;
      sub.remove();
      AsyncStorage.getItem(KEY(uid))
        .then((r) => {
          if (r) save(JSON.parse(r).steps, true);
        })
        .catch(() => undefined);
    };
  }, [status, uid, save]);

  return { status, mine, retry: request };
}
