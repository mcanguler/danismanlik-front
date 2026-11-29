# Düzeltme Sonucu — duzelt.md

Tarih: 16 Ekim 2026 · Kapsam: Laravel backend (Next.js frontend ayrı repo, frontend işleri bu repoda yapılmadı).

Doğrulama: `vendor/bin/pint` ✔ · `composer types:check` (PHPStan) ✔ · `php artisan test` → 833 passed / 4 skipped.

---

## A) Düzeltilenler (backend)

### 1. Ürün modülü
- **Aynı varyasyon kombinasyonu iki kez eklenebiliyor** → Seçeneksiz (boş `option_ids`) varyasyonlar için de kopya engeli eklendi. `app/Services/ProductService.php` (`ensureSingleOptionPerField`). Seçenekli kombinasyon kontrolü zaten vardı.
- **"Tüm kayıtlar sıra 1" (galeri + dijital dosya sıralaması)** → Yeni galeri görseli ve dijital dosya artık otomatik artan `sort_order` alıyor (önceden hepsi `0`). `ProductService::addGalleryImage`, `ProductDownloadService::store`.
- **Dijital dosya alanı her dosya türünü kabul ediyor** → `StoreProductDownloadRequest`'e `mimes` allowlist eklendi (pdf, epub, zip, rar, doc(x), xls(x), ppt(x), txt, csv, mp3, mp4, mov, png, jpg, jpeg, webp).

### 2. Ürün kategorileri
- **Aynı isimli kategori eklenebiliyor** → `name` için `Rule::unique('product_categories','name')` (store/update, update kendi kaydını yok sayar). `Store/UpdateProductCategoryRequest`.
- **Pasif kategoriler ürün formunda seçilebiliyor** → `product_category_id` artık `is_active = true` şartına bağlı; güncellemede ürünün mevcut (pasifleşmiş) kategorisi korunur. `Store/UpdateProductRequest`.
- Not: Kategori silme guard'ı (kullanımda ise 409) zaten mevcuttu; backend doğru çalışıyor.

### 3. Satın alma akışı
- **Kupon hata mesajı İngilizce** → Tüm kupon/shared mesajları `lang/tr.json` içine Türkçe olarak eklendi (geçersiz, pasif, süresi dolmuş, limit, min. tutar, sepete uygun değil).
- **Randevu slotları 10 dk aralıkla örtüşüyor** → Slot adımı artık `hizmet süresi + mola` (örtüşme yok). `AvailabilityService`. 30/45 dk hizmetler için artık 09:00, 09:10 değil 09:00, 09:30/10:00 üretilir.
- **"Eğitime Hemen Kaydol" sözleşme onayını atlıyor** → Doğrudan `POST /v1/orders` artık aktif mesafeli satış sözleşmesi onayı zorunlu tutuyor ve sözleşmeyi siparişe snapshot'lıyor (sepet akışıyla aynı). `OrderService::create(requireContract: true)`, `StoreOrderRequest`, `OrderController::store`.

### 4/5. Randevu akışı
- **Uygun olmayan günler (örn. Pazar) tıklanabiliyor** → Availability yanıtına `is_working_day` alanı eklendi (kapalı gün ile dolu gün ayırt edilebilsin). `AvailabilityService::isWorkingDay`, `AvailabilityResource`, `ConsultantAvailabilityController`.
- **İptal edilen randevunun siparişi "Ödeme Bekleniyor" kalıyor** → Randevu iptal edilince bağlı **bekleyen** sipariş `CANCELLED` yapılıyor (stok/ödeme de düşer). `AppointmentService::cancelLinkedOrder`.
- **Randevu liste sıralaması rollere göre farklı** → `index()` ve `adminIndex()` aynı varsayılan sıralamayı (en yeni önce) kullanıyor; `?direction=asc|desc` ile kontrol edilebilir. `AppointmentController`.

### Eklenen regresyon testleri
`tests/Feature/Api/V1/BugfixRegressionTest.php` içine: seçeneksiz kopya varyasyon reddi, pasif kategori reddi, desteklenmeyen dijital dosya reddi, Türkçe kupon mesajı, iptalde sipariş iptali, doğrudan siparişte sözleşme zorunluluğu.
Güncellenen testler: `AvailabilityServiceTest`, `ConsultantAvailabilityTest`, `ProductCategoryTest` (eski/hatalı davranışı doğruluyorlardı).

---

## B) Bırakılanlar — frontend / tasarım / veri

Bunlar bu repodaki bir kod hatası değil (frontend Next.js uygulaması veya veri/UX) ya da bilinçli tasarım kararı gerektiriyor:

