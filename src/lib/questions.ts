/* Günün Sorusu: ikinize aynı gün aynı soru; liste bitmeden soru tekrar etmez. */

export const QUESTIONS: string[] = [
  "Birlikte geçirdiğimiz en sevdiğin gün hangisiydi?",
  "Beni ilk gördüğünde aklından ne geçti?",
  "Önümüzdeki yıl birlikte mutlaka yapmak istediğin bir şey ne?",
  "Seni en çok güldüren anımız hangisi?",
  "Bir gün hiç plan yapmadan geçirsek nereye giderdik?",
  "Benim hangi alışkanlığım seni gülümsetiyor?",
  "Çocukluğundan bana hiç anlatmadığın bir anı var mı?",
  "Bugün seni mutlu eden küçük bir şey neydi?",
  "Birlikte yaşamak istediğin ideal bir pazar sabahını anlat.",
  "Hangi şarkı seni bana hatırlatıyor?",
  "Sence ilişkimizin en güçlü yanı ne?",
  "Birlikte öğrenmek istediğin yeni bir şey var mı?",
  "Hayalindeki tatil nasıl olurdu?",
  "Benden öğrendiğin bir şey ne?",
  "Zor bir günde sana en iyi gelen şey ne?",
  "Beş yıl sonra bir akşamımızı nasıl hayal ediyorsun?",
  "En sevdiğin ortak fotoğrafımız hangisi, neden?",
  "Benim için yaptığın ama fark etmediğimi düşündüğün bir şey var mı?",
  "Birlikte izlediğimiz en iyi film ya da dizi hangisiydi?",
  "Bir süper gücün olsaydı ne olurdu, onu bizim için nasıl kullanırdın?",
  "Bu hafta sana kendini sevilmiş hissettiren an neydi?",
  "Hangi yemeği birlikte yapmayı denemek istersin?",
  "Seni en iyi anlatan üç kelime ne olurdu?",
  "Beni üç kelimeyle anlat.",
  "İlk buluşmamızdan aklında en çok kalan şey ne?",
  "Birbirimize yazacağımız bir mektupta ilk cümle ne olurdu?",
  "Sence birbirimize en çok neyi öğrettik?",
  "Hiç gitmediğin ama merak ettiğin bir şehir hangisi?",
  "Birlikte başlatabileceğimiz küçük bir gelenek ne olabilir?",
  "Mükemmel bir randevu gecesi nasıl olurdu?",
  "Seni en çok neyin sakinleştirdiğini biliyor muyum sence?",
  "Hayatında minnettar olduğun üç şey ne?",
  "Benimle ilgili en sevdiğin küçük detay ne?",
  "Bir gün yer değiştirsek ilk ne yapardın?",
  "Birlikte gülüp en çok eğlendiğimiz yer neresiydi?",
  "Bu yıl kendinle ilgili gurur duyduğun bir şey ne?",
  "Sana göre ideal bir doğum günü kutlaması nasıl olur?",
  "Birlikte bir işe girişsek ne yapardık?",
  "Hangi konuda bana daha çok güvenmeni isterim sence?",
  "En sevdiğin mevsim hangisi, bizimle ilgili en güzel anısı ne?",
  "Hiç söylemediğin ama bana söylemek istediğin bir teşekkür var mı?",
  "Bir haftalığına her şeyi bırakabilsek nereye kaçardık?",
  "Ailemizde devam ettirmek istediğin bir alışkanlık hangisi?",
  "Kendini en çok evde hissettiğin an hangisi?",
  "Birlikte okumak istediğin bir kitap var mı?",
  "Gelecekteki evimizde mutlaka olmasını istediğin bir şey ne?",
  "Seni en son ne şaşırttı?",
  "Birbirimizden ayrı geçirdiğimiz bir günde beni en çok ne zaman düşündün?",
  "Hangi yetimi daha çok kullanmamı isterdin?",
  "Bizi bir film olarak anlatsalar türü ne olurdu?",
  "Çocukken olmak istediğin meslek neydi?",
  "Sence en iyi ekip olduğumuz an hangisiydi?",
  "Bana bir şarkı ithaf etsen hangisi olurdu?",
  "Tartıştığımızda sana en iyi gelen şey ne?",
  "Bu ay birlikte denemek istediğin yeni bir şey ne?",
  "En sevdiğin kokuyu ve sana neyi hatırlattığını anlat.",
  "Hayatında dönüm noktası dediğin bir an var mı?",
  "Benimle tanışmadan önce aşkı nasıl hayal ederdin?",
  "Birlikte gördüğümüz en güzel manzara hangisiydi?",
  "Bir gün tamamen benim yerime karar versen bugünü nasıl geçirirdik?",
  "Seni en çok motive eden şey ne?",
  "Birlikte yaşlandığımızı hayal edince aklına ilk ne geliyor?",
  "Bu hafta benden bir dileğin olsa ne olurdu?",
  "Kendine söylemek istediğin güzel bir söz ne?",
  "Benim hangi yemeğimi ya da tercihimi hiç anlamıyorsun?",
  "Birlikte bir hobi edinsek ne olurdu?",
  "En son ne zaman ağlayana kadar güldün?",
  "Hangi anımızı tekrar yaşamak isterdin?",
  "İlişkimizde en çok değer verdiğin şey ne?",
  "Birbirimizi daha iyi anlamak için ne yapabiliriz?",
  "Bir gün sadece ikimiz için bir şarkı yazsak adı ne olurdu?",
  "Seni rahatlatan bir sabah rutini var mı?",
  "Bugün bana ne söylemek isterdin ama söylemedin?",
  "Bir ülkeye taşınma şansımız olsa nereyi seçerdin?",
  "Sevdiğini göstermenin en sevdiğin yolu ne?",
  "Sana sürpriz yapsam en çok neye sevinirdin?",
  "Hangi küçük şey sana bütün günü güzel geçiriyor?",
  "Beraber yaptığımız en çılgınca şey neydi?",
  "Gelecek yıl bu zamanlar nerede olmak istersin?",
  "Bir resim çizseydin bizi nasıl çizerdin?",
  "Bana öğretmek istediğin bir şey var mı?",
  "Arkadaşlarına beni nasıl anlatıyorsun?",
  "Hangi geleneksel bayram ya da günü birlikte farklı kutlamak isterdin?",
  "Seni en çok yoran şey ne ve nasıl destek olabilirim?",
  "Birlikte yapılacaklar listemize eklemek istediğin üç şey ne?",
  "Bir gün tüm telefonları kapatsak ne yapardık?",
  "Hayatının şarkısı hangisi?",
  "Sence birbirimize en çok hangi konuda benziyoruz?",
  "Sence en çok hangi konuda farklıyız ve bu neden güzel?",
  "Unutamadığın bir iltifat var mı?",
  "Birlikte gittiğimiz yerlerden hangisine tekrar dönmek istersin?",
  "Bugün kendine iyi davrandın mı? Nasıl?",
  "Gelecekte birlikte bir yere gönüllü olsak nereyi seçerdin?",
  "En sevdiğin tatlı hangisi, en son ne zaman yedin?",
  "Bir süreliğine başka bir dönemde yaşasak hangi yılı seçerdin?",
  "Bu ilişkide kendinle ilgili neyi keşfettin?",
  "Seni en iyi anlatan film karakteri kim?",
  "Birbirimize verdiğimiz en güzel hediye neydi?",
  "Yarın sabah uyandığımızda seni ne mutlu ederdi?",
  "Birlikteliğimizi bir kelimeyle anlat.",
];

function dayNumber(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/** O günün sorusu: çift başına farklı başlangıç, her gün bir sonraki soru. */
export function questionIndexFor(dateISO: string, coupleId: string, total = QUESTIONS.length): number {
  const n = dayNumber(dateISO) + (hash(coupleId) % total);
  return ((n % total) + total) % total;
}

export function questionText(index: number): string {
  return QUESTIONS[index] ?? "Bugün aklından geçen güzel bir şeyi paylaş.";
}
