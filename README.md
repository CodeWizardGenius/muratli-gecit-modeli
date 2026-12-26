# Muratlı 3B geçit modeli

Demiryolunun ikiye böldüğü Muratlı (Tekirdağ) için alt geçit önerisi. Gerçek harita verisi üzerinde gezilebilen 3B model.

Canlı sayfa: https://codewizardgenius.github.io/muratli-gecit-modeli/

Bu bir ön tasarım önerisidir. TCDD, belediye veya başka bir kurumun onayladığı resmî bir proje değildir. "Ön tasarım önerisi, onaylı proje değildir" ibaresi sitede her adımda ve paylaşım açıklamalarında yer alır. Hazırlayan: Barış Karapelit.

## Çalıştırma

Derleme gerekmez. Klasörü bir web sunucusuyla açmak yeterli:

```
python3 -m http.server
```

## Yöntem ve şeffaflık

- Yol, ray, geçit ve bina verisi OpenStreetMap'ten türetilmiştir; kat sayıları, çatılar, cephe renkleri, ağaçlar ve lambalar temsilidir. Bina sınırları 1–2 m yanılabilir; sonuç arazi ölçümü ve kadastro ile doğrulanmalıdır.
- Süre ve kuyruk rakamları 1.500 günlük simülasyondan gelir: günde 8.000–14.000 araç ve 17–28 tren varsayılmıştır. Ayrıntılar sitedeki "Neler gerçek, neler tahmin?" bölümündedir; simülasyon kodu da dahil tüm kod `app.js` içinde açıkça okunabilir.
- Sitede resmî kurum logosu, amblemi veya onay izlenimi veren görsel kullanılmaz.

## Koruma ve yayın ilkeleri

- `app.js` okunur ve açık tutulur; obfuscation yapılmaz. Kodun doğrulanabilir olması burada bir güven unsurudur. Gerekirse yalnızca standart minify uygulanabilir.
- Statik sitede rate limiting, istek imzalama veya sunucu taraflı bot koruması yoktur ve gereksizdir. Yapay zekâ botlarına yönelik yalnızca işaretçi tabanlı `robots.txt`/meta tercihleri kullanılır; kimliklendirme "ön tasarım önerisi, onaylı proje değildir" ibaresi, yazar kredisi, lisans ve atıfla yapılır.
- `index.html` içindeki `author` meta etiketi, canonical URL ve OpenStreetMap atıfları (sahnede ve alt bilgide) korunur.

## Yapay zekâ ile kopyalamaya karşı katmanlar

- Sayfada `robots: noai, noimageai`, `tdm-reservation: 1` ve Bingbot için `ai-training:disallow` / `ai-grounding:disallow` meta etiketleri bulunur.
- Depodaki `robots.txt`, yapay zekâ eğitim/tarama/yanıt botlarını reddeder; klasik arama motorlarını ve insan ziyaretçileri serbest bırakır.
- **Etkinleştirme:** `robots.txt` yalnızca alan adı kökünde okunur. Site `codewizardgenius.github.io/muratli-gecit-modeli/` alt yolunda yayımlandığı için aynı AI bot kuralları `CodeWizardGenius.github.io` kök deposundaki `robots.txt` dosyasına `/muratli-gecit-modeli/` yolu için eklendi. Bu depodaki `robots.txt` özel alan adı veya kök site olarak yayımlanırsa doğrudan geçerlidir.
- Hiçbir teknik sinyal veya robots kuralı kopyalamayı kesin olarak engelleyemez; kuralları yok sayan botlar, kullanıcı tarafından sayfanın yapıştırılması veya ekran görüntüsü alınması mümkündür. Bu nedenle lisans, görünür kredi ve atıf katmanları korunur.
- `noai`, `noimageai` ve `tdm-reservation` işaretleri bazı sağlayıcılar tarafından resmen belgelenmemiştir; bağlayıcı hukuki dayanak `LICENSE` dosyasındaki telif ve TDM kaydıdır.

## Kaynaklar ve lisanslar

- **Kod ve proje görselleri:** `index.html`, `app.js`, `favicon.svg`, `onizleme.jpg`, bu dokümantasyon ve `robots.txt` **tüm hakları saklıdır** (`LICENSE`). © 2026 Barış Karapelit. Yapay zekâ veya makine öğrenmesi modeli eğitimi, otomatik kopyalama ve metin/veri madenciliği izinli değildir. Bu lisans `site3d_data.json` verisini kapsamaz. Not: Depodaki önceki sürümler MIT lisansıyla yayımlanmıştır; bu değişiklik geçmiş sürümler için verilmiş MIT iznini geri almaz.
- **Harita verisi:** Yol, ray ve bina verisi © OpenStreetMap katkıcıları. `site3d_data.json` bu veriden türetilmiş bir veritabanıdır ve Open Database License (ODbL) 1.0 ile paylaşılır: https://www.openstreetmap.org/copyright — ODbL kapsamındaki veriyi paylaşırken atıf ve aynı lisansla paylaşım koşulları geçerlidir. ODbL bu verinin atıf ve aynı lisans koşuluyla kopyalanıp paylaşılmasına izin verdiği için `site3d_data.json` üzerinde ayrıca yapay zekâ yasağı uygulanamaz.
- **three.js r128 ve OrbitControls:** MIT, `three-LICENSE.txt`
- **Overpass yazı tipi:** SIL Open Font License 1.1, `overpass-LICENSE.txt`
