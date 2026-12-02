# İkimiz — Uygulama Geliştirme Dokümanı

> Ece'nin hazırladığı ürün dokümanı (kaynak metin). Geliştirme bu dokümana göre yapılır.

## 1. Uygulamanın amacı

İkimiz, iki partnerin günlük hayatlarını birlikte düzenleyebileceği ve ortak anılarını biriktirebileceği bir mobil uygulamadır. Bir çift, aynı uygulama içinde hafta sonu planı yapabilir, alışveriş listesi tutabilir, fotoğraflarını saklayabilir, günün şarkısını paylaşabilir ve birbirine küçük notlar bırakabilir.

Uygulamanın ana ekranı Bugün adında, çifte ait bir yuva hissi vermelidir. Kullanıcı uygulamayı açtığında yaklaşan planını, partnerinin ruh hâlini, son notu veya ortak bitkinin durumunu hızlıca görebilmelidir.

Uygulama Türkçe, iOS ve Android telefonlarda kullanılabilir olmalıdır. Tabletlerde ekran genişliğine uygun yerleşim kullanılmalıdır.

## 2. Hesap açma ve ortak alan kurma

### İlk açılış

Kullanıcı uygulamayı ilk kez açtığında hesap oluşturabilir, hesabına giriş yapabilir veya cihazındaki deneme alanını kullanabilir. İlk açılışta örnek isim, ilişki tarihi, liste veya fotoğraf eklenmemelidir.

Deneme alanında kullanıcı takvim, not ve liste gibi özellikleri kendi cihazında deneyebilir. Bu alanda oluşturulan kayıtlar cihazda kalır. Kullanıcı daha sonra hesap açarsa deneme kayıtları ortak alana kendiliğinden taşınmaz. Deneme sırasında partnerine bir içerik gönderildiği izlenimi verilmemelidir.

### Hesap ve profil

Kullanıcı görünen adı, e-posta adresi ve parolasıyla hesap oluşturur. E-posta doğrulaması gerekiyorsa, uygulama hangi adımı tamamlaması gerektiğini söyler. Parolasını unutan kişi e-posta yoluyla yeni parola belirleyebilir.

Kullanıcı kendi görünen adını Ayarlar'dan düzenler. Partnerinin adı, partnerinin profilinden gelir. İlişki başlangıç tarihi, eşleşme tamamlandıktan sonra iki partnerin de değiştirebildiği ortak bir ayardır.

### Partnerle eşleşme

1. Kullanıcılardan biri Ayarlar → Partnerle eşleş bölümünden altı karakterli davet kodu oluşturur.
2. Kodu kopyalayıp veya telefonun paylaşım menüsünü kullanıp partnerine gönderir.
3. Partneri kendi hesabından kodu girer ve daveti kabul eder ya da reddeder.
4. Davet kabul edilince iki kişinin ortak alanı açılır. İkisi de aynı planları, listeleri ve ortak kayıtları görür.
5. Daveti gönderen kişi, bekleyen daveti iptal edebilir veya yeni bir kod oluşturabilir. Kod 24 saat geçerli olmalıdır.

Hatalı, süresi geçmiş veya iptal edilmiş kod girildiğinde kullanıcı sebebini anlayabilmelidir. Bir hesap aynı anda yalnızca bir partnerle eşleşebilir.

### Ortak içerik kuralı

Ortak alana eklenen plan, liste, fotoğraf, not ve diğer içerikleri iki partner de görebilir, düzenleyebilir ve silebilir. Örneğin bir alışveriş listesini ilk oluşturan kişi sen olsan da partnerin listeye madde ekleyebilir veya tamamlanan maddeleri işaretleyebilir.

Günlük şarkı ve ruh hâli paylaşımında kimlerin ne paylaştığı gösterilir. Her partnerin aynı gün kendi paylaşımını yapabilmesi gerekir. Davetler, oturum bilgileri ve bir kişiye gelen bildirimler ilgili hesaba aittir.

## 3. Ana gezinme

Alt menüde beş sekme bulunur.

