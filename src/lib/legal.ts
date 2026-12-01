/*
 * KVKK Aydınlatma Metni ve Gizlilik Politikası.
 * ⚠️ Yayından önce: [doldurulacak] alanları doldurulmalı ve metinler bir hukukçuya
 * kontrol ettirilmelidir. Bu metinler taslaktır.
 */

export const VERI_SORUMLUSU = {
  ad: "[doldurulacak: veri sorumlusunun adı / şirket unvanı]",
  adres: "[doldurulacak: adres]",
  eposta: "[doldurulacak: başvuru e-posta adresi]",
};

export const LEGAL_UPDATED = "2 Aralık 2026";

export type LegalSection = { title: string; body: string };

export const AYDINLATMA: LegalSection[] = [
  {
    title: "Veri sorumlusu",
    body: `6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") uyarınca kişisel verileriniz, veri sorumlusu sıfatıyla ${VERI_SORUMLUSU.ad} (${VERI_SORUMLUSU.adres}) tarafından aşağıda açıklanan kapsamda işlenmektedir.`,
  },
  {
    title: "İşlenen kişisel veriler",
    body:
      "• Kimlik ve iletişim: adınız, e-posta adresiniz.\n" +
      "• Hesap güvenliği: parolanız (yalnızca şifrelenmiş/özetlenmiş hâliyle), oturum ve giriş kayıtları.\n" +
      "• Uygulama içeriği: eşinizle paylaştığınız planlar, listeler, notlar, ruh hâli kayıtları, öpücükler, anılar, birliktelik tarihi ve fotoğraflar.\n" +
      "• Cihaz bilgileri: bildirim gönderebilmek için cihazınızın bildirim anahtarı ve işletim sistemi türü.",
  },
  {
    title: "İşleme amaçları",
    body: "Kişisel verileriniz; hesabınızın oluşturulması ve yönetilmesi, eşinizle eşleştirilmeniz, uygulama içeriğinin ikiniz arasında saklanması ve senkronize edilmesi, size ve eşinize bildirim gönderilmesi, hesap ve veri güvenliğinin sağlanması ile talep ve şikâyetlerinizin yanıtlanması amaçlarıyla işlenir.",
  },
  {
    title: "Hukuki sebepler",
    body:
      "Verileriniz KVKK m.5/2-(c) uyarınca uygulama hizmetinin sunulması (sözleşmenin kurulması ve ifası), m.5/2-(ç) uyarınca hukuki yükümlülüklerin yerine getirilmesi ve m.5/2-(f) uyarınca temel hak ve özgürlüklerinize zarar vermemek kaydıyla meşru menfaatimiz (ör. güvenlik kayıtları) hukuki sebeplerine dayanılarak işlenir.\n\n" +
      'Ruh hâli kayıtlarında "hasta" seçeneği gibi sağlığa ilişkin olabilecek bilgileri paylaşmanız tamamen isteğe bağlıdır. [doldurulacak: özel nitelikli veriler için açık rıza alınıp alınmayacağı hukukçuyla netleştirilmeli.]',
  },
  {
    title: "Verilerin aktarılması",
    body:
      "Verileriniz yalnızca hizmetin sunulması için gerekli ölçüde ve şu hizmet sağlayıcılarla paylaşılır:\n" +
      "• Supabase (veritabanı, kimlik doğrulama ve dosya depolama; sunucular Avrupa Birliği - Frankfurt bölgesinde),\n" +
      "• Expo / 650 Industries (uygulama güncellemeleri ve bildirim iletimi; ABD),\n" +
      "• Apple ve Google (cihazınıza bildirim iletimi).\n\n" +
      "Bu aktarımların bir kısmı yurt dışına yapılmaktadır ve KVKK m.9'da öngörülen güvencelere (ör. standart sözleşmeler) uygun şekilde gerçekleştirilir. [doldurulacak: kullanılan aktarım mekanizması hukukçuyla netleştirilmeli.]\n\n" +
      "Eşinizle paylaştığınız içerik, uygulamanın doğası gereği eşiniz tarafından görülür.",
  },
  {
    title: "Toplama yöntemi",
    body: "Verileriniz, uygulamaya kayıt olurken ve uygulamayı kullanırken sizin tarafınızdan girilmesi ile cihazınızdan otomatik olarak (bildirim anahtarı) elektronik ortamda toplanır.",
  },
  {
    title: "Saklama süresi",
    body:
      "• Verileriniz hesabınız açık olduğu sürece saklanır.\n" +
      "• Eşleşmenizi bitirdiğinizde ortak veriler 30 gün saklanır, ardından kalıcı olarak silinir. Bu sürede eşleşmeyi geri alabilir ya da verilerinizi indirebilirsiniz.\n" +
      "• Hesabınızı sildiğinizde hesabınız, kişisel içerikleriniz (notlar, ruh hâlleri, öpücükler) ve profil fotoğrafınız hemen silinir. Eşinizle ortak içerikler (plan, liste, anı) eşinizin indirebilmesi için en fazla 30 gün daha saklanır.\n" +
      "• Yasal saklama yükümlülükleri saklıdır.",
  },
  {
    title: "Haklarınız (KVKK m.11)",
    body:
      "Kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini, KVKK m.7 çerçevesinde silinmesini veya yok edilmesini isteme, bu işlemlerin aktarıldığı üçüncü kişilere bildirilmesini isteme, münhasıran otomatik sistemlerle analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme ve kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz.\n\n" +
      `Verilerinizi uygulamadaki Profil > "Verilerimi indir" ile indirebilir, Profil > "Hesabımı sil" ile hesabınızı silebilirsiniz. Diğer talepleriniz için ${VERI_SORUMLUSU.eposta} adresine başvurabilirsiniz. Başvurular en geç 30 gün içinde ücretsiz olarak sonuçlandırılır.`,
  },
];

