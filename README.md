# İkimiz

Bir çiftin günlük hayatını birlikte düzenleyip anılarını biriktirdiği mobil uygulama (Expo SDK 58 + Supabase).

## Kurulum

1. **Supabase projesi** oluştur → SQL Editor'da `supabase/migrations/` içindeki dosyaları numara sırasıyla (0001 … 0006 (sırayla)) çalıştır.
2. Supabase → Authentication → URL Configuration: *Site URL* olarak `ikimiz://` ekle (doğrulama ve parola sıfırlama bağlantıları için).
3. `.env.example` dosyasını `.env` olarak kopyala ve Project Settings → API'deki URL ile *anon public* anahtarı gir.
4. `npm install` ve `npx expo start` → telefonda Expo Go ile QR kodu okut.

## Komutlar

```bash
npx expo start      # geliştirme sunucusu
npm run typecheck   # tip kontrolü
npx expo lint       # lint
npm run test:unit   # birim testleri (tarih, tekrar, geri sayım)
npm run test:e2e    # uçtan uca: gerçek Supabase'e 3 test kullanıcısıyla bağlanır,
                    # tüm özellikleri ve erişim kurallarını dener, sonunda hesapları siler
```

`test:e2e` için `.env` dolu ve Supabase'de e-posta doğrulaması kapalı olmalı.
Bir vekil sunucu (proxy) arkasındaysanız `NODE_USE_ENV_PROXY=1 npm run test:e2e`.

## Yapı

```
src/app/            Expo Router ekranları
  _layout.tsx       oturum/eşleşme durumuna göre korumalı yönlendirme
  (auth)/           giriş, kayıt, parolamı unuttum
  eslestir.tsx      davet kodu oluşturma / kodla eşleşme
  (tabs)/           Bugün · Takvim · Listeler · Biz · Profil
  etkinlik.tsx      etkinlik ekle/düzenle (modal)
  liste/[id].tsx    liste detayı: madde ekle, işaretle, tamamlananları temizle
src/hooks/          useCoupleTable: çiftin verisini yükler ve canlı tutar
src/lib/db.ts       ekle/güncelle/sil yardımcıları
src/lib/recurrence.ts tekrarlayan etkinlik ve geri sayım hesapları
src/lib/supabase.ts istemci + Türkçe hata mesajları
src/providers/      oturum, profil ve eş bilgisi (canlı güncellenir)
supabase/migrations SQL şeması, RLS politikaları, eşleşme fonksiyonları
```