| Sekme | Kullanım amacı |
|---|---|
| Bugün | İlişki sayacı, ortak yuva, son paylaşımlar ve yaklaşan planlar. |
| Kategoriler | Uygulamadaki bütün içerik alanlarına erişim. |
| Takvim | Seçili gündeki planları görme ve etkinlik ekleme. |
| Bildirimler | Davet, öpücük ve ortak alandaki gelişmeleri görme. |
| Ayarlar | Profil, eşleşme, ilişki tarihi, görünüm ve oturum işlemleri. |

Kategoriler ekranında her özellik, adı ve renkli dairesel ikonuyla gösterilir. Kullanıcı yukarıdaki arama alanından kategori adını arayabilir. Telefon ekranında üç sütun kullanılabilir. Geniş ekranlarda daha fazla kategori yan yana gösterilebilir.

Bir kategori açıldığında kullanıcı kayıtları görebilmeli, desteklenen kategorilerde yeni kayıt ekleyebilmeli ve geri dönebilmelidir. Kayıt yoksa ekran, buraya ne eklenebileceğini anlatan kısa bir örnek ve ilgili eylemi göstermelidir.

## 4. Bugün ekranı

### Selamlama, ilişki süresi ve çift fotoğrafı

Ekranın üstünde günün tarihi ve saate uygun bir selamlama yer alır. Örneğin "Günaydın, Deniz". İlişki başlangıç tarihi girildiyse hemen altında birlikte geçen gün, saat, dakika ve saniye görünür. Sayaç açık ekranda güncellenir.

Sağ üstte yuvarlak bir çift fotoğrafı bulunur. Kullanıcı fotoğrafa dokunarak büyük hâlini görebilir, değiştirebilir veya kaldırabilir. Eşleşmiş çiftin ortak fotoğrafı iki cihazda da aynı görünmelidir. Fotoğraf kütüphanesi izni, kullanıcı bir fotoğraf seçmek istediğinde istenir.

### Manzara ve raf

Selamlamanın altında kompakt bir yatay manzara bulunur. Manzara sabah, gündüz, akşam ve geceye göre değişir. Önünde bitki, raf ve kitaplar görünür. Sahne ekranın tamamını kaplamadan özet kartlarına yer bırakmalıdır. Kitaplar rafın üzerinde durmalı ve bitki dalları kitaplara dokunmayı zorlaştırmamalıdır.

- Bitkiye dokunmak sulama ve bitki durumunu açar.
- Kitaplara dokunmak ortak okuma listesini açar.
- Güvercine dokunmak teslim edilmiş gelen mektubu açar.

Manzaranın altında kartları düzenle, öpücük gönder, mektup ve Aşkım nerdesin? eylemleri bulunur.

### Özet kartları

Bugün ekranı, kategori adlarıyla birlikte o kategorideki güncel içeriği de gösterir.

| Kart | Bugün ekranında gösterilen bilgi |
|---|---|
| Yaklaşanlar | En yakın planın adı, tarihi, varsa saati ve konumu. Bu hafta başka planlar varsa toplam sayı. |
| Partnerinden Not | Partnerin bıraktığı en son notun kısa önizlemesi. Dokununca not açılır. |
| Ruh Halim | İki partnerin bugünkü emojisi ve duygu etiketi. |
| Listeler | Son listenin adı ve kaç maddenin tamamlandığı. |
| Kitaplar | Ortak okuma listesinden son kayıt veya sıradaki kitap. |
| Günün Şarkısı | İki partnerin bugünkü seçimleri. Birinin seçimi eksikse şarkı eklemeye giden eylem. |
| Galeri | Son eklenen fotoğraflardan küçük polaroid önizlemeleri. |
| Diğer kategoriler | Kategoriye göre en son kayıt ya da kayıt sayısı. |

Yaklaşanlar, bugünü ve sonraki altı günü kapsar. Takvim etkinliklerini, doğum günlerini ve yıl dönümlerini birlikte hesaplar. Yaklaşan kayıt yoksa kart gizlenebilir. Etkinlik varsa en yakın tarih üstte gösterilir. Dokununca ilgili gün veya özel gün açılır.

