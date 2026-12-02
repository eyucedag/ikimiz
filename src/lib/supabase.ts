import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient(
  url ?? "https://ayarlanmamis.supabase.co",
  anonKey ?? "ayarlanmamis",
  {
    auth: {
      storage: Platform.OS === "web" ? undefined : AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Uygulama ön plandayken oturum jetonunu yenile, arka plandayken durdur.
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export type Profile = {
  id: string;
  display_name: string;
  couple_id: string | null;
  avatar_path: string | null;
  timezone: string | null;
  notification_prefs: Record<string, boolean | string>;
  home_cards: { order?: string[]; hidden?: string[] };
  created_at: string;
};

export type Invite = {
  code: string;
  inviter_id: string;
  created_at: string;
  expires_at: string;
};

/** Supabase/Postgres hatalarını kullanıcıya gösterilecek Türkçe metne çevirir. */
export function errorMessage(error: unknown): string {
  const raw =
    typeof error === "object" && error && "message" in error
      ? String((error as { message: unknown }).message)
      : String(error);

  const known: [RegExp, string][] = [
    [/invalid login credentials/i, "E-posta ya da parola hatalı."],
    [
      /email not confirmed/i,
      "E-posta adresinizi henüz doğrulamadınız. Gelen kutunuzu kontrol edin.",
    ],
    [/user already registered/i, "Bu e-posta ile zaten bir hesap var."],
    [/password should be at least/i, "Parola en az 8 karakter olmalı."],
    [
      /unable to validate email|invalid email/i,
      "Geçerli bir e-posta adresi girin.",
    ],
    [
      /rate limit|too many requests/i,
      "Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.",
    ],
    [
      /network request failed|fetch failed/i,
      "İnternet bağlantısı yok gibi görünüyor.",
    ],
  ];
  for (const [pattern, text] of known) if (pattern.test(raw)) return text;
  return raw || "Beklenmeyen bir hata oluştu.";
}

export type CalendarEvent = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  note: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  repeat: "none" | "daily" | "weekly" | "monthly" | "yearly";
  countdown: boolean;
  reminder_minutes: 15 | 60 | 1440 | null;
  created_at: string;
  updated_at: string;
};

export type List = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  emoji: string;
  created_at: string;
};

export type ListItem = {
  id: string;
  list_id: string;
  couple_id: string;
  created_by: string;
  text: string;
  done: boolean;
  done_by: string | null;
  done_at: string | null;
  assigned_to: string | null;
  due_date: string | null;
  created_at: string;
};

export type Note = {
  id: string;
  couple_id: string;
  author_id: string;
  body: string;
  emoji: string | null;
  background: string | null;
  read_at: string | null;
  created_at: string;
};
export type Mood = {
  id: string;
  couple_id: string;
  user_id: string;
  mood: string;
  note: string | null;
  mood_date: string;
  updated_at: string;
  created_at: string;
};
export type Kiss = {
  id: string;
  couple_id: string;
  sender_id: string;
  created_at: string;
  kind: "kiss" | "hug" | "miss" | "thinking";
};

export type Couple = {
  id: string;
  created_at: string;
  anniversary: string | null;
  photo_path: string | null;
};

export type Memory = {
  id: string;
  couple_id: string;
  created_by: string;
  title: string;
  note: string | null;
  memory_date: string;
  photo_path: string | null;
  is_milestone: boolean;
  created_at: string;
  updated_at: string;
};

export type Idea = {
  id: string;
  couple_id: string;
  created_by: string | null;
  text: string;
  emoji: string;
  created_at: string;
};
