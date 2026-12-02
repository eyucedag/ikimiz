# İkimiz · Telefonda deneme listesi

İki telefon ve iki hesapla (sen ve eşin) yapılır. Her adımda ✅ / ❌ işaretle; ❌ olanlarda ekran görüntüsü al.
Uygulamayı Expo Go'da aç: `exp://u.expo.dev/6d0fb1e3-3583-4131-8f52-2c356a4066cd?channel-name=preview`
(Yeni sürüm gelmesi için uygulamayı Expo Go'da kapatıp yeniden aç.)

## 1. Hesap ve giriş
- [ ] İlk açılışta tanıtım ekranları görünüyor, "Başla" ile girişe geçiliyor (ikinci açılışta tekrar çıkmıyor)
- [ ] Kayıt: ad, e-posta, parola (en az 8), parola tekrarı; Aydınlatma Metni onayı olmadan kayıt olunmuyor
- [ ] Aydınlatma Metni ve Gizlilik Politikası bağlantıları açılıyor, geri dönülüyor
- [ ] Yanlış parolayla giriş: "E-posta ya da parola hatalı" mesajı
- [ ] Çıkış yapıp tekrar giriş yapılabiliyor

## 2. Eşleşme
- [ ] Telefon A: "Kod oluştur" → 6 karakterlik kod ve geçerlilik süresi görünüyor
- [ ] "Kodu paylaş" paylaşma menüsünü açıyor
- [ ] Telefon B: yanlış kod → hata mesajı; birkaç yanlıştan sonra kalan hak uyarısı
- [ ] Telefon B: doğru kod (küçük harfle de olur) → ikisi de Bugün ekranına geçiyor (A'da elle yenilemeden)

## 3. Bugün
- [ ] Saate uygun selamlama ve eşin adı görünüyor
- [ ] Birliktelik tarihi girilince "X gündür birlikteyiz" ve yıl dönümü kartı çıkıyor
- [ ] Eşin ruh hâli ve son notu en üstte görünüyor; dokununca Biz açılıyor
- [ ] Bugünkü planlar ve açık listeler listeleniyor; "+ Plan ekle" çalışıyor
- [ ] (Pazar/Pazartesi) Haftalık özet kartı görünüyor
- [ ] (Eşin farklı saat dilimindeyse) Eşinin yerel saati görünüyor

## 4. Takvim
- [ ] Ay değiştirme okları ve "Bugün" çalışıyor; etkinlikli günlerde nokta var
- [ ] Etkinlik ekle: başlık, tarih okları, saat ("930" → 09:30), not
- [ ] Bitiş başlangıçtan önceyse hata veriyor
- [ ] "Her hafta" tekrarlı etkinlik sonraki haftalarda da görünüyor, 🔁 işareti var
- [ ] "Geri sayım kartı" açık etkinlik Bugün'de "X gün" kartı olarak çıkıyor
- [ ] Düzenle / sil çalışıyor; eşin telefonunda da anında değişiyor
- [ ] Eşin plan eklediğinde bildirim geliyor (uygulama açıkken/arka plandayken)
- [ ] Hatırlatma "15 dk önce" seçilen saatli plan için 15 dk önce bildirim geliyor (iki telefonda da)
- [ ] Tüm gün plan + "1 gün önce" → önceki akşam 20:00'de bildirim

## 5. Listeler
- [ ] Emojili liste oluşturuluyor ve açılıyor
- [ ] Madde ekle (klavyeden "Tamam" ile de), işaretle, basılı tutarak sil
- [ ] İşaretlenen maddede kimin işaretlediği yazıyor ("Sen" / eşin adı)
- [ ] "Temizle" tamamlananları siliyor; "Listeyi sil" çalışıyor
- [ ] Eşin telefonunda değişiklikler birkaç saniye içinde görünüyor
- [ ] Maddeye basılı tut → seçenekler: Kime (Ben/eşin/Kimse), Son gün (Bugün/Yarın/Hafta sonu/elle), Sil
- [ ] Eşine görev atayınca eşine bildirim gidiyor; Bugün'de "Görevlerin" bölümünde görünüyor
- [ ] Son tarihi geçmiş görev kırmızı görünüyor

## 6. Biz
- [ ] Ruh hâli seç + kısa not → iki taraf da görüyor; eşine bildirim gidiyor
- [ ] Jestler (💋 🤗 🥺 💭): dokununca animasyon, sayaç artıyor; eşine türüne göre bildirim gidiyor (aynı jesti art arda basınca tek bildirim)
- [ ] 🎡 Ne yapsak?: hazır fikirlerle başla, fikir ekle/sil (basılı tut), Çevir → çark işaretçinin gösterdiği fikirde duruyor
- [ ] Çıkan fikirde "Yaptık! Anı olarak kaydet" → anı formu başlık dolu açılıyor
- [ ] Not bırak → eşinde görünüyor ve bildirim geliyor; kendi notunu basılı tutup silebiliyorsun
- [ ] Bildirime dokununca ilgili sekme açılıyor

## 7. Anılar ve İlklerimiz
- [ ] Biz → Anılarımız: galeriden fotoğraflı anı ekle; kameradan çekip ekle
- [ ] Fotoğrafsız anı ekle
- [ ] Anılar yıllara göre gruplu; detay, düzenle (fotoğraf değiştir/kaldır), sil
- [ ] "İlklerimizden biri" işaretli anı İlklerimiz zaman tünelinde görünüyor
- [ ] Geçmiş yıllarda bugünün tarihli bir anı varsa Bugün'de "X yıl önce bugün" kartı
- [ ] Eşin fotoğrafı kendi telefonunda görebiliyor
- [ ] Çok sayıda anıda "Daha fazla" ile eski anılar yükleniyor

## 8. Profil
- [ ] Ad değiştir, parola değiştir
- [ ] Profil fotoğrafı ve çift fotoğrafı seç/değiştir/kaldır; Biz ve Bugün'de görünüyor
- [ ] Birliktelik tarihi (GG.AA.YYYY); gelecek tarih reddediliyor
- [ ] "Verilerimi indir" → paylaşma menüsü, JSON dosyası kaydedilebiliyor
- [ ] Bildirim ayarları: bir türü kapat → eşin o türü gönderince bildirim gelmiyor
- [ ] Sessiz saatler (ör. şu an dahil) → eşinden bildirim gelmiyor; kapatınca geliyor

## 9. Eşleşmeyi bitirme ve hesap silme (en sona bırak!)
- [ ] Eşleşmeyi bitir → ikisi de eşleşme ekranına düşüyor; bitirenin ekranında "Geri al" var, diğerinde yok
- [ ] "Verilerimizi indir" bitmiş eşleşmede de çalışıyor
- [ ] "Eşleşmeyi geri al" → veriler geri geliyor
- [ ] (Test hesabıyla) Hesabımı sil → iki onay; giriş ekranına dönülüyor; eşinde "hesabını sildi" uyarısı

## 10. Bağlantı
- [ ] İnternet kapalıyken açılış: "Bağlantı kurulamadı · Tekrar dene" ekranı
- [ ] İnternet kapalıyken kayıt denemesi anlaşılır bir hata veriyor

## Bilinen sınırlar (hata sayma)
- "Parolamı unuttum" e-postasındaki bağlantı Expo Go'da uygulamaya dönmüyor.
- Android'de Expo Go uygulama tamamen kapalıyken bildirim gösteremiyor.
- Davet bağlantısı Expo Go'da çalışmaz; kod ile eşleşilir.