### Kartları düzenleme

Kullanıcı istediği kartı ayrı ayrı gösterebilir veya gizleyebilir. Sıra, yukarı ve aşağı oklarıyla değiştirilebilir. Bu işlem kullanıcının Bugün ekranını değiştirir. Örneğin bir kişi Galeri kartını gizlerken diğeri kendi ekranında göstermeye devam edebilir. Galeri'ye Kategoriler sekmesinden her zaman ulaşılabilir.

## 5. Kategoriler ve kullanım akışları

### 5.1 Takvim

Takvim aylık görünümle açılır. Haftalar pazartesi başlar. Etkinlik bulunan günlerde küçük bir işaret görünür. Kullanıcı bir güne dokunduğunda o günün planları takvimin altında listelenir. Önceki ve sonraki aya geçilebilir ve Bugüne dön düğmesiyle mevcut güne dönülebilir.

Yeni etkinlikte başlık ve tarih girilir. Saat, konum ve açıklama isteğe bağlıdır. Yeni kayıt açıldığında tarih seçili günden gelir. Saat seçilmezse etkinlik Tüm gün olarak kaydedilir. Aynı günün tüm gün etkinlikleri saatli etkinliklerden önce, saatli olanlar kendi saat sırasıyla görünür.

Örnek: Cuma günü seçilip "Birlikte kahve" başlığı, 19.30 saati ve "Kadıköy" konumu yazılır. Kayıt iki partnerin de takviminde görünür ve tarihi yaklaşınca Bugün ekranına gelir.

### 5.2 Özel Günler

Kullanıcı başlık, tarih ve isteğe bağlı açıklama yazar. Ardından üç türden birini seçer:

- Doğum günü: Her yıl tekrar eder.
- Yıl dönümü: Her yıl tekrar eder.
- Diğer: Seçilen tarihte bir kez görünür.

Tekrarlayan bir özel günün geçmiş tarihinden sonraki geçerli yıl dönümü hesaplanır. Örneğin 2022'de başlayan bir ilişki için her yıl ayrı bir yıl dönümü kaydı açmaya gerek kalmaz. 29 Şubat tarihli bir kayıt, şubatın 28 gün çektiği yıllarda 28 Şubat'ta gösterilir.

### 5.3 Listeler

Alışveriş, izlenecek filmler, seyahatte alınacaklar veya birlikte yapılacaklar gibi listeler oluşturulabilir. Kullanıcı listeye bir ad verir ve maddelerini yazar.

Liste kapalıyken adı ve ilerleme durumu görünür. Açıldığında maddeler tek tek işaretlenebilir. Yeni madde eklenebilir, mevcut madde düzenlenebilir veya silinebilir. Örneğin partnerlerden biri markette Süt maddesini işaretlediğinde diğer partner de listenin güncel durumunu görür.

### 5.4 Kitaplar

Rafa dokunarak veya Kategoriler'den açılan ortak okuma listesidir. Kullanıcı kitap adı, isteğe bağlı yazar ve kısa bir not ekleyebilir. Kitap okunacak, okunuyor veya okundu olarak işaretlenebilir. İki partner de kayıtları güncelleyebilir. Bugün ekranından Kitaplar'a tek dokunuşla geçilebilir.

### 5.5 Not Defteri

Başlık ve metin içeren uzun ortak notlar için kullanılır. Örneğin tatil planı, tarif veya taşınma fikri yazılabilir. Kayıtlar listede başlıklarıyla kapalı görünür. Başlığa dokunmak notu açar. Kalem simgesi düzenlemeyi, çöp kutusu silme onayını açar.

### 5.6 Dokümanlar ve bağlantılar

Kullanıcı bir bağlantı veya dosya ekleyebilir.

- Bağlantı eklerken görünen ad ve web adresi yazılır. Geçerli http ve https adresleri açılabilir, kopyalanabilir ve düzenlenebilir.
- Dosya eklerken kullanıcı telefonundan PDF, Word belgesi veya desteklenen bir görsel seçer. Yüklemeden önce görünen adı onaylar. Dosya kartında ad, tür, boyut ve tarih gösterilir. İki partner de dosyayı açabilir, indirebilir, yeniden adlandırabilir veya silebilir.