export const GIZLILIK: LegalSection[] = [
  {
    title: "Kısaca",
    body: "İkimiz, yalnızca sen ve eşin için tasarlanmış özel bir alandır. Paylaştıkların yalnızca ikinize görünür; verilerini satmayız, reklam için kullanmayız ve üçüncü kişilerle yalnızca uygulamanın çalışması için gereken ölçüde paylaşırız.",
  },
  {
    title: "Neleri topluyoruz",
    body: "Adın ve e-posta adresin; eşinle paylaştığın planlar, listeler, notlar, ruh hâlleri, öpücükler, anılar ve fotoğraflar; sana bildirim gönderebilmek için cihazının bildirim anahtarı.",
  },
  {
    title: "Kimler görebilir",
    body: "Paylaştığın her şeyi yalnızca sen ve eşleştiğin kişi görebilir. Bu, veritabanı düzeyindeki erişim kurallarıyla sağlanır; fotoğrafların herkese açık bir adreste durmaz.",
  },
  {
    title: "Nerede saklanıyor",
    body: "Veriler Supabase altyapısında, Avrupa Birliği (Frankfurt) sunucularında saklanır. Uygulama güncellemeleri ve bildirimler Expo, Apple ve Google üzerinden iletilir.",
  },
  {
    title: "Kontrol sende",
    body: "Profil ekranından verilerini istediğin zaman indirebilir, eşleşmeni bitirebilir (30 gün içinde geri alınabilir) ya da hesabını silebilirsin.",
  },
  {
    title: "Çocuklar",
    body: "İkimiz 18 yaşından küçükler için tasarlanmamıştır. [doldurulacak: yaş sınırı netleştirilmeli.]",
  },
  {
    title: "İletişim",
    body: `Sorular ve talepler için: ${VERI_SORUMLUSU.eposta}. Kişisel verilerinin nasıl işlendiğine dair ayrıntılar için KVKK Aydınlatma Metni'ne bakabilirsin.`,
  },
];
