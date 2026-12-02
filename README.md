# İkimiz

Bir çiftin günlük hayatını birlikte düzenleyip anılarını biriktirdiği mobil uygulama (Expo SDK 58 + Supabase).

## Kurulum

1. **Supabase projesi** oluştur → SQL Editor'da `supabase/migrations/` içindeki dosyaları numara sırasıyla (0001 … 0014) çalıştır.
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

Android APK: `npx eas-cli build --platform android --profile preview` (preview kanalındaki güncellemeleri alır).
Mağaza / geliştirme sürümünde harita için Google Maps API anahtarı gerekir (Expo Go'da gerekmez);
Android'de adım sayımı da yalnızca geliştirme/mağaza sürümünde çalışır.

`test:e2e` için `.env` dolu ve Supabase'de e-posta doğrulaması kapalı olmalı.
Bir vekil sunucu (proxy) arkasındaysanız `NODE_USE_ENV_PROXY=1 npm run test:e2e`.

## Yapı

Ürün dokümanı: `docs/uygulama-dokumani.md`. Telefonda deneme listesi: `docs/deneme-listesi.md`.

```
src/app/(tabs)/        Bugün · Kategoriler · Takvim · Bildirimler · Ayarlar
src/app/               kategori ekranları (listeler, ozel-gunler, ruh-halim, notlar, anilar,
                       jestler, ne-yapsak, ilklerimiz, bitki, kitaplar, mektup, nerdesin,
                       not-defteri, gorevler, sarki, hediye, bilgiler, dokumanlar,
                       sesli-anilar, yerler, adimlar, soru, harcamalar, yilimiz), eslestir, etkinlik,
                       bildirim-ayarlari, kartlar
src/app/(deneme)/      hesapsız deneme alanı (yalnızca cihazda takvim / not / liste)
src/components/        ui (tema), Text (Manrope), kartlar, sayaç, öpücük animasyonu
src/providers/         Auth (oturum, eşleşme durumu), Activity (Bildirimler), NotificationsBridge
src/lib/               supabase, db, categories, recurrence, upcoming, reminders, photos, ...
supabase/migrations/   SQL şeması, RLS, fonksiyonlar (sırayla çalıştırılır)
tests/                 birim ve uçtan uca testler
```