Dosya seçimi ile kaydetme ayrı adımlar olmalıdır. Yükleme sürerken ilerleme veya bekleme durumu, başarısız olursa hata gösterilmelidir. Ortak dosyalara çiftin üyeleri erişebilmelidir.

### 5.7 Galeri

Kullanıcı telefonundan bir fotoğraf seçer, isterse kırpar, bir başlık ve açıklama ekler. Fotoğrafta çekim tarihi bulunuyorsa forma alınır. Kullanıcı tarihi elle de girebilir veya düzeltebilir.

Galeri, fotoğrafları kompakt polaroid kartlarda gösterir. Kartın altında başlık ve varsa çekim tarihi yer alır. Fotoğrafa dokununca büyük görünüm açılır. Bu görünümden düzenleme ve silme işlemlerine ulaşılabilir. Ortak galeriye yüklenen fotoğraflar iki partnerin cihazında da görünür.

### 5.8 Sesli Anılar

Kullanıcı Kayıt başlat düğmesine dokununca mikrofon izni istenir. Kayıt durdurulabilir ve kaydetmeden önce dinlenebilir. Kullanıcı bir başlık yazarak sesli anıyı ortak alana ekler. Kayıt süresi en fazla üç dakikadır. İki partner de kaydı dinleyebilir, başlığını düzenleyebilir veya silebilir.

Mikrofon izni verilmezse ekran durumu açıklamalıdır. Kullanıcı uygulamanın diğer bölümlerini kullanmaya devam edebilmelidir.

### 5.9 Görevler

Kullanıcı görev başlığı ve isteğe bağlı açıklama ekler. Bir görev tamamlanınca yanındaki kutu işaretlenir ve başlığı üstü çizili görünür. İki partner de görevi tamamlayabilir veya yeniden açabilir. Ekranın üstünde toplam ve tamamlanan görev sayıları gösterilir.

### 5.10 Partnerinden Not

Kısa, romantik veya gündelik bir mesaj bırakmak için kullanılır. Kullanıcı en fazla 140 karakter yazabilir. İsteğe bağlı emoji ve arka plan seçimi yapılabilir.

Not, alıcının Bugün ekranına düşer ve geçmişte saklanır. Örneğin "Eve gelirken kahve alacağım, seni düşündüm" yazılabilir. Alıcı nota dokunduğunda tam metni, göndereni ve gönderilme zamanını görür. Okunma bilgisi gösterilecekse, not gerçekten açıldığında işaretlenmelidir.

### 5.11 Güvercinli Mektup

Kullanıcı kısa nottan daha uzun bir mektup yazar ve gönderir. Geçerli konum bilgisi varsa uygulama iki partner arasındaki mesafeden yaklaşık bir uçuş süresi hesaplar. Konum bilgisi yoksa uygulama bunu açıkça belirterek kısa bir varsayılan süre gösterebilir.

Gönderen ve alıcı manzarada güvercinin hareketini görebilir. Geçmiş ekranı Yolda veya Ulaştı durumunu gösterir. Mektup teslim süresi dolunca alıcı güvercine dokunarak metni açabilir. Okunan mektup geçmişte kalır. Alıcı, gönderimden önce mektubun metnini görmemelidir.

### 5.12 Günün Şarkısı

Her partner her gün bir şarkı seçebilir. Şarkı adı, sanatçı ve isteğe bağlı dinleme bağlantısı yazılır. Aynı gün kendi seçimini yeniden açan kişi mevcut şarkısını günceller. İki kişinin seçimleri yan yana bulunabilir.

Dinleme bağlantısı, ilgili müzik veya video uygulamasını açar. Günlük paylaşımın kimin seçimi olduğu anlaşılmalıdır.

### 5.13 Hediye Radarı

Kullanıcı bir hediye fikrini ad, açıklama, isteğe bağlı fiyat ve isteğe bağlı bağlantı ile kaydeder. Örneğin "Seramik kahve kupası, yaklaşık 500 TL" yazılabilir. Fikirler iki partnerin ortak alanında görünür.

