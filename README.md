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
- Statik sitede rate limiting, istek imzalama veya bot koruması yoktur ve gereksizdir. Kimliklendirme; "ön tasarım önerisi, onaylı proje değildir" ibaresi, yazar kredisi, lisans ve atıfla yapılır.
- `index.html` içindeki `author` meta etiketi, canonical URL ve OpenStreetMap atıfları (sahnede ve alt bilgide) korunur.

## Kaynaklar ve lisanslar

- **Kod ve proje görselleri:** `index.html`, `app.js`, `favicon.svg`, `onizleme.jpg` ve bu dokümantasyon MIT Lisansı ile paylaşılır (`LICENSE`). © 2026 Barış Karapelit. Bu lisans `site3d_data.json` verisini kapsamaz.
- **Harita verisi:** Yol, ray ve bina verisi © OpenStreetMap katkıcıları. `site3d_data.json` bu veriden türetilmiş bir veritabanıdır ve Open Database License (ODbL) 1.0 ile paylaşılır: https://www.openstreetmap.org/copyright — ODbL kapsamındaki veriyi paylaşırken atıf ve aynı lisansla paylaşım koşulları geçerlidir.
- **three.js r128 ve OrbitControls:** MIT, `three-LICENSE.txt`
- **Overpass yazı tipi:** SIL Open Font License 1.1, `overpass-LICENSE.txt`