**Frontend (bu repoda değiştirilmedi)**
- Galeri yükleme spinner takılması; "Aktif" anahtarı titremesi; dijital üründe Varyasyonlar bölümünün gizlenmesi.
- Galeri etiketlerinin hepsi "#1" görünmesi (backend'de label/alt alanı yok; etiket client-side üretiliyor).
- Galeri/dijital dosya sıralama okları (bireysel `PATCH .../sort_order` endpoint'i var, istek gitmiyor).
- 2 MB üzeri / `.txt` görselin sessizce yok sayılıp başarı mesajı: backend `mimes/max:2048` ile 422 döner ve alan `nullable`; frontend dosyayı düşürüyor.
- Boş fiyat: backend `required|numeric|min:0`; frontend boş alanı `0` olarak gönderiyor görünüyor.
- Negatif stok toast'ının okunamaması: backend çevrilmiş `errors.stock` döner; frontend render sorunu.
- Kategori hata mesajı tekrarı: backend `message` + `errors.*` döner; frontend ikisini birlikte gösteriyor.
- Kategori silme onay uyarısı (backend 409 guard'ı var; metin UI'da).
- Müşteri sipariş geçmişi sayfası; "Pasif ödeme butonu neden pasif" açıklaması.
- "seo title" placeholder'ı: backend `seo_title` null döner, placeholder client-side.
- Fiziksel ürün adres/kargo adımı (yeni özellik).
- Hizmet formunda İngilizce "Name" etiketi; danışman panosunda "CONSULTANT rolündeki kullanıcılar" + boş dashboard (backend'de consultant dashboard endpoint'i yok).
- İptal penceresi metni ("geri alınamaz") ve hizmet adının gösterilmemesi.
- Bekleyen randevu için ödeme linki: backend `pendingOrder.payment_url` döner ve `POST /orders/{id}/payments` var; frontend render etmeli.
- E-kitap "e-posta ile gönderilecek" metni (kopya) — backend sepet ödeme akışında e-posta zorunlu, doğrudan siparişte kullanıcı kayıtlıdır.
- Hizmet formunda fiyat/süre ayrımı (bilinçli mimari).

**Tasarım kararı gerektiren backend konular (bilinçli olarak değiştirilmedi)**
- **Ödeme başarısız olunca sepetin geri gelmemesi**: sepet `checkout` anında boşalıyor, yeni sipariş `PENDING` kalıyor. Ödeme başarısız olursa sepeti geri kurma akışı (veya sepeti ödeme başarılı olunca boşaltma) mevcut davranışı ve birçok testi etkileyen bir karar gerektiriyor.
- **Çalışma saati dışı randevular (22:40, 23:10)**: panel için `ignoreSchedule` bilinçli olarak tüm günü açar; müşteri akışında çalışma saati zaten zorunlu ve mevcut testler bunu korur.

**Veri / ortam (kod değişikliği değil)**
- Danışman adı "Güpray"/"Gürpay" tutarsızlığı, menüdeki "Görüntülü Görüşme Seansı" ile hizmet listesinin uyuşmaması: DB içeriği; repoda kaynak yok.
- **7. Temizlenecek test verileri** (TEST ürün/hizmet/kategori, 20.10.2026 12:00–15:00 kapalı zaman, ORD-... siparişleri): çalışma ortamı verisi. Yıkıcı DB işlemi olduğu için otomatik silinmedi; panelden veya onayınızla bir temizleme komutu ile yapılmalı.

---

## C) Frontend düzeltmeleri (Next.js repo — ayrı çalışma)

### C1) Düzeltildi — B bölümünden karşılananlar
- **Galeri yükleme spinner'ı takılıyordu** → çoklu yüklemede `mutate` yerine `mutateAsync` + `Promise.all`; sayaç güvenilir şekilde sıfırlanıyor. `src/components/products/product-gallery.jsx`
- **Galeri etiketlerinin hepsi "#1"** → etiket artık listedeki konum (`index + 1`). Aynı düzeltme danışman sertifikalarında da yapıldı. `product-gallery.jsx`, `src/components/consultants/consultant-certificates-manager.jsx`
- **Galeri/dijital dosya sıralama okları** → yeni sıra benzersiz `0..n-1` olarak atanıp yalnızca değişen kayıtlar PATCH'leniyor (aynı `sort_order` takası çalışmıyordu). `product-gallery.jsx`, `src/components/products/product-downloads.jsx`
- **Geçersiz görselin (2 MB üstü / `.txt`) sessizce başarı sayılması** → geçersiz dosya için okunur Türkçe hata; dosya başına hata toast'ı (sessiz yutma yok). `product-gallery.jsx`
- **Müşteri sipariş geçmişi / bekleyen ödeme** → mevcut "Siparişlerim" listesine `PENDING` siparişler için **"Ödemeyi Tamamla"** (`/odeme/{orderId}`) eklendi. `src/components/payments/my-orders.jsx`
- **Bekleyen randevu için ödeme linki** → `AppointmentResource.order_id` / `payment_url` ile "Ödemeyi Tamamla" gösteriliyor. `src/components/appointments/appointments-list.jsx`, `src/lib/appointments.js`
- **İptal penceresi** → hizmet adı eklendi; metin "kayıt 'İptal Edildi' durumunda kalır" olarak gerçek davranışla uyumlu hale getirildi. `appointments-list.jsx`
- **Danışman panosu** → İngilizce "CONSULTANT rolündeki kullanıcılar" metni kaldırıldı; yerine bugün/yarın randevular + onay bekleyen talepler özeti (mevcut `GET /v1/appointments`). `src/app/dashboard/consultant/page.js`, `src/components/dashboard/consultant-dashboard.jsx`
- **E-kitap dijital teslimat metni** → "ödeme başarılı olunca indirme linki hesabınızdaki e-postaya gider" bilgisi; checkout'ta hesapta e-posta yoksa alan zorunlu. `src/components/products/product-store-detail.jsx`, `src/components/products/cart-page.jsx`
- **Satış sözleşmesi okunamıyordu** → modal kilitlenmesi (sorgu yalnızca modal açıkken etkin, modal yalnızca sayfa bulununca açılıyordu) düzeltildi; KVKK gibi her zaman açılıyor, yükleniyor/hata/yayınlanmamış durumları gösteriliyor. `src/components/contract/contract-acceptance.jsx`
- **"Eğitime Hemen Kaydol" sözleşmeyi atlıyordu (frontend adımı)** ve aynı eksik **hizmet paketlerinde** → panelde `ContractAcceptance` + onay işaretlenmeden buton pasif. `src/components/education/education-course-detail.jsx`, `src/components/marketing/service-packages-page.jsx`

### C2) Bu çalışmada eklenen düzeltmeler (duzelt.md kapsamı dışı)
- **Bildirim Şablonları** yönetim ekranı (liste + düzenleme, filtreler, önizleme, varsayılana dön).
- **PayTR iframe URL'i** (`/odeme/iframe/` → geçerli `/odeme/guvenli/`) + frontend koruması; **ödeme dönüş sayfaları** (`/odeme/{orderId}/basarili`, `/basarisiz`); iframe altı fazla "ödeme bekliyor" bölümü kaldırıldı; bekleyen sonuç ekranı ~1 dk içinde otomatik başarılı/başarısız'a dönüyor.
- Profilde telefon/e-posta değişiminde güvenlik bildirimi bilgi metni.

### C3) Hâlâ açık (frontend)
- Ürün formu: "Aktif" anahtarı titremesi; dijital üründe Varyasyonlar bölümünün gizlenmesi.
- Boş fiyatın `0` olarak gönderilmesi.
- Negatif stok toast'ının okunamaması.
- Kategori hata mesajı tekrarı (`message` + `errors.*` birlikte gösteriliyor).
- Kategori silme onay uyarısı metni.
- "Pasif ödeme butonu neden pasif" açıklaması.
- `seo_title` placeholder'ı.
- Fiziksel ürün adres/kargo adımı (yeni özellik).
- İngilizce **"Name"** etiketleri: hizmet, hizmet kategorisi, hizmet paketi, paket kategorisi formları.
- Hizmet formunda fiyat/süre ayrımı (bilinçli mimari — değiştirilmedi).

### C4) Kod dışı / karar bekleyen
- **Ödeme başarısızsa sepetin geri gelmemesi**: frontend hatalı ödemede butonu `/sepet`'e çevirdi, ancak `CartService::checkout` sepeti boşaltıyor ve `PaymentService` FAILED siparişe yeniden ödeme başlatmıyor. Backend **reorder/restore** endpoint'i veya FAILED siparişe yeniden ödeme izni gerekiyor.
- **Çalışma saati dışı randevular** (panel `ignoreSchedule`) — bilinçli tasarım kararı, değiştirilmedi.
- **Veri/ortam kalemleri** (danışman adı tutarsızlığı, menü/hizmet uyuşmazlığı, test verisi temizliği) — DB içeriği; kod değişikliği değil.