### 5.14 Bilinmesi Gerekenler

Kısa ve önemli bilgileri saklar. Her kayıt bir başlık ve bir değer içerir. Örneğin Ayakkabı numarası → 38, Alerji → Fındık veya Sevdiği kahve → Sade filtre kahve. İki partner de bilgileri düzenleyebilir.

### 5.15 Gezdiğimiz Yerler

Birlikte gidilen bir şehir, ülke veya mekân kaydedilir. Ad, ziyaret tarihi, isteğe bağlı konum ve not eklenebilir. Yerler liste hâlinde görünür. Konumu olanlar haritada da işaretlenebilir. Harita açılmadığında kayıt listesi kullanılabilir kalmalıdır.

### 5.16 Birlikte Atılan Adımlar

Telefonun desteklediği adım sayımı kullanılır. Kullanıcı izin verdiyse ekran her partnerin bugünkü adım sayısını ve ortak toplamı gösterir. Örneğin Deniz 5.200 + Ege 6.100 = Birlikte 11.300 adım.

Cihaz desteklemiyorsa veya izin verilmezse durum açıklanmalıdır. Adım sayımı için partnerin yönünü paylaşma özelliğinin açılması gerekmez.

### 5.17 Ruh Halim

Her partner günde bir duygu ve isteğe bağlı en fazla 280 karakterlik kısa bir not paylaşabilir. Duygular şunlardır:

Harika 🤩 · İyi 😊 · İdare eder 😐 · Keyifsiz 😔 · Zorlanıyorum 😣 · Yorgunum 😴 · Enerjik 💪 · Kızgın 😡 · Sıkılmış 😒

Kullanıcı gün içinde kendi duygusunu değiştirebilir. Bu işlem aynı güne ikinci bir kayıt açmadan mevcut paylaşımı günceller. Ekranın üstünde bugünkü iki paylaşım, altında son 30 günün geçmişi görünür.

## 6. Ortak yuvanın etkileşimleri

### Ortak bitki

Çift Kalp kalbe karşı, Menekşe veya Kaktüs seçebilir. Seçilen bitki iki partnerin Bugün ekranında da görünür. Bitkiye dokununca büyüme aşaması, bugün kaç kişinin suladığı ve Biraz su ver düğmesi açılır.

Her partner günde bir kez sulayabilir. İkisi de suladığında 2/2 görünür. Bitki filizden başlayıp birkaç aşamada büyür. Düzenli sulama büyümeyi hızlandırır. Bir süre susuz kalırsa görünümü kademeli olarak solar. Yeniden sulanınca toparlanır. Farklı bir tür seçilirse kullanıcı yeni bitkinin filizden başlayacağını anlayabilmelidir.

### "Aşkım nerdesin?"

Bu eylem, iki partnerin telefonlarını kullanırken birbirinin hangi yönde olduğunu ve aralarındaki yaklaşık mesafeyi görmesini sağlar.

1. Kullanıcı düğmeye dokunur. Konum izni gerekiyorsa bu anda istenir.
2. Bir taraf paylaşımı açtıysa düğme mavi olur ve diğer tarafın katılması beklenir.
3. İki taraf da açtıysa düğme yeşil olur. Ok partnerin yönünü, yanındaki metin mesafeyi gösterir.
4. Telefon pusulası yoksa yönün kuzeye göre gösterildiği belirtilir. Partnerler çok yakınsa Yan yanasınız yazısı gösterilebilir.
5. Kullanıcı düğmeye tekrar dokunarak paylaşımı durdurabilir. Uygulama arka plana geçince gönderim durur. Eski konum güncelmiş gibi gösterilmez.

Konum servisi kapalı veya izin reddedilmişse kısa bir açıklama gösterilir. Uygulama açıldığı anda konum izni istememelidir.

### Öpücük

Kullanıcı Bugün ekranındaki 💋 düğmesine dokunduğunda partnerine bir öpücük gönderir. Gönderen, işlemin başarılı olduğunu görür. Alıcının uygulaması açıksa büyük bir öpücük animasyonu gösterilir. Kullanıcı animasyonu kapatınca kaldığı ekrana döner. Aynı öpücük cihazda tekrar tekrar animasyon açmamalıdır. Alıcı öpücüğü Bildirimler'de de görebilmelidir.

## 7. Bildirimler ve Ayarlar

### Bildirimler

Bildirim listesinde ne olduğu, ne zaman olduğu ve gerekiyorsa kimin gönderdiği görünür. Başlıca olaylar:

- Partner davetinizi kabul etti.
- Partnerin sana bir öpücük gönderdi.
- Partnerin sana bir not bıraktı.
- Mektubun ulaştı.
- Ortak alana bir kayıt eklendi veya mevcut kayıt değişti.

Okunmamış bildirim sayısı alt menüde görülebilir. Kullanıcı bildirime dokunduğunda ilgili notu, mektubu veya kategori ekranını açabilmelidir. Kendi yaptığı bir düzenleme, partnerinden gelmiş bir işlem gibi kendisine bildirilmemelidir. Telefon bildirim izni kapalı olsa da uygulama içindeki liste kullanılabilmelidir.

### Ayarlar

Ayarlar ekranından kullanıcı görünen adını düzenleyebilir, ilişki başlangıcını ayarlayabilir, davet oluşturabilir veya eşleşme durumunu görebilir. Bugün kartları ve bitki seçim ekranı buradan da açılabilir.

Oturumu kapat, eşleşmeyi sonlandır ve hesabı sil farklı işlemler olarak sunulmalıdır. Eşleşmeyi sonlandırmadan önce ortak alana erişimin iki kişi için de sona ereceği açıklanır ve onay istenir. Hesap silme ekranı da işlemin hesaba ve ortak alana etkisini onaydan önce anlatmalıdır.

## 8. Görsel tasarım ve ortak kullanım kuralları

Görsel tema Ortak Yuva — serin alt tonlar. Açık serin gri sayfa zemini, koyu lacivert metin, petrol yeşili ana vurgu ve Manrope yazı tipi kullanılır. Kartlar yumuşak köşeli, ince sınırlı ve okunaklı olur. Kategorilerin renkleri kendi kimliklerini taşır. Örneğin Takvim mavi, Özel Günler vişne, Listeler orman yeşili, Not Defteri mat sarı, Galeri koyu mor, Partnerinden Not gül pembesi ve Ruh Halim açık lavanta. Kategori rengi, Bugün kartı ile kategori ekranında tutarlı kullanılmalıdır. Ekran, rengi ayırt etmekte zorlanan kullanıcılar için de isim ve ikonla anlaşılır kalmalıdır.

Uygulamanın her bölümünde şu davranışlar geçerli olmalıdır:

- **Ekleme ve düzenleme:** Yalnızca o kayda gerekli alanlar gösterilir. Hata varsa sorun ilgili alanın yanında anlaşılır bir dille yazılır.
- **Silme:** Onay penceresinde hangi kaydın silineceği ve ortak alandan kaldırılacağı belirtilir.
- **Yükleme:** Kullanıcı işlemin sürdüğünü görür. Başarı mesajı, işlem tamamlanınca gösterilir.
- **Yenileme:** Partnerin kaydettiği değişiklik açık uygulamaya yansır. Bağlantı geri geldiğinde güncel kayıtlar yeniden alınır.
- **Aynı anda düzenleme:** İki kişi aynı kaydı değiştirdiğinde eski bir form, daha yeni kaydı sessizce ezmemelidir. Kullanıcı güncel kaydı açıp devam edebilmelidir.
- **Tarih:** Bugün, tüm gün etkinlikleri ve günlük paylaşımlar cihazın takviminde doğru güne denk gelmelidir.
- **Geçici pencereler:** Öpücük, fotoğraf, mektup veya onay penceresi açıkken arkadaki düğmelere yanlışlıkla dokunulmamalıdır.
- **Telefon ve tablet:** Dikey ve yatay kullanımlarda metin, kart ve düğmeler ekran dışına taşmamalıdır.
